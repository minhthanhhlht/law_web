import { Router } from 'express';
import { z } from 'zod';
import { query } from '../config/db.js';
import { optionalAuth, requireAuth } from '../middlewares/auth.js';
import {
  getLawDocumentById,
  listLawDocuments,
  searchLawByNumber,
  searchLawSemantic,
} from '../services/lawRagService.js';

const router = Router();

const citationsSchema = z.object({
  texts: z.array(z.string()).max(50),
});

router.post('/citations', optionalAuth, async (req, res, next) => {
  try {
    const parsed = citationsSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid texts payload' });
    }

    const joined = parsed.data.texts.join(' ');
    const regex = /\b\d{1,4}\/\d{4}\/[A-ZĐƯƠĂÂÊÔ0-9-]+\b/g;
    const numbers = Array.from(new Set(joined.match(regex) || []));
    if (numbers.length === 0) {
      return res.json({ items: [] });
    }

    const result = await query(
      `SELECT id, ref, number, title, eff_status, effective_from
       FROM law_documents
       WHERE number = ANY($1::text[])`,
      [numbers]
    );

    res.json({ items: result.rows });
  } catch (err) {
    next(err);
  }
});

router.get('/search', requireAuth, async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim();
    if (!q) {
      const docs = await listLawDocuments();
      return res.json({ items: docs, mode: 'documents' });
    }
    const items = await searchLawSemantic(q, [], 20);
    res.json({ items, mode: 'units' });
  } catch (err) {
    next(err);
  }
});

router.get('/citations', requireAuth, async (req, res, next) => {
  try {
    const number = String(req.query.number || '').trim();
    if (!number) {
      return res.status(400).json({ error: 'Query param "number" is required' });
    }
    const items = await searchLawByNumber(number);
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', requireAuth, async (req, res, next) => {
  try {
    const doc = await getLawDocumentById(req.params.id);
    if (!doc) {
      return res.status(404).json({ error: 'Law document not found' });
    }
    res.json({ item: doc });
  } catch (err) {
    next(err);
  }
});

export default router;
