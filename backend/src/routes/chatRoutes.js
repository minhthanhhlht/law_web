import { Router } from 'express';
import { z } from 'zod';
import { optionalAuth } from '../middlewares/auth.js';
import {
  deleteChatConversation,
  getChatConversation,
  listChatConversations,
  renameChatConversation,
  streamLegalChat,
  toggleChatConversationPin,
} from '../services/aiChatService.js';
import { stopStreamById } from '../services/aiReviewService.js';
import { streamMultiAiDebate } from '../services/aiDebateService.js';
import { searchLawSemantic } from '../services/lawRagService.js';

const router = Router();

const chatStreamSchema = z.object({
  prompt: z.string().min(1),
  conversation_id: z.string().uuid().optional().nullable(),
  anonymous_id: z.string().uuid().optional().nullable(),
  answer_mode: z.enum(['fast', 'auto', 'detailed']).optional().default('auto'),
  quality: z.enum(['basic', 'advanced']).optional().default('basic'),
  focus_laws: z.array(z.string()).optional().default([]),
  recent_law: z.boolean().optional().default(false),
});

router.post('/stream', optionalAuth, async (req, res) => {
  const parsed = chatStreamSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid chat payload', details: parsed.error.flatten() });
  }
  await streamLegalChat(res, {
    user: req.user,
    anonymousId: parsed.data.anonymous_id || null,
    conversationId: parsed.data.conversation_id || null,
    prompt: parsed.data.prompt,
    answerMode: parsed.data.answer_mode,
    quality: parsed.data.quality,
    focusLaws: parsed.data.focus_laws,
    recentLaw: parsed.data.recent_law,
  });
});

router.get('/history', optionalAuth, async (req, res, next) => {
  try {
    const anonymousId = String(req.query.anonymous_id || '').trim() || null;
    const items = await listChatConversations({ user: req.user, anonymousId });
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', optionalAuth, async (req, res, next) => {
  try {
    const anonymousId = String(req.query.anonymous_id || '').trim() || null;
    const data = await getChatConversation({
      user: req.user,
      anonymousId,
      conversationId: req.params.id,
    });
    if (!data) {
      return res.status(404).json({ error: 'Conversation not found' });
    }
    res.json(data);
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/pin', optionalAuth, async (req, res, next) => {
  try {
    const anonymousId = String(req.body?.anonymous_id || req.query.anonymous_id || '').trim() || null;
    const isPinned = typeof req.body?.is_pinned === 'boolean' ? req.body.is_pinned : undefined;
    const item = await toggleChatConversationPin({
      user: req.user,
      anonymousId,
      conversationId: req.params.id,
      isPinned,
    });
    if (!item) {
      return res.status(404).json({ error: 'Conversation not found' });
    }
    res.json({ item });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/title', optionalAuth, async (req, res, next) => {
  try {
    const title = String(req.body?.title || '').trim();
    if (!title || title.length > 200) {
      return res.status(400).json({ error: 'Tên cuộc trò chuyện phải từ 1 đến 200 ký tự' });
    }
    const anonymousId = String(req.body?.anonymous_id || req.query.anonymous_id || '').trim() || null;
    const item = await renameChatConversation({
      user: req.user,
      anonymousId,
      conversationId: req.params.id,
      title,
    });
    if (!item) {
      return res.status(404).json({ error: 'Conversation not found' });
    }
    res.json({ item });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', optionalAuth, async (req, res, next) => {
  try {
    const anonymousId = String(req.query.anonymous_id || req.body?.anonymous_id || '').trim() || null;
    const ok = await deleteChatConversation({
      user: req.user,
      anonymousId,
      conversationId: req.params.id,
    });
    if (!ok) {
      return res.status(404).json({ error: 'Conversation not found' });
    }
    res.json({ ok: true, id: req.params.id });
  } catch (err) {
    next(err);
  }
});

router.post('/debate', optionalAuth, async (req, res) => {
  const parsed = chatStreamSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid debate payload', details: parsed.error.flatten() });
  }
  const lawUnits = await searchLawSemantic(parsed.data.prompt, parsed.data.focus_laws || [], 5).catch(() => []);
  await streamMultiAiDebate(res, {
    topic: parsed.data.prompt,
    lawUnits,
    mode: 'chat',
    userId: req.user?.id || null,
    anonymousId: parsed.data.anonymous_id || null,
    conversationId: parsed.data.conversation_id || null,
  });
});

router.post('/stop', optionalAuth, (req, res) => {
  const streamId = String(req.body?.stream_id || '');
  const stopped = streamId ? stopStreamById(streamId) : false;
  res.json({ ok: true, stopped });
});

export default router;
