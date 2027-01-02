import fs from 'node:fs/promises';
import path from 'node:path';
import { Router } from 'express';
import { z } from 'zod';
import { requireAdmin, requireAuth } from '../middlewares/auth.js';
import { uploadLawFile } from '../middlewares/upload.js';
import {
  createUserByAdmin,
  listAiSettings,
  listUsers,
  resetUserPasswordByAdmin,
  updateAiSetting,
  updateUserByAdmin,
} from '../services/adminService.js';
import { listProviderModels, testProviderConnection } from '../services/aiProviderService.js';
import {
  extractDocText,
  extractDocxPages,
  extractPdfPages,
  ocrPdfWithGemini,
} from '../services/documentService.js';
import { ingestLawDocument, listLawDocuments } from '../services/lawRagService.js';
import { syncLawsFromPortal } from '../services/lawSyncService.js';
import { getAiUsageAnalytics } from '../services/aiUsageService.js';

const router = Router();

router.use(requireAuth, requireAdmin);

const aiSettingSchema = z.object({
  is_default: z.boolean().optional(),
  is_enabled: z.boolean().optional(),
  model_basic: z.string().min(1).optional(),
  model_advanced: z.string().min(1).optional(),
  api_key: z.string().optional(),
  temperature: z.number().min(0).max(2).optional(),
  max_tokens: z.number().int().min(256).max(128000).optional(),
});

const userCreateSchema = z.object({
  name: z.string().min(2).max(100),
  email: z.string().email(),
  password: z.string().min(6).max(100),
  role: z.enum(['super', 'admin', 'user']).optional().default('user'),
});

const userPatchSchema = z.object({
  role: z.enum(['super', 'admin', 'user']).optional(),
  is_active: z.boolean().optional(),
});

const userResetPasswordSchema = z.object({
  new_password: z.string().min(6).max(100),
});

const lawUploadSchema = z.object({
  ref: z.string().optional().default(''),
  number: z.string().optional().default(''),
  title: z.string().optional().default(''),
  type: z.string().optional().default(''),
  agency: z.string().optional().default(''),
  eff_status: z.coerce.number().int().min(0).max(2).optional().default(1),
  issued_on: z.string().optional().nullable(),
  effective_from: z.string().optional().nullable(),
  replaces_number: z.string().optional().nullable(),
  content_text: z.string().optional().default(''),
});

router.get('/ai-settings', async (_req, res, next) => {
  try {
    const items = await listAiSettings();
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

router.get('/ai-usage', async (req, res, next) => {
  try {
    const days = Number(req.query.days) || 30;
    const provider = String(req.query.provider || 'all');
    const page = Number(req.query.page) || 1;
    const pageSize = Number(req.query.pageSize) || 20;
    const data = await getAiUsageAnalytics({ days, provider, page, pageSize });
    res.json(data);
  } catch (err) {
    next(err);
  }
});

router.put('/ai-settings/:provider', async (req, res, next) => {
  try {
    const { provider } = req.params;
    if (!['gemini', 'claude', 'openai'].includes(provider)) {
      return res.status(400).json({ error: 'Invalid provider' });
    }
    const parsed = aiSettingSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid payload', details: parsed.error.flatten() });
    }
    const updated = await updateAiSetting(provider, parsed.data, req.user.id);
    res.json({ item: updated });
  } catch (err) {
    next(err);
  }
});

router.post('/ai-settings/:provider/test', async (req, res) => {
  try {
    const { provider } = req.params;
    const apiKey = typeof req.body?.api_key === 'string' ? req.body.api_key : null;
    const result = await testProviderConnection(provider, apiKey);
    res.json(result);
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

router.post('/ai-settings/:provider/models', async (req, res) => {
  try {
    const { provider } = req.params;
    const apiKey = typeof req.body?.api_key === 'string' ? req.body.api_key : null;
    const models = await listProviderModels(provider, apiKey);
    res.json({ ok: true, items: models });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

router.get('/users', async (req, res, next) => {
  try {
    const items = await listUsers(req.user);
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

router.post('/users', async (req, res, next) => {
  try {
    const parsed = userCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Dữ liệu tài khoản không hợp lệ', details: parsed.error.flatten() });
    }
    const created = await createUserByAdmin(parsed.data, req.user);
    res.status(201).json({ user: created });
  } catch (err) {
    next(err);
  }
});

router.patch('/users/:id', async (req, res, next) => {
  try {
    const parsed = userPatchSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid payload', details: parsed.error.flatten() });
    }
    const updated = await updateUserByAdmin(req.params.id, parsed.data, req.user);
    res.json({ user: updated });
  } catch (err) {
    next(err);
  }
});

router.post('/users/:id/reset-password', async (req, res, next) => {
  try {
    const parsed = userResetPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Mật khẩu mới phải từ 6 đến 100 ký tự',
        details: parsed.error.flatten(),
      });
    }
    const result = await resetUserPasswordByAdmin(req.params.id, parsed.data.new_password, req.user);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.get('/laws', async (_req, res, next) => {
  try {
    const items = await listLawDocuments();
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

router.post('/laws/upload', uploadLawFile.single('file'), async (req, res, next) => {
  const wantsStream = req.query.stream === '1' || req.headers.accept?.includes('text/event-stream');
  const sendEvent = (payload) => {
    if (!wantsStream || res.writableEnded) return;
    res.write(`data: ${JSON.stringify(payload)}\n\n`);
  };

  if (wantsStream) {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();
  }

  const fail = (status, message, extra = {}) => {
    if (wantsStream) {
      sendEvent({ stage: 'error', percent: 0, error: message });
      return res.end();
    }
    return res.status(status).json({ error: message, ...extra });
  };

  try {
    const parsed = lawUploadSchema.safeParse(req.body);
    if (!parsed.success) {
      return fail(400, 'Dữ liệu văn bản luật không hợp lệ', { details: parsed.error.flatten() });
    }

    let contentText = (parsed.data.content_text || '').trim();
    const originalFilename = req.file?.originalname || '';
    if (req.file) {
      const ext = path.extname(req.file.originalname).toLowerCase();
      sendEvent({ stage: 'extracting', percent: 35, message: `Đang đọc nội dung file (${ext || 'text'})...` });
      try {
        if (ext === '.pdf') {
          const pages = await extractPdfPages(req.file.path);
          contentText = pages.map((p) => p.text).filter(Boolean).join('\n\n');
          if (contentText.length < 10) {
            sendEvent({ stage: 'extracting', percent: 45, message: 'PDF dạng scan — đang nhận dạng chữ bằng Gemini OCR...' });
            contentText = await ocrPdfWithGemini(req.file.path);
          }
          if (contentText.length < 10) {
            return fail(
              400,
              'File PDF không có lớp chữ (PDF scan). Vui lòng cấu hình Gemini API Key để tự động OCR hoặc dán nội dung vào ô bên dưới.'
            );
          }
        } else if (ext === '.docx') {
          const pages = await extractDocxPages(req.file.path);
          contentText = pages.map((p) => p.text).filter(Boolean).join('\n\n');
        } else if (ext === '.doc') {
          sendEvent({ stage: 'extracting', percent: 42, message: 'Đang trích xuất nội dung file .doc...' });
          contentText = await extractDocText(req.file.path);
          if (contentText.length < 10) {
            return fail(
              400,
              'Không trích xuất được chữ từ file .doc này. Vui lòng thử lưu sang .docx/.pdf hoặc dán nội dung vào ô bên dưới.'
            );
          }
        } else {
          const raw = await fs.readFile(req.file.path, 'utf8');
          contentText =
            ext === '.html' || ext === '.htm'
              ? raw.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
              : raw.trim();
        }
        sendEvent({ stage: 'extracting', percent: 55, message: 'Đã trích xuất xong nội dung văn bản.' });
      } finally {
        await fs.unlink(req.file.path).catch(() => {});
      }
    }

    if (contentText.length < 10) {
      return fail(400, 'Nội dung văn bản luật quá ngắn (tối thiểu 10 ký tự) hoặc file không có chữ.');
    }

    const doc = await ingestLawDocument({
      ...parsed.data,
      original_filename: originalFilename,
      content_text: contentText,
      onProgress: (info) => sendEvent(info),
    });

    if (wantsStream) {
      sendEvent({
        stage: 'done',
        percent: 100,
        message: `Hoàn tất! Đã nạp ${doc.unit_count} điều khoản vào Kho Luật.`,
        item: doc,
      });
      return res.end();
    }

    res.status(201).json({ item: doc });
  } catch (err) {
    if (wantsStream) {
      sendEvent({ stage: 'error', percent: 0, error: err?.message || 'Lỗi nạp văn bản luật' });
      return res.end();
    }
    next(err);
  }
});

const lawSyncSchema = z.object({
  source: z.enum(['chinhphu', 'congbao', 'vbpl']).default('chinhphu'),
  mode: z.enum(['latest', 'url']).default('latest'),
  url: z.string().max(1000).optional().default(''),
  keyword: z.string().max(200).optional().default(''),
  docType: z.string().max(50).optional().default('all'),
  limit: z.coerce.number().int().min(1).max(20).optional().default(5),
});

router.post('/laws/sync', async (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const sendEvent = (payload) => {
    if (!res.writableEnded) {
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    }
  };

  try {
    const parsed = lawSyncSchema.safeParse(req.body || {});
    if (!parsed.success) {
      sendEvent({ stage: 'error', percent: 0, error: 'Tham số đồng bộ không hợp lệ.' });
      return res.end();
    }

    const result = await syncLawsFromPortal({
      ...parsed.data,
      onProgress: (info) => sendEvent(info),
    });

    sendEvent({
      stage: 'done',
      percent: 100,
      message: `Hoàn tất đồng bộ ${result.synced.length} văn bản${result.errors.length ? ` (${result.errors.length} lỗi)` : ''}.`,
      syncedCount: result.synced.length,
      errorCount: result.errors.length,
      errors: result.errors,
    });
    res.end();
  } catch (err) {
    sendEvent({ stage: 'error', percent: 0, error: err?.message || 'Đồng bộ Kho Luật thất bại' });
    res.end();
  }
});

export default router;
