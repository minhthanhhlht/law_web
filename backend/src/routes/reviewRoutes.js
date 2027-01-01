import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { z } from 'zod';
import { query } from '../config/db.js';
import { isAdminRole, requireAuth } from '../middlewares/auth.js';
import { uploadContract } from '../middlewares/upload.js';
import { streamContractChat, streamContractReview } from '../services/aiReviewService.js';
import { streamMultiAiDebate } from '../services/aiDebateService.js';
import { searchLawSemantic } from '../services/lawRagService.js';
import { processUploadedContract } from '../services/documentService.js';
import { generateReviewDocxBuffer } from '../services/docxExportService.js';

const router = Router();

const generateSchema = z.object({
  conversation_id: z.string().uuid(),
  prompt: z.string().optional().default(''),
  quality: z.enum(['basic', 'advanced']).optional().default('basic'),
  focus_laws: z.array(z.string()).optional().default([]),
  provider: z.enum(['gemini', 'claude', 'openai']).optional().nullable(),
});

const chatStreamSchema = z.object({
  conversation_id: z.string().uuid(),
  prompt: z.string().min(1),
  quality: z.enum(['basic', 'advanced']).optional().default('basic'),
  provider: z.enum(['gemini', 'claude', 'openai']).optional().nullable(),
});

const patchFindingSchema = z.object({
  item_index: z.number().int().min(0),
  de_xuat_sua: z.array(
    z.object({
      van_ban_goc: z.string().optional().default(''),
      van_ban_moi: z.string().optional().default(''),
      ly_do: z.string().optional().default(''),
    })
  ),
});

router.post('/process', requireAuth, uploadContract.single('file'), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Contract file (.doc, .docx, .pdf) is required' });
    }

    const originalName = Buffer.from(req.file.originalname, 'latin1').toString('utf8');
    const quality = req.body?.quality === 'advanced' ? 'advanced' : 'basic';
    const title = path.basename(originalName, path.extname(originalName));

    const processed = await processUploadedContract(req.file);

    const inserted = await query(
      `INSERT INTO review_sessions
        (user_id, title, original_filename, original_file_path, pdf_file_path, extracted_text, pages_json, expired_laws, quality)
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8::jsonb, $9)
       RETURNING id, title, original_filename, pdf_file_path, extracted_text, expired_laws, quality, created_at`,
      [
        req.user.id,
        title,
        originalName,
        req.file.path,
        processed.pdfPath,
        processed.extractedText,
        JSON.stringify(processed.pages),
        JSON.stringify(processed.expiredLaws),
        quality,
      ]
    );

    const session = inserted.rows[0];
    return res.json({
      id: session.id,
      conversation_id: session.id,
      title: session.title,
      contract: session.extracted_text,
      display_contract_url: session.pdf_file_path ? `/api/review/file/${session.id}` : null,
      can_export_docx: true,
      het_hieu_luc: session.expired_laws,
      pages: processed.pages,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/generate', requireAuth, async (req, res) => {
  const parsed = generateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid generate payload', details: parsed.error.flatten() });
  }
  await streamContractReview(res, {
    user: req.user,
    conversationId: parsed.data.conversation_id,
    prompt: parsed.data.prompt,
    quality: parsed.data.quality,
    focusLaws: parsed.data.focus_laws,
    provider: parsed.data.provider || null,
  });
});

router.post('/stream', requireAuth, async (req, res) => {
  const parsed = chatStreamSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid chat payload', details: parsed.error.flatten() });
  }
  await streamContractChat(res, {
    user: req.user,
    conversationId: parsed.data.conversation_id,
    prompt: parsed.data.prompt,
    quality: parsed.data.quality,
    provider: parsed.data.provider || null,
  });
});

router.patch('/findings/:conversationId', requireAuth, async (req, res, next) => {
  try {
    const { conversationId } = req.params;
    const parsed = patchFindingSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid finding update payload' });
    }

    const sessionRes = await query('SELECT user_id FROM review_sessions WHERE id = $1', [conversationId]);
    if (sessionRes.rowCount === 0) {
      return res.status(404).json({ error: 'Session not found' });
    }
    if (sessionRes.rows[0].user_id !== req.user.id && !isAdminRole(req.user.role)) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const updateRes = await query(
      `UPDATE review_findings
       SET de_xuat_sua = $1::jsonb
       WHERE session_id = $2 AND item_index = $3
       RETURNING *`,
      [JSON.stringify(parsed.data.de_xuat_sua), conversationId, parsed.data.item_index]
    );

    if (updateRes.rowCount === 0) {
      return res.status(404).json({ error: 'Finding not found' });
    }

    return res.json({ item: updateRes.rows[0] });
  } catch (err) {
    next(err);
  }
});

router.get('/export-docx/:conversationId', requireAuth, async (req, res, next) => {
  try {
    const { conversationId } = req.params;
    const sessionRes = await query('SELECT * FROM review_sessions WHERE id = $1', [conversationId]);
    if (sessionRes.rowCount === 0) {
      return res.status(404).json({ error: 'Session not found' });
    }

    const session = sessionRes.rows[0];
    if (session.user_id !== req.user.id && !isAdminRole(req.user.role)) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const findingsRes = await query(
      'SELECT * FROM review_findings WHERE session_id = $1 ORDER BY item_index ASC',
      [conversationId]
    );

    const buffer = await generateReviewDocxBuffer(session, findingsRes.rows);
    const safeName = encodeURIComponent(`${session.title}_reviewed.docx`);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    );
    res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${safeName}`);
    return res.send(buffer);
  } catch (err) {
    next(err);
  }
});

router.post('/share/:conversationId', requireAuth, async (req, res, next) => {
  try {
    const { conversationId } = req.params;
    const sessionRes = await query('SELECT user_id, share_id FROM review_sessions WHERE id = $1', [
      conversationId,
    ]);
    if (sessionRes.rowCount === 0) {
      return res.status(404).json({ error: 'Session not found' });
    }
    if (sessionRes.rows[0].user_id !== req.user.id && !isAdminRole(req.user.role)) {
      return res.status(403).json({ error: 'Access denied' });
    }

    let shareId = sessionRes.rows[0].share_id;
    if (!shareId) {
      shareId = uuidv4();
      await query('UPDATE review_sessions SET share_id = $1 WHERE id = $2', [
        shareId,
        conversationId,
      ]);
    }

    return res.json({ share_id: shareId, share_url: `/shared/${shareId}` });
  } catch (err) {
    next(err);
  }
});

router.get('/shared/:shareId', async (req, res, next) => {
  try {
    const { shareId } = req.params;
    const sessionRes = await query(
      `SELECT id, title, original_filename, summary, quality, focus_laws, expired_laws, pages_json, extracted_text, created_at
       FROM review_sessions
       WHERE share_id = $1`,
      [shareId]
    );
    if (sessionRes.rowCount === 0) {
      return res.status(404).json({ error: 'Shared review not found' });
    }

    const session = sessionRes.rows[0];
    const findingsRes = await query(
      'SELECT item_index, tieu_de, muc_do, bo_phan, noi_dung_phan_tich, location, de_xuat_sua FROM review_findings WHERE session_id = $1 ORDER BY item_index ASC',
      [session.id]
    );

    return res.json({
      session: {
        id: session.id,
        title: session.title,
        original_filename: session.original_filename,
        summary: session.summary,
        quality: session.quality,
        het_hieu_luc: session.expired_laws,
        pages: session.pages_json,
        extracted_text: session.extracted_text,
        created_at: session.created_at,
      },
      findings: findingsRes.rows,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/history', requireAuth, async (req, res, next) => {
  try {
    const skip = Math.max(0, Number(req.query.skip || 0));
    const limit = Math.min(100, Math.max(1, Number(req.query.limit || 20)));
    const q = String(req.query.q || '').trim();

    const params = [req.user.id];
    let searchClause = '';
    if (q) {
      params.push(`%${q}%`);
      searchClause = `AND (title ILIKE $2 OR original_filename ILIKE $2)`;
    }
    params.push(limit, skip);

    const result = await query(
      `SELECT id, title, original_filename, quality, summary, is_pinned, created_at, updated_at
       FROM review_sessions
       WHERE user_id = $1 ${searchClause}
       ORDER BY is_pinned DESC, created_at DESC
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    );

    return res.json({ items: result.rows });
  } catch (err) {
    next(err);
  }
});

router.post('/:conversationId/findings/:findingIndex/debate', requireAuth, async (req, res, next) => {
  try {
    const { conversationId, findingIndex } = req.params;
    const sessionRes = await query('SELECT * FROM review_sessions WHERE id = $1', [conversationId]);
    if (sessionRes.rowCount === 0) {
      return res.status(404).json({ error: 'Session not found' });
    }
    const session = sessionRes.rows[0];
    if (session.user_id !== req.user.id && !isAdminRole(req.user.role)) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const fRes = await query(
      'SELECT * FROM review_findings WHERE session_id = $1 AND item_index = $2 LIMIT 1',
      [conversationId, Number(findingIndex)]
    );
    if (fRes.rowCount === 0) {
      return res.status(404).json({ error: 'Finding not found' });
    }
    const f = fRes.rows[0];
    const lawUnits = await searchLawSemantic(
      `${f.tieu_de} ${f.bo_phan} ${f.noi_dung_phan_tich}`,
      session.focus_laws || [],
      5
    );

    const contextText = `Hợp đồng: ${session.title}
Điều khoản/Mục: ${f.bo_phan || 'Không rõ'}
Mức độ ban đầu: ${f.muc_do}
Phân tích ban đầu: ${f.noi_dung_phan_tich}
Đề xuất sửa ban đầu: ${JSON.stringify(f.de_xuat_sua || [])}`;

    await streamMultiAiDebate(res, {
      topic: f.tieu_de,
      contextText,
      lawUnits,
      mode: 'finding',
      userId: req.user.id,
    });
  } catch (err) {
    next(err);
  }
});

router.delete('/:conversationId', requireAuth, async (req, res, next) => {
  try {
    const { conversationId } = req.params;
    const sessionRes = await query(
      'SELECT id, user_id, original_file_path, pdf_file_path FROM review_sessions WHERE id = $1',
      [conversationId]
    );
    if (sessionRes.rowCount === 0) {
      return res.status(404).json({ error: 'Session not found' });
    }
    const session = sessionRes.rows[0];
    if (session.user_id !== req.user.id && !isAdminRole(req.user.role)) {
      return res.status(403).json({ error: 'Access denied' });
    }

    await query('DELETE FROM review_sessions WHERE id = $1', [conversationId]);

    if (session.original_file_path) {
      fs.promises.unlink(session.original_file_path).catch(() => {});
    }
    if (session.pdf_file_path && session.pdf_file_path !== session.original_file_path) {
      fs.promises.unlink(session.pdf_file_path).catch(() => {});
    }

    return res.json({ ok: true, id: conversationId });
  } catch (err) {
    next(err);
  }
});

router.patch('/:conversationId/pin', requireAuth, async (req, res, next) => {
  try {
    const { conversationId } = req.params;
    const sessionRes = await query(
      'SELECT id, user_id, is_pinned FROM review_sessions WHERE id = $1',
      [conversationId]
    );
    if (sessionRes.rowCount === 0) {
      return res.status(404).json({ error: 'Session not found' });
    }
    const session = sessionRes.rows[0];
    if (session.user_id !== req.user.id && !isAdminRole(req.user.role)) {
      return res.status(403).json({ error: 'Access denied' });
    }
    const nextPinned = typeof req.body?.is_pinned === 'boolean' ? req.body.is_pinned : !session.is_pinned;
    const updated = await query(
      `UPDATE review_sessions
       SET is_pinned = $1
       WHERE id = $2
       RETURNING id, title, original_filename, quality, summary, is_pinned, created_at, updated_at`,
      [nextPinned, conversationId]
    );
    return res.json({ item: updated.rows[0] });
  } catch (err) {
    next(err);
  }
});

router.patch('/:conversationId/title', requireAuth, async (req, res, next) => {
  try {
    const { conversationId } = req.params;
    const title = String(req.body?.title || '').trim();
    if (!title || title.length > 200) {
      return res.status(400).json({ error: 'Tên phiên rà soát phải từ 1 đến 200 ký tự' });
    }
    const sessionRes = await query(
      'SELECT id, user_id FROM review_sessions WHERE id = $1',
      [conversationId]
    );
    if (sessionRes.rowCount === 0) {
      return res.status(404).json({ error: 'Session not found' });
    }
    const session = sessionRes.rows[0];
    if (session.user_id !== req.user.id && !isAdminRole(req.user.role)) {
      return res.status(403).json({ error: 'Access denied' });
    }
    const updated = await query(
      `UPDATE review_sessions
       SET title = $1, updated_at = NOW()
       WHERE id = $2
       RETURNING id, title, original_filename, quality, summary, is_pinned, created_at, updated_at`,
      [title, conversationId]
    );
    return res.json({ item: updated.rows[0] });
  } catch (err) {
    next(err);
  }
});

router.get('/file/:conversationId', requireAuth, async (req, res, next) => {
  try {
    const { conversationId } = req.params;
    const result = await query(
      'SELECT user_id, pdf_file_path, original_filename FROM review_sessions WHERE id = $1',
      [conversationId]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Session not found' });
    }

    const session = result.rows[0];
    if (session.user_id !== req.user.id && !isAdminRole(req.user.role)) {
      return res.status(403).json({ error: 'Access denied' });
    }

    if (!session.pdf_file_path || !fs.existsSync(session.pdf_file_path)) {
      return res.status(404).json({ error: 'PDF preview not available' });
    }

    res.setHeader('Content-Type', 'application/pdf');
    return res.sendFile(path.resolve(session.pdf_file_path));
  } catch (err) {
    next(err);
  }
});

router.get('/:conversationId', requireAuth, async (req, res, next) => {
  try {
    const { conversationId } = req.params;
    const sessionRes = await query(
      'SELECT * FROM review_sessions WHERE id = $1',
      [conversationId]
    );

    if (sessionRes.rowCount === 0) {
      return res.status(404).json({ error: 'Session not found' });
    }

    const session = sessionRes.rows[0];
    if (session.user_id !== req.user.id && !isAdminRole(req.user.role)) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const findingsRes = await query(
      'SELECT * FROM review_findings WHERE session_id = $1 ORDER BY item_index ASC',
      [conversationId]
    );
    const messagesRes = await query(
      'SELECT * FROM review_messages WHERE session_id = $1 ORDER BY created_at ASC',
      [conversationId]
    );

    return res.json({
      session: {
        id: session.id,
        title: session.title,
        original_filename: session.original_filename,
        display_contract_url: session.pdf_file_path ? `/api/review/file/${session.id}` : null,
        summary: session.summary,
        quality: session.quality,
        focus_laws: session.focus_laws,
        het_hieu_luc: session.expired_laws,
        pages: session.pages_json,
        extracted_text: session.extracted_text,
        share_id: session.share_id,
        created_at: session.created_at,
      },
      findings: findingsRes.rows,
      messages: messagesRes.rows,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
