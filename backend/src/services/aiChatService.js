import { v4 as uuidv4 } from 'uuid';
import { query } from '../config/db.js';
import { streamCompletion } from './aiProviderService.js';
import { registerActiveStream, unregisterActiveStream } from './aiReviewService.js';
import { searchLawSemantic } from './lawRagService.js';

function sendSse(res, event, data) {
  if (res.writableEnded) return;
  res.write(`event: ${event}\n`);
  res.write(`data: ${JSON.stringify(data)}\n\n`);
}

function initSseHeaders(res) {
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();
}

export async function listChatConversations({ user, anonymousId }) {
  if (user?.id) {
    const res = await query(
      `SELECT id, title, answer_mode, quality, is_pinned, created_at, updated_at
       FROM chat_conversations
       WHERE user_id = $1
       ORDER BY is_pinned DESC, updated_at DESC
       LIMIT 30`,
      [user.id]
    );
    return res.rows;
  }
  if (anonymousId) {
    const res = await query(
      `SELECT id, title, answer_mode, quality, is_pinned, created_at, updated_at
       FROM chat_conversations
       WHERE anonymous_id = $1
       ORDER BY is_pinned DESC, updated_at DESC
       LIMIT 30`,
      [anonymousId]
    );
    return res.rows;
  }
  return [];
}

export async function toggleChatConversationPin({ user, anonymousId, conversationId, isPinned }) {
  const convRes = await query('SELECT id, user_id, anonymous_id, is_pinned FROM chat_conversations WHERE id = $1', [conversationId]);
  if (convRes.rowCount === 0) return null;
  const conv = convRes.rows[0];
  const isOwner =
    (user?.id && conv.user_id === user.id) ||
    (anonymousId && conv.anonymous_id === anonymousId);
  if (!isOwner) {
    const err = new Error('Access denied');
    err.status = 403;
    throw err;
  }
  const nextPinned = typeof isPinned === 'boolean' ? isPinned : !conv.is_pinned;
  const updated = await query(
    `UPDATE chat_conversations
     SET is_pinned = $1
     WHERE id = $2
     RETURNING id, title, answer_mode, quality, is_pinned, created_at, updated_at`,
    [nextPinned, conversationId]
  );
  return updated.rows[0];
}

export async function renameChatConversation({ user, anonymousId, conversationId, title }) {
  const convRes = await query('SELECT id, user_id, anonymous_id FROM chat_conversations WHERE id = $1', [conversationId]);
  if (convRes.rowCount === 0) return null;
  const conv = convRes.rows[0];
  const isOwner =
    (user?.id && conv.user_id === user.id) ||
    (anonymousId && conv.anonymous_id === anonymousId);
  if (!isOwner) {
    const err = new Error('Access denied');
    err.status = 403;
    throw err;
  }
  const updated = await query(
    `UPDATE chat_conversations
     SET title = $1, updated_at = NOW()
     WHERE id = $2
     RETURNING id, title, answer_mode, quality, is_pinned, created_at, updated_at`,
    [title.trim(), conversationId]
  );
  return updated.rows[0];
}

export async function deleteChatConversation({ user, anonymousId, conversationId }) {
  const convRes = await query('SELECT id, user_id, anonymous_id FROM chat_conversations WHERE id = $1', [conversationId]);
  if (convRes.rowCount === 0) return false;
  const conv = convRes.rows[0];
  const isOwner =
    (user?.id && conv.user_id === user.id) ||
    (anonymousId && conv.anonymous_id === anonymousId);
  if (!isOwner) {
    const err = new Error('Access denied');
    err.status = 403;
    throw err;
  }
  await query('DELETE FROM chat_conversations WHERE id = $1', [conversationId]);
  return true;
}

export async function getChatConversation({ user, anonymousId, conversationId }) {
  const convRes = await query('SELECT * FROM chat_conversations WHERE id = $1', [conversationId]);
  if (convRes.rowCount === 0) return null;
  const conv = convRes.rows[0];

  const isOwner =
    (user?.id && conv.user_id === user.id) ||
    (anonymousId && conv.anonymous_id === anonymousId);
  if (!isOwner) {
    const err = new Error('Access denied');
    err.status = 403;
    throw err;
  }

  const msgRes = await query(
    `SELECT id, role, content, reasoning, rag_log, law_search_ids, created_at
     FROM chat_messages
     WHERE conversation_id = $1
     ORDER BY created_at ASC`,
    [conversationId]
  );

  return { conversation: conv, messages: msgRes.rows };
}

export async function streamLegalChat(
  res,
  {
    user = null,
    anonymousId = null,
    conversationId = null,
    prompt,
    answerMode = 'auto',
    quality = 'basic',
    focusLaws = [],
    recentLaw = false,
  }
) {
  initSseHeaders(res);
  const streamId = uuidv4();
  const controller = new AbortController();
  registerActiveStream(streamId, controller);

  res.on('close', () => {
    controller.abort();
    unregisterActiveStream(streamId);
  });

  try {
    let convId = conversationId;
    if (!convId) {
      const title = prompt.slice(0, 60).trim() || 'Cuộc trò chuyện mới';
      const ins = await query(
        `INSERT INTO chat_conversations (user_id, anonymous_id, title, answer_mode, quality, focus_laws)
         VALUES ($1, $2, $3, $4, $5, $6::jsonb)
         RETURNING id`,
        [
          user?.id || null,
          user?.id ? null : anonymousId || null,
          title,
          answerMode,
          quality,
          JSON.stringify(focusLaws || []),
        ]
      );
      convId = ins.rows[0].id;
    } else {
      const existing = await query('SELECT user_id, anonymous_id FROM chat_conversations WHERE id = $1', [convId]);
      if (existing.rowCount === 0) {
        sendSse(res, 'error', { message: 'Conversation not found' });
        return res.end();
      }
      const row = existing.rows[0];
      const isOwner =
        (user?.id && row.user_id === user.id) ||
        (anonymousId && row.anonymous_id === anonymousId);
      if (!isOwner) {
        sendSse(res, 'error', { message: 'Access denied' });
        return res.end();
      }
    }

    sendSse(res, 'conversation', {
      id: convId,
      stream_id: streamId,
      answer_model_type: answerMode,
      request_model_type: quality,
    });

    const userMsgRes = await query(
      `INSERT INTO chat_messages (conversation_id, role, content)
       VALUES ($1, 'user', $2)
       RETURNING id`,
      [convId, prompt]
    );
    const assistantMsgRes = await query(
      `INSERT INTO chat_messages (conversation_id, role, content)
       VALUES ($1, 'assistant', '')
       RETURNING id`,
      [convId]
    );

    const userMessageId = userMsgRes.rows[0].id;
    const assistantMessageId = assistantMsgRes.rows[0].id;

    sendSse(res, 'user_message_id', { id: userMessageId });
    sendSse(res, 'assistant_message_id', { id: assistantMessageId });

    // RAG Step 1: Progress call
    const progressId = uuidv4();
    sendSse(res, 'progress', {
      kind: 'call',
      id: progressId,
      label: 'Đang tra cứu Kho văn bản pháp luật...',
      query: prompt.slice(0, 80),
    });

    const lawUnits = await searchLawSemantic(prompt, focusLaws, 6);
    const ragSteps = lawUnits.map((u) => ({
      document_id: u.document_id,
      number: u.number,
      title: u.title,
      article: u.heading || u.article_no,
      eff_status: u.eff_status,
    }));

    sendSse(res, 'progress', {
      kind: 'result',
      id: progressId,
      label: `Tìm thấy ${ragSteps.length} điều khoản liên quan`,
      count: ragSteps.length,
    });
    sendSse(res, 'ragLog', { steps: ragSteps, meta: { total: ragSteps.length, stream_id: streamId } });

    const historyRes = await query(
      `SELECT role, content FROM chat_messages
       WHERE conversation_id = $1 AND id <> $2
       ORDER BY created_at ASC
       LIMIT 16`,
      [convId, assistantMessageId]
    );

    const sanitizedMessages = [];
    for (const m of historyRes.rows) {
      const text = (m.content || '').trim();
      if (!text) continue;
      const last = sanitizedMessages[sanitizedMessages.length - 1];
      if (last && last.role === m.role) {
        last.content = `${last.content}\n\n${text}`;
      } else {
        sanitizedMessages.push({ role: m.role, content: text });
      }
    }

    const modeHint =
      answerMode === 'fast'
        ? 'Trả lời ngắn gọn, súc tích, đi thẳng vào kết luận và điều luật.'
        : answerMode === 'detailed'
        ? 'Phân tích chi tiết từng khía cạnh pháp lý, trích dẫn đầy đủ Điều/Khoản và hướng dẫn thực hiện.'
        : 'Trả lời rõ ràng, cân bằng giữa tóm tắt và căn cứ pháp lý.';

    const lawContext = lawUnits
      .map((u) => `[${u.number} - ${u.title} | ${u.heading}]: ${u.content_text.slice(0, 500)}`)
      .join('\n\n');

    const systemPrompt = `Bạn là Trợ lý Luật sư AI chuyên pháp luật Việt Nam.
${modeHint}
${recentLaw ? 'Ưu tiên các văn bản pháp luật mới ban hành / còn hiệu lực.\n' : ''}
${focusLaws?.length ? `Luật trọng tâm: ${focusLaws.join(', ')}\n` : ''}
${lawContext ? `Căn cứ từ Kho Luật:\n${lawContext}\n` : ''}
Khi trích dẫn văn bản pháp luật, hãy ghi rõ số hiệu văn bản (ví dụ: 91/2015/QH13, 36/2005/QH11, 59/2020/QH14) và tên Điều/Khoản bằng tiếng Việt chuẩn Markdown.`;

    sendSse(res, 'reasoning', { text: 'Đang tổng hợp căn cứ pháp lý và soạn câu trả lời...' });

    const result = await streamCompletion({
      quality,
      systemPrompt,
      messages: sanitizedMessages,
      signal: controller.signal,
      usageMeta: { userId: user?.id || null, feature: 'chat', quality },
      onChunk: (delta) => {
        sendSse(res, 'content', { content: delta });
      },
    });

    await query(
      `UPDATE chat_messages
       SET content = $1, rag_log = $2::jsonb
       WHERE id = $3`,
      [result.text, JSON.stringify(ragSteps), assistantMessageId]
    );
    await query('UPDATE chat_conversations SET updated_at = NOW() WHERE id = $1', [convId]);

    sendSse(res, 'title', { title: prompt.slice(0, 60).trim() });
    sendSse(res, 'finalResponse', {
      conversation_id: convId,
      stream_id: streamId,
      content: result.text,
      rag_log: ragSteps,
      provider: result.provider,
      model: result.model,
    });
    res.end();
  } catch (err) {
    if (err.name === 'AbortError') {
      sendSse(res, 'stopped', { message: 'Stream stopped by user' });
    } else {
      sendSse(res, 'error', { message: err.message || 'Legal chat failed' });
    }
    res.end();
  } finally {
    unregisterActiveStream(streamId);
  }
}
