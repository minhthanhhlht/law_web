import { query } from '../config/db.js';
import { env } from '../config/env.js';
import { decryptSecret } from '../utils/crypto.js';
import { streamCompletion } from './aiProviderService.js';

function sendSse(res, event, data) {
  if (res.writableEnded) return;
  res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

function getEnvFallbackKey(provider) {
  if (provider === 'gemini') return env.geminiApiKey;
  if (provider === 'claude') return env.anthropicApiKey;
  if (provider === 'openai') return env.openaiApiKey;
  return '';
}

export async function getDebateParticipants() {
  const res = await query(
    `SELECT provider, api_key_encrypted, model_basic, model_advanced, is_default
     FROM ai_provider_configs
     WHERE is_enabled = TRUE
     ORDER BY is_default DESC, updated_at DESC`
  );

  const usable = [];
  for (const row of res.rows) {
    let key = '';
    if (row.api_key_encrypted) {
      try {
        key = decryptSecret(row.api_key_encrypted) || '';
      } catch {
        key = '';
      }
    }
    if (!key) key = getEnvFallbackKey(row.provider);
    if (key) usable.push(row);
  }

  if (usable.length === 0) {
    throw new Error('Chưa có AI Provider nào được bật và cấu hình API Key trong Admin Dashboard.');
  }

  const first = usable[0];
  const second = usable[1] || usable[0];

  return {
    proponent: {
      role: 'proponent',
      label: 'Luật sư Bảo vệ / Phân tích rủi ro',
      provider: first.provider,
      quality: 'basic',
    },
    opponent: {
      role: 'opponent',
      label: 'Luật sư Phản biện / Góc nhìn đối lập',
      provider: second.provider,
      quality: 'basic',
    },
    judge: {
      role: 'judge',
      label: 'Trọng tài AI Chốt kết luận',
      provider: first.provider,
      quality: 'basic',
    },
  };
}

function needsClarificationInsteadOfDebate(text) {
  const clean = (text || '').trim();
  if (!clean) return true;
  const lower = clean
    .toLowerCase()
    .replace(/[!?.~,]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // Obvious greetings / small talk
  if (
    lower.length <= 50 &&
    /^(xin chào|chào|hello|hi|hey|alo|cảm ơn|thanks|thank you|ok|oke|okay|test|bạn là ai|bạn tên gì|bắt đầu|giúp tôi)/.test(
      lower
    )
  ) {
    return true;
  }

  // Check if text contains any legal / contract domain signal
  const hasLegalSignal =
    /(luật|nghị định|thông tư|quyết định|hợp đồng|điều\s*\d+|khoản|phạt|bồi thường|tranh chấp|vô hiệu|chấm dứt|thanh toán|tạm ứng|bảo lãnh|bảo mật|sở hữu|lao động|sa thải|lương|bảo hiểm|đất đai|thuế|doanh nghiệp|thương mại|dân sự|hình sự|tố tụng|ly hôn|thừa kế|mua bán|thuê|vay|nợ|vi phạm|quyền|nghĩa vụ|trách nhiệm|tòa án|trọng tài|khởi kiện|khiếu nại)/i.test(
      lower
    );

  // Short ambiguous messages without any legal topic should ask for clarification instead of inventing a debate
  if (!hasLegalSignal && lower.length < 120) {
    return true;
  }

  return false;
}

export async function streamMultiAiDebate(
  res,
  {
    topic,
    contextText = '',
    lawUnits = [],
    mode = 'chat',
    userId = null,
    anonymousId = null,
    conversationId = null,
  }
) {
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const controller = new AbortController();
  res.on('close', () => controller.abort());

  try {
    let convId = conversationId || null;
    if (mode === 'chat') {
      if (!convId) {
        const convRes = await query(
          `INSERT INTO chat_conversations (user_id, anonymous_id, title, answer_mode, quality)
           VALUES ($1, $2, $3, 'auto', 'basic')
           RETURNING id`,
          [userId || null, anonymousId || null, (topic || 'Phòng tranh biện AI').slice(0, 60).trim()]
        );
        convId = convRes.rows[0].id;
      }
      sendSse(res, 'debate_conversation', { id: convId });
      await query(
        `INSERT INTO chat_messages (conversation_id, role, content)
         VALUES ($1, 'user', $2)`,
        [convId, topic]
      );
    }

    const participants = await getDebateParticipants();

    // If user hasn't provided a legal question/scenario yet, reply naturally and ask for a concrete topic instead of inventing a fake debate
    if (mode === 'chat' && needsClarificationInsteadOfDebate(topic)) {
      sendSse(res, 'debate_stage', {
        role: 'judge',
        title: participants.judge.label,
        provider: participants.judge.provider,
      });
      const greetRes = await streamCompletion({
        provider: participants.judge.provider,
        quality: participants.judge.quality,
        systemPrompt:
          'Bạn là Trợ lý điều phối Phòng tranh biện Pháp lý AI. Người dùng chưa đưa ra tình huống hoặc câu hỏi pháp lý cụ thể (họ mới chào hỏi hoặc nói chung chung). Hãy trả lời tự nhiên, lịch sự trong 1-2 câu và mời họ nêu rõ tình huống hoặc điều khoản hợp đồng cần tranh luận. TUYỆT ĐỐI KHÔNG tự bịa ra tình huống pháp lý hay tự tranh luận.',
        messages: [{ role: 'user', content: topic }],
        signal: controller.signal,
        usageMeta: { userId, feature: 'debate_chat', quality: participants.judge.quality },
        onChunk: (delta) => sendSse(res, 'debate_delta', { role: 'judge', delta }),
      });
      if (convId) {
        await query(
          `INSERT INTO chat_messages (conversation_id, role, content)
           VALUES ($1, 'assistant', $2)`,
          [convId, greetRes.text]
        );
        await query('UPDATE chat_conversations SET updated_at = NOW() WHERE id = $1', [convId]);
      }
      sendSse(res, 'debate_done', {
        conversation_id: convId,
        rounds: [
          {
            role: 'judge',
            title: participants.judge.label,
            provider: greetRes.provider,
            model: greetRes.model,
            content: greetRes.text,
          },
        ],
      });
      return res.end();
    }
    const lawContext = (lawUnits || [])
      .map((u) => `[${u.number} - ${u.title} | ${u.heading || u.article_no || ''}]: ${(u.content_text || '').slice(0, 500)}`)
      .join('\n\n');

    const baseInfo = `Chủ đề / Câu hỏi: ${topic}
${contextText ? `\nNgữ cảnh liên quan:\n${contextText.slice(0, 4500)}` : ''}
${lawContext ? `\nCăn cứ từ Kho Luật:\n${lawContext}` : ''}`;

    const rounds = [];

    // Round 1: Proponent
    sendSse(res, 'debate_stage', {
      role: 'proponent',
      title: participants.proponent.label,
      provider: participants.proponent.provider,
    });

    const prompt1 =
      mode === 'finding'
        ? `Bạn là Luật sư Phân tích Rủi ro bảo vệ quyền lợi tối đa cho khách hàng. Hãy lập luận chặt chẽ tại sao điều khoản này tiềm ẩn rủi ro pháp lý hoặc bất lợi nghiêm trọng, viện dẫn điều luật Việt Nam cụ thể (trả lời súc tích, rõ ý, tối đa ~200 từ).`
        : `Bạn là Luật sư Phe A (Luật sư Đề xuất / Bảo vệ quyền lợi bên đề nghị). Chỉ phân tích đúng vấn đề người dùng nêu ra, KHÔNG tự bịa thêm tình huống khác. Hãy đưa ra lập luận pháp lý sắc bén nhất, viện dẫn điều luật Việt Nam cụ thể (súc tích, rõ ý, tối đa ~200 từ).`;

    const debateFeature = mode === 'finding' ? 'debate_finding' : 'debate_chat';
    const r1 = await streamCompletion({
      provider: participants.proponent.provider,
      quality: participants.proponent.quality,
      systemPrompt: prompt1,
      messages: [{ role: 'user', content: baseInfo }],
      signal: controller.signal,
      usageMeta: { userId, feature: debateFeature, quality: participants.proponent.quality },
      onChunk: (delta) => sendSse(res, 'debate_delta', { role: 'proponent', delta }),
    });
    rounds.push({
      role: 'proponent',
      title: participants.proponent.label,
      provider: r1.provider,
      model: r1.model,
      content: r1.text,
    });

    if (controller.signal.aborted) return res.end();

    // Round 2: Opponent
    sendSse(res, 'debate_stage', {
      role: 'opponent',
      title: participants.opponent.label,
      provider: participants.opponent.provider,
    });

    const prompt2 =
      mode === 'finding'
        ? `Bạn là Luật sư Phản biện (góc nhìn đối tác và thực tiễn thương mại). Hãy đọc lập luận của Luật sư 1 và phản biện lại: điểm nào quá khắt khe hoặc suy diễn quá mức, điều khoản này có hợp pháp trong thực tế không, và đề xuất phương án dung hòa để hai bên ký được hợp đồng (súc tích, tối đa ~200 từ).`
        : `Bạn là Luật sư Phe B (Luật sư Phản biện đối lập). Hãy đọc lập luận của Phe A, chỉ ra các kẽ hở, ngoại lệ pháp luật hoặc góc nhìn bảo vệ bên còn lại theo quy định pháp luật Việt Nam (súc tích, tối đa ~200 từ).`;

    const r2 = await streamCompletion({
      provider: participants.opponent.provider,
      quality: participants.opponent.quality,
      systemPrompt: prompt2,
      messages: [
        {
          role: 'user',
          content: `${baseInfo}\n\nLẬP LUẬN CỦA LUẬT SƯ 1 (${r1.provider.toUpperCase()}):\n${r1.text}`,
        },
      ],
      signal: controller.signal,
      usageMeta: { userId, feature: debateFeature, quality: participants.opponent.quality },
      onChunk: (delta) => sendSse(res, 'debate_delta', { role: 'opponent', delta }),
    });
    rounds.push({
      role: 'opponent',
      title: participants.opponent.label,
      provider: r2.provider,
      model: r2.model,
      content: r2.text,
    });

    if (controller.signal.aborted) return res.end();

    // Round 3: Judge
    sendSse(res, 'debate_stage', {
      role: 'judge',
      title: participants.judge.label,
      provider: participants.judge.provider,
    });

    const prompt3 =
      mode === 'finding'
        ? `Bạn là Trọng tài Pháp lý cấp cao. Sau khi nghe 2 luồng phân tích và phản biện, hãy đưa ra: (1) Đánh giá mức độ rủi ro thực tế khách quan, (2) Điểm đúng/chưa chuẩn của mỗi bên, (3) Phương án câu chữ dung hòa tối ưu nhất để đàm phán (ngắn gọn, rõ ràng, chuẩn Markdown).`
        : `Bạn là Trọng tài / Thẩm phán AI trung lập. Sau khi nghe lập luận của Phe A và Phản biện của Phe B, hãy đối chiếu pháp luật Việt Nam hiện hành để chốt Kết luận cuối cùng khách quan và khuyến nghị thực tế nhất cho người hỏi (chuẩn Markdown).`;

    const r3 = await streamCompletion({
      provider: participants.judge.provider,
      quality: participants.judge.quality,
      systemPrompt: prompt3,
      messages: [
        {
          role: 'user',
          content: `${baseInfo}\n\n--- LẬP LUẬN PHE 1 (${r1.provider.toUpperCase()}) ---\n${r1.text}\n\n--- PHẢN BIỆN PHE 2 (${r2.provider.toUpperCase()}) ---\n${r2.text}`,
        },
      ],
      signal: controller.signal,
      usageMeta: { userId, feature: debateFeature, quality: participants.judge.quality },
      onChunk: (delta) => sendSse(res, 'debate_delta', { role: 'judge', delta }),
    });
    rounds.push({
      role: 'judge',
      title: participants.judge.label,
      provider: r3.provider,
      model: r3.model,
      content: r3.text,
    });

    if (mode === 'chat' && convId) {
      for (const r of rounds) {
        const formatted = `**${r.title} (${r.provider.toUpperCase()} · ${r.model})**\n\n${r.content}`;
        await query(
          `INSERT INTO chat_messages (conversation_id, role, content)
           VALUES ($1, 'assistant', $2)`,
          [convId, formatted]
        );
      }
      await query('UPDATE chat_conversations SET updated_at = NOW() WHERE id = $1', [convId]);
    }

    sendSse(res, 'debate_done', { conversation_id: convId, rounds });
    res.end();
  } catch (err) {
    if (err.name === 'AbortError') {
      sendSse(res, 'stopped', { message: 'Debate stopped' });
    } else {
      console.error('[aiDebateService] Error:', err.message);
      sendSse(res, 'error', { message: err.message || 'Phản biện đa AI thất bại' });
    }
    res.end();
  }
}
