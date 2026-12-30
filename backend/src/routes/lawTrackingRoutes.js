import { Router } from 'express';
import { query } from '../config/db.js';
import { optionalAuth } from '../middlewares/auth.js';

const router = Router();

router.use(optionalAuth);

router.get('/', async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim();
    const suggest = req.query.suggest === 'true';
    const type = String(req.query.type || '').trim();
    const status = String(req.query.status || '').trim();
    const year = Number(req.query.year || 0);
    const upcoming = req.query.upcoming === 'true';
    const sort = String(req.query.sort || 'newest');
    const order = req.query.order === 'asc' ? 'ASC' : 'DESC';
    const page = Math.max(1, Number(req.query.page || 1));
    const pageSize = Math.min(50, Math.max(1, Number(req.query.page_size || 20)));
    const offset = (page - 1) * pageSize;

    const conditions = [];
    const params = [];

    if (q) {
      params.push(`%${q}%`);
      conditions.push(`(d.title ILIKE $${params.length} OR d.number ILIKE $${params.length})`);
    }
    if (type) {
      if (type === 'Khác') {
        conditions.push(
          `d.type NOT IN ('Luật', 'Bộ luật', 'Nghị định', 'Thông tư', 'Quyết định', 'Nghị quyết')`
        );
      } else {
        params.push(type);
        conditions.push(`d.type = $${params.length}`);
      }
    }
    if (status === 'affecting') {
      conditions.push(
        `(EXISTS (SELECT 1 FROM law_relations r WHERE r.source_doc_id = d.id OR r.target_doc_id = d.id))`
      );
    } else if (status === '1') {
      conditions.push('d.eff_status = 1');
    } else if (status === '0') {
      conditions.push('d.eff_status = 0');
    } else if (status === '2') {
      conditions.push('d.eff_status = 2');
    }
    if (upcoming) {
      conditions.push('d.eff_status = 2');
    }
    if (year > 1900) {
      params.push(year);
      conditions.push(
        `EXTRACT(YEAR FROM COALESCE(d.issued_on, d.effective_from, d.created_at))::int = $${params.length}`
      );
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const orderExpr =
      sort === 'effective'
        ? 'd.effective_from'
        : sort === 'most_amenders'
        ? 'incoming_amends_count'
        : 'COALESCE(d.issued_on, d.effective_from, d.created_at)';

    if (suggest) {
      params.push(10);
      const sugRes = await query(
        `SELECT d.id, d.ref, d.number, d.title, d.eff_status
         FROM law_documents d
         ${whereClause}
         ORDER BY COALESCE(d.issued_on, d.effective_from, d.created_at) DESC
         LIMIT $${params.length}`,
        params
      );
      return res.json({ items: sugRes.rows });
    }

    const countRes = await query(
      `SELECT COUNT(*)::int AS total FROM law_documents d ${whereClause}`,
      params
    );

    params.push(pageSize, offset);
    const itemsRes = await query(
      `SELECT d.id, d.ref, d.number, d.title, d.type, d.agency, d.signer,
              d.eff_status, d.effective_from, d.issued_on, d.created_at,
              COALESCE(
                (SELECT json_agg(td.number)
                 FROM law_relations r
                 JOIN law_documents td ON td.id = r.target_doc_id
                 WHERE r.source_doc_id = d.id AND r.kind = 'replaces'),
                '[]'::json
              ) AS replaces_numbers,
              (SELECT COUNT(*)::int FROM law_relations r WHERE r.source_doc_id = d.id AND r.kind = 'amends') AS amends_count,
              (SELECT COUNT(*)::int FROM law_relations r WHERE r.target_doc_id = d.id AND r.kind IN ('amends', 'replaces')) AS incoming_amends_count,
              (SELECT COUNT(*)::int FROM law_relations r WHERE r.source_doc_id = d.id OR r.target_doc_id = d.id) AS total_relations
       FROM law_documents d
       ${whereClause}
       ORDER BY ${orderExpr} ${order} NULLS LAST
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    );

    res.json({
      items: itemsRes.rows,
      total: countRes.rows[0]?.total || 0,
      page,
      page_size: pageSize,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/filters', async (_req, res, next) => {
  try {
    const typesRes = await query(
      `SELECT type, COUNT(*)::int AS count
       FROM law_documents
       WHERE type <> ''
       GROUP BY type
       ORDER BY count DESC`
    );
    const yearsRes = await query(
      `SELECT EXTRACT(YEAR FROM COALESCE(issued_on, effective_from, created_at))::int AS year,
              COUNT(*)::int AS count
       FROM law_documents
       GROUP BY year
       ORDER BY year DESC`
    );
    const totalRes = await query('SELECT COUNT(*)::int AS total FROM law_documents');
    const affectingRes = await query(
      `SELECT COUNT(DISTINCT d.id)::int AS affecting_total
       FROM law_documents d
       WHERE EXISTS (SELECT 1 FROM law_relations r WHERE r.source_doc_id = d.id OR r.target_doc_id = d.id)`
    );

    res.json({
      types: typesRes.rows,
      years: yearsRes.rows,
      total: totalRes.rows[0]?.total || 0,
      affecting_total: affectingRes.rows[0]?.affecting_total || 0,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/highlights', async (_req, res, next) => {
  try {
    const newestRes = await query(
      `SELECT id, ref, number, title, type, eff_status, issued_on, effective_from, created_at
       FROM law_documents
       ORDER BY COALESCE(issued_on, effective_from, created_at) DESC
       LIMIT 5`
    );

    const mostAmendedRes = await query(
      `SELECT d.id, d.ref, d.number, d.title, d.type, d.eff_status, d.issued_on, d.effective_from, d.created_at,
              COUNT(r.id)::int AS amend_count
       FROM law_documents d
       LEFT JOIN law_relations r ON r.target_doc_id = d.id
       GROUP BY d.id
       ORDER BY amend_count DESC, d.created_at DESC
       LIMIT 5`
    );

    res.json({
      newest_laws: newestRes.rows,
      most_amended: mostAmendedRes.rows,
    });
  } catch (err) {
    next(err);
  }
});

async function findDocByIdOrRef(idOrSlug) {
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idOrSlug);
  const res = await query(
    isUuid
      ? 'SELECT * FROM law_documents WHERE id = $1 LIMIT 1'
      : 'SELECT * FROM law_documents WHERE ref = $1 LIMIT 1',
    [idOrSlug]
  );
  return res.rowCount > 0 ? res.rows[0] : null;
}

router.get('/:idOrSlug/relations', async (req, res, next) => {
  try {
    const doc = await findDocByIdOrRef(req.params.idOrSlug);
    if (!doc) return res.status(404).json({ error: 'Law document not found' });

    const outgoingRes = await query(
      `SELECT r.id, r.kind, r.whole, r.effective_from,
              d.id AS target_id, d.ref AS target_ref, d.number AS target_number, d.title AS target_title, d.eff_status AS target_eff_status
       FROM law_relations r
       JOIN law_documents d ON d.id = r.target_doc_id
       WHERE r.source_doc_id = $1`,
      [doc.id]
    );
    const incomingRes = await query(
      `SELECT r.id, r.kind, r.whole, r.effective_from,
              d.id AS source_id, d.ref AS source_ref, d.number AS source_number, d.title AS source_title, d.eff_status AS source_eff_status
       FROM law_relations r
       JOIN law_documents d ON d.id = r.source_doc_id
       WHERE r.target_doc_id = $1`,
      [doc.id]
    );

    res.json({
      document: {
        id: doc.id,
        ref: doc.ref,
        number: doc.number,
        title: doc.title,
        type: doc.type,
        agency: doc.agency,
        signer: doc.signer,
        eff_status: doc.eff_status,
        effective_from: doc.effective_from,
        issued_on: doc.issued_on,
      },
      outgoing: outgoingRes.rows,
      incoming: incomingRes.rows,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:id/html', async (req, res, next) => {
  try {
    const doc = await findDocByIdOrRef(req.params.id);
    if (!doc) return res.status(404).json({ error: 'Law document not found' });

    const unitsRes = await query(
      'SELECT id, unit_index, article_no, clause_no, heading, content_text FROM law_units WHERE document_id = $1 ORDER BY unit_index ASC',
      [doc.id]
    );
    res.json({ html_content: doc.html_content, units: unitsRes.rows });
  } catch (err) {
    next(err);
  }
});

router.get('/:id/consolidated', async (req, res, next) => {
  try {
    const doc = await findDocByIdOrRef(req.params.id);
    if (!doc) return res.status(404).json({ error: 'Law document not found' });
    res.json({ consolidated_html: doc.consolidated_html || doc.html_content });
  } catch (err) {
    next(err);
  }
});

router.get('/:id/amends', async (req, res, next) => {
  try {
    const doc = await findDocByIdOrRef(req.params.id);
    if (!doc) return res.status(404).json({ error: 'Law document not found' });

    const resRel = await query(
      `SELECT r.*, d.number, d.title
       FROM law_relations r
       JOIN law_documents d ON d.id = r.source_doc_id
       WHERE r.target_doc_id = $1 AND r.kind IN ('amends', 'replaces')`,
      [doc.id]
    );
    res.json({ items: resRel.rows });
  } catch (err) {
    next(err);
  }
});

router.get('/:id/marks', async (req, res, next) => {
  try {
    const unitsRes = await query(
      `SELECT id, unit_index, article_no, heading, marks FROM law_units WHERE document_id = $1 AND jsonb_array_length(marks) > 0`,
      [req.params.id]
    );
    res.json({ items: unitsRes.rows });
  } catch (err) {
    next(err);
  }
});

router.get('/:id/guidances', async (req, res, next) => {
  try {
    const resRel = await query(
      `SELECT r.*, d.id AS doc_id, d.number, d.title
       FROM law_relations r
       JOIN law_documents d ON d.id = r.source_doc_id
       WHERE r.target_doc_id = $1 AND r.kind = 'guides'`,
      [req.params.id]
    );
    res.json({ items: resRel.rows });
  } catch (err) {
    next(err);
  }
});

router.get('/:id/forms', async (req, res, next) => {
  try {
    const formsRes = await query(
      'SELECT id, form_key, code, title, file_url FROM law_forms WHERE document_id = $1',
      [req.params.id]
    );
    res.json({ items: formsRes.rows });
  } catch (err) {
    next(err);
  }
});

export default router;
