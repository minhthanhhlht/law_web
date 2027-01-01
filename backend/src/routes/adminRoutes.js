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
  updateAiSetting,
  updateUserByAdmin,
} from '../services/adminService.js';
import { listProviderModels, testProviderConnection } from '../services/aiProviderService.js';
import {
  convertDocToPdf,
  extractDocxPages,
  extractPdfPages,
  ocrPdfWithGemini,
} from '../services/documentService.js';
import { ingestLawDocument, listLawDocuments } from '../services/lawRagService.js';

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

const lawUploadSchema = z.object({
  ref: z.string().min(2),
  number: z.string().min(2),
  title: z.string().min(2),
  type: z.string().optional().default('Luật'),
  agency: z.string().optional().default('Quốc hội'),
  eff_status: z.coerce.number().int().min(0).max(2).optional().default(1),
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

router.get('/users', async (_req, res, next) => {
  try {
    const items = await listUsers();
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

router.get('/laws', async (_req, res, next) => {
  try {
    const items = await listLawDocuments();
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

router.post('/laws/upload', uploadLawFile.single('file'), async (req, res, next) => {
  try {
    const parsed = lawUploadSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid law payload', details: parsed.error.flatten() });
    }

    let contentText = (parsed.data.content_text || '').trim();
    if (req.file) {
      const ext = path.extname(req.file.originalname).toLowerCase();
      try {
        if (ext === '.pdf') {
          const pages = await extractPdfPages(req.file.path);
          contentText = pages.map((p) => p.text).filter(Boolean).join('\n\n');
          if (contentText.length < 10) {
            contentText = await ocrPdfWithGemini(req.file.path);
          }
          if (contentText.length < 10) {
            return res.status(400).json({
              error:
                'File PDF không có lớp chữ (PDF scan). Vui lòng cấu hình Gemini API Key để tự động OCR hoặc dán nội dung vào ô bên dưới.',
            });
          }
        } else if (ext === '.docx') {
          const pages = await extractDocxPages(req.file.path);
          contentText = pages.map((p) => p.text).filter(Boolean).join('\n\n');
        } else if (ext === '.doc') {
          const convertedPdf = await convertDocToPdf(req.file.path);
          if (!convertedPdf) {
            return res.status(400).json({
              error:
                'Định dạng .doc cũ cần LibreOffice để đọc. Vui lòng lưu file sang .docx/.pdf hoặc dán nội dung vào ô bên dưới.',
            });
          }
          const pages = await extractPdfPages(convertedPdf);
          contentText = pages.map((p) => p.text).filter(Boolean).join('\n\n');
        } else {
          const raw = await fs.readFile(req.file.path, 'utf8');
          contentText =
            ext === '.html' || ext === '.htm'
              ? raw.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
              : raw.trim();
        }
      } finally {
        await fs.unlink(req.file.path).catch(() => {});
      }
    }

    if (contentText.length < 10) {
      return res.status(400).json({
        error: 'Nội dung văn bản luật quá ngắn (tối thiểu 10 ký tự) hoặc file không có chữ.',
      });
    }

    const doc = await ingestLawDocument({
      ...parsed.data,
      content_text: contentText,
    });
    res.status(201).json({ item: doc });
  } catch (err) {
    next(err);
  }
});

export default router;
