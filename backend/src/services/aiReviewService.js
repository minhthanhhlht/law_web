import { v4 as uuidv4 } from 'uuid';
import { query } from '../config/db.js';
import { isAdminRole } from '../middlewares/auth.js';
import { streamCompletion } from './aiProviderService.js';
import { searchLawSemantic } from './lawRagService.js';

const activeStreams = new Map();

export function registerActiveStream(streamId, controller) {
  activeStreams.set(streamId, controller);
}

export function unregisterActiveStream(streamId) {
  activeStreams.delete(streamId);
}

export function stopStreamById(streamId) {
  const controller = activeStreams.get(streamId);
  if (!controller) return false;
  controller.abort();
  activeStreams.delete(streamId);
  return true;
}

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

function buildReviewSystemPrompt(lawContextText, focusLaws) {
  return `Bạn là Luật sư AI chuyên rà soát hợp đồng theo pháp luật Việt Nam.
Nhiệm vụ: Phân tích hợp đồng được cung cấp, chỉ ra các điều khoản rủi ro, thiếu sót hoặc bất lợi, kèm căn cứ pháp lý và đề xuất sửa đổi cụ thể.

${focusLaws?.length ? `Luật ưu tiên đối chiếu: ${focusLaws.join(', ')}\n` : ''}
${lawContextText ? `Căn cứ tra cứu từ Kho Luật nội bộ:\n${lawContextText}\n` : ''}

QUY TẮC ĐỊNH DẠNG ĐẦU RA BẮT BUỘC (KHÔNG ĐƯỢC VI PHẠM):
1. Đầu tiên, viết phần tóm tắt tổng quan hợp đồng (3-5 câu) bên trong cặp thẻ:
<SUMMARY>
...nội dung tóm tắt...
</SUMMARY>

2. Sau đó, liệt kê từng điểm rủi ro/nhận xét, mỗi điểm bọc trong cặp thẻ <FINDING>...</FINDING> chứa đúng 1 JSON hợp lệ theo schema sau:
<FINDING>
{
  "tieu_de": "Tiêu đề ngắn gọn của vấn đề",
  "muc_do": "Nguy hiểm",
  "bo_phan": "Tên điều khoản hoặc mục liên quan (VD: Điều 5 - Phạt vi phạm)",
  "noi_dung_phan_tich": "Phân tích chi tiết rủi ro và căn cứ pháp luật áp dụng",
  "location": [
    { "text": "trích nguyên văn 1 đoạn ngắn chính xác từ hợp đồng", "page": 1 }
  ],
  "de_xuat_sua": [
    {
      "van_ban_goc": "Đoạn văn bản gốc cần sửa",
      "van_ban_moi": "Đoạn văn bản đề xuất thay thế",
      "ly_do": "Lý do đề xuất sửa"
    }
  ]
}
</FINDING>

Lưu ý:
- "muc_do" CHỈ ĐƯỢC nhận một trong 3 giá trị: "An toàn", "Cảnh báo", "Nguy hiểm".
- "location[0].text" phải trích nguyên văn từ nội dung trang tương ứng trong hợp đồng để frontend highlight chính xác.`;
}

export async function streamContractReview(
  res,
  { user, conversationId, prompt, quality = 'basic', focusLaws = [], provider = null }
) {
  initSseHeaders(res);
  const streamId = uuidv4();
  const controller = new AbortController();
  activeStreams.set(streamId, controller);

  res.on('close', () => {
    controller.abort();
    activeStreams.delete(streamId);
  });

  try {
    const sessionRes = await query('SELECT * FROM review_sessions WHERE id = $1', [conversationId]);
    if (sessionRes.rowCount === 0) {
      sendSse(res, 'error', { message: 'Session not found' });
      return res.end();
    }

    const session = sessionRes.rows[0];
    if (session.user_id !== user.id && !isAdminRole(user.role)) {
      sendSse(res, 'error', { message: 'Access denied' });
      return res.end();
    }

    sendSse(res, 'reviewed_contract', {
      id: session.id,
      conversation_id: session.id,
      stream_id: streamId,
      title: session.title,
    });

    // Step 1: RAG lookup
    sendSse(res, 'reasoning', { text: 'Đang tra cứu căn cứ pháp luật liên quan trong Kho Luật...' });
    const ragKeywords = `${prompt || ''} ${session.title} ${(focusLaws || []).join(' ')}`.trim();
    const lawUnits = await searchLawSemantic(ragKeywords || 'hợp đồng dân sự thương mại', focusLaws, 6);

    const ragSteps = lawUnits.map((u) => ({
      number: u.number,
      title: u.title,
      article: u.heading || u.article_no,
      eff_status: u.eff_status,
    }));
    sendSse(res, 'ragLog', { steps: ragSteps, meta: { total: ragSteps.length } });

    const lawContextText = lawUnits
      .map((u) => `[${u.number} - ${u.title} | ${u.heading}]: ${u.content_text.slice(0, 600)}`)
      .join('\n\n');

    // Step 2: Prepare contract pages text for LLM
    const pages = Array.isArray(session.pages_json) ? session.pages_json : [];
    const formattedContract = pages.length
      ? pages.map((p) => `--- TRANG ${p.page} ---\n${p.text}`).join('\n\n')
      : session.extracted_text;

    const userMessage = `Yêu cầu / Hướng phân tích của người dùng: ${prompt || 'Rà soát toàn diện rủi ro hợp đồng'}\n\nNỘI DUNG HỢP ĐỒNG:\n${formattedContract.slice(0, 60000)}`;

    // Clear previous findings for re-run
    await query('DELETE FROM review_findings WHERE session_id = $1', [session.id]);

    let buffer = '';
    let summaryText = '';
    let summaryClosed = false;
    let emittedSummaryLen = 0;
    const findings = [];

    sendSse(res, 'reasoning', { text: 'AI đang phân tích từng điều khoản hợp đồng...' });

    const completionResult = await streamCompletion({
      provider,
      quality,
      systemPrompt: buildReviewSystemPrompt(lawContextText, focusLaws),
      messages: [{ role: 'user', content: userMessage }],
      signal: controller.signal,
      onChunk: async (delta) => {
        buffer += delta;

        // Parse <SUMMARY>...</SUMMARY> incrementally
        if (!summaryClosed) {
          const startIdx = buffer.indexOf('<SUMMARY>');
          if (startIdx !== -1) {
            const afterStart = buffer.slice(startIdx + '<SUMMARY>'.length);
            const endIdx = afterStart.indexOf('</SUMMARY>');
            const currentSummary = endIdx !== -1 ? afterStart.slice(0, endIdx) : afterStart;

            if (currentSummary.length > emittedSummaryLen) {
              const chunk = currentSummary.slice(emittedSummaryLen);
              emittedSummaryLen = currentSummary.length;
              summaryText = currentSummary.trim();
              sendSse(res, 'streamingReviewSummary', { delta: chunk, summary: summaryText });
            }
            if (endIdx !== -1) {
              summaryClosed = true;
            }
          }
        }

        // Parse complete <FINDING>...</FINDING> blocks
        while (true) {
          const fStart = buffer.indexOf('<FINDING>');
          const fEnd = buffer.indexOf('</FINDING>');
          if (fStart === -1 || fEnd === -1 || fEnd < fStart) break;

          const rawJson = buffer.slice(fStart + '<FINDING>'.length, fEnd).trim();
          buffer = buffer.slice(fEnd + '</FINDING>'.length);

          try {
            const cleaned = rawJson.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
            const parsed = JSON.parse(cleaned);
            const itemIndex = findings.length;
            const item = {
              item_index: itemIndex,
              tieu_de: parsed.tieu_de || `Vấn đề #${itemIndex + 1}`,
              muc_do: ['An toàn', 'Cảnh báo', 'Nguy hiểm'].includes(parsed.muc_do)
                ? parsed.muc_do
                : 'Cảnh báo',
              bo_phan: parsed.bo_phan || '',
              noi_dung_phan_tich: parsed.noi_dung_phan_tich || '',
              location: Array.isArray(parsed.location) ? parsed.location : [],
              de_xuat_sua: Array.isArray(parsed.de_xuat_sua) ? parsed.de_xuat_sua : [],
            };
            findings.push(item);

            await query(
              `INSERT INTO review_findings
                (session_id, item_index, tieu_de, muc_do, bo_phan, noi_dung_phan_tich, location, de_xuat_sua)
               VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8::jsonb)`,
              [
                session.id,
                item.item_index,
                item.tieu_de,
                item.muc_do,
                item.bo_phan,
                item.noi_dung_phan_tich,
                JSON.stringify(item.location),
                JSON.stringify(item.de_xuat_sua),
              ]
            );

            sendSse(res, 'streamingReviewFinding', { item_index: itemIndex, item });
          } catch (parseErr) {
            console.warn('[aiReviewService] Failed to parse finding JSON:', parseErr.message);
          }
        }
      },
    });

    await query(
      `UPDATE review_sessions
       SET summary = $1, quality = $2, focus_laws = $3::jsonb, updated_at = NOW()
       WHERE id = $4`,
      [summaryText, quality, JSON.stringify(focusLaws || []), session.id]
    );

    sendSse(res, 'finalResponse', {
      stream_id: streamId,
      summary: summaryText,
      finding_list: findings,
      provider: completionResult.provider,
      model: completionResult.model,
    });
    res.end();
  } catch (err) {
    if (err.name === 'AbortError') {
      sendSse(res, 'stopped', { message: 'Stream stopped by user' });
    } else {
      sendSse(res, 'error', { message: err.message || 'AI review failed' });
    }
    res.end();
  } finally {
    activeStreams.delete(streamId);
  }
}

export async function streamContractChat(
  res,
  { user, conversationId, prompt, quality = 'basic', provider = null }
) {
  initSseHeaders(res);
  const streamId = uuidv4();
  const controller = new AbortController();
  activeStreams.set(streamId, controller);

  res.on('close', () => {
    controller.abort();
    activeStreams.delete(streamId);
  });

  try {
    const sessionRes = await query('SELECT * FROM review_sessions WHERE id = $1', [conversationId]);
    if (sessionRes.rowCount === 0) {
      sendSse(res, 'error', { message: 'Session not found' });
      return res.end();
    }

    const session = sessionRes.rows[0];
    if (session.user_id !== user.id && !isAdminRole(user.role)) {
      sendSse(res, 'error', { message: 'Access denied' });
      return res.end();
    }

    await query(
      `INSERT INTO review_messages (session_id, role, content)
       VALUES ($1, 'user', $2)`,
      [session.id, prompt]
    );

    const historyRes = await query(
      `SELECT role, content FROM review_messages
       WHERE session_id = $1
       ORDER BY created_at ASC
       LIMIT 20`,
      [session.id]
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
    const findingsRes = await query(
      `SELECT tieu_de, muc_do, bo_phan, noi_dung_phan_tich
       FROM review_findings
       WHERE session_id = $1
       ORDER BY item_index ASC`,
      [session.id]
    );

    const lawUnits = await searchLawSemantic(prompt, session.focus_laws || [], 4);
    const ragSteps = lawUnits.map((u) => ({
      number: u.number,
      title: u.title,
      article: u.heading || u.article_no,
      eff_status: u.eff_status,
    }));
    sendSse(res, 'ragLog', { steps: ragSteps, meta: { total: ragSteps.length, stream_id: streamId } });

    const systemPrompt = `Bạn là Luật sư AI đang tư vấn trực tiếp về hợp đồng "${session.title}".
Tóm tắt hợp đồng: ${session.summary || '(chưa có)'}
Các rủi ro đã phát hiện: ${JSON.stringify(findingsRes.rows)}
Căn cứ luật liên quan: ${lawUnits.map((u) => `[${u.number} - ${u.heading}]: ${u.content_text.slice(0, 400)}`).join('\n')}
Nội dung hợp đồng (trích đoạn): ${session.extracted_text.slice(0, 25000)}
Hãy trả lời ngắn gọn, chính xác, viện dẫn điều khoản và điều luật cụ thể bằng tiếng Việt.`;

    const result = await streamCompletion({
      provider,
      quality,
      systemPrompt,
      messages: sanitizedMessages,
      signal: controller.signal,
      onChunk: (delta) => {
        sendSse(res, 'content', { delta });
      },
    });

    await query(
      `INSERT INTO review_messages (session_id, role, content, rag_log)
       VALUES ($1, 'assistant', $2, $3::jsonb)`,
      [session.id, result.text, JSON.stringify(ragSteps)]
    );

    sendSse(res, 'finalResponse', {
      stream_id: streamId,
      content: result.text,
      provider: result.provider,
      model: result.model,
    });
    res.end();
  } catch (err) {
    if (err.name === 'AbortError') {
      sendSse(res, 'stopped', { message: 'Chat stream stopped' });
    } else {
      console.error('[aiReviewService] Chat stream error:', err.message);
      sendSse(res, 'error', { message: err.message || 'Chat stream failed' });
    }
    res.end();
  } finally {
    activeStreams.delete(streamId);
  }
}
