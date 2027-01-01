import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middlewares/auth.js';
import { loginUser, registerUser, updateUserProfile } from '../services/authService.js';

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

export default router;
