import fs from 'node:fs/promises';
import path from 'node:path';
import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middlewares/auth.js';
import { avatarsDir, uploadAvatar } from '../middlewares/upload.js';
import { loginUser, registerUser, updateUserAvatar, updateUserProfile } from '../services/authService.js';

const router = Router();

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6).max(100),
  name: z.string().min(2).max(100),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

router.post('/register', async (req, res, next) => {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid input', details: parsed.error.flatten() });
    }
    const result = await registerUser(parsed.data);
    return res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid input', details: parsed.error.flatten() });
    }
    const result = await loginUser(parsed.data);
    return res.json(result);
  } catch (err) {
    next(err);
  }
});

router.get('/me', requireAuth, (req, res) => {
  return res.json({ user: req.user });
});

const updateMeSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  phone: z.string().max(30).optional(),
  company: z.string().max(150).optional(),
  position: z.string().max(100).optional(),
  bio: z.string().max(500).optional(),
  current_password: z.string().min(1).optional(),
  new_password: z.string().min(6).max(100).optional(),
});

router.patch('/me', requireAuth, async (req, res, next) => {
  try {
    const parsed = updateMeSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Thông tin cập nhật không hợp lệ', details: parsed.error.flatten() });
    }
    const result = await updateUserProfile(req.user.id, parsed.data);
    return res.json(result);
  } catch (err) {
    next(err);
  }
});

router.post('/avatar', requireAuth, uploadAvatar.single('avatar'), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Vui lòng chọn ảnh đại diện' });
    }
    const avatarUrl = `/api/auth/avatar/${req.file.filename}`;
    const { user, prevUrl } = await updateUserAvatar(req.user.id, avatarUrl);

    if (prevUrl && prevUrl.startsWith('/api/auth/avatar/')) {
      const oldName = path.basename(prevUrl);
      await fs.unlink(path.join(avatarsDir, oldName)).catch(() => {});
    }

    return res.json({ user });
  } catch (err) {
    next(err);
  }
});

router.get('/avatar/:filename', async (req, res) => {
  const safeName = path.basename(req.params.filename || '');
  if (!safeName || safeName !== req.params.filename) {
    return res.status(400).json({ error: 'Invalid filename' });
  }
  const fullPath = path.join(avatarsDir, safeName);
  try {
    await fs.access(fullPath);
    res.setHeader('Cache-Control', 'public, max-age=604800');
    return res.sendFile(fullPath);
  } catch {
    return res.status(404).json({ error: 'Avatar not found' });
  }
});

export default router;
