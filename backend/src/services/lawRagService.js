import { pool, query } from '../config/db.js';

export async function listLawDocuments() {
  const res = await query(
    `SELECT id, ref, number, title, type, agency, eff_status, effective_from, created_at
     FROM law_documents
     ORDER BY created_at DESC`
  );
  return res.rows;
}

export async function getLawDocumentById(id) {
  const docRes = await query(
    `SELECT id, ref, number, title, type, agency, signer, eff_status, effective_from, issued_on, html_content, created_at, updated_at
     FROM law_documents
     WHERE id = $1`,
    [id]
  );
  if (docRes.rowCount === 0) {
    return null;
  }

  const unitsRes = await query(
    `SELECT id, unit_index, article_no, clause_no, heading, content_text
     FROM law_units
     WHERE document_id = $1
     ORDER BY unit_index ASC`,
    [id]
  );

  return {
    ...docRes.rows[0],
    units: unitsRes.rows,
  };
}

function splitLawIntoUnits(contentText) {
  const normalized = contentText.replace(/\r\n/g, '\n').trim();
  const articleRegex = /(?:^|\n)(Điều\s+\d+[a-zA-Z]?\.?[^\n]*)/g;
  const matches = Array.from(normalized.matchAll(articleRegex));

  if (matches.length === 0) {
    return [
      {
        unit_index: 1,
        article_no: '',
        heading: 'Nội dung văn bản',
        content_text: normalized,
      },
    ];
  }

  const units = [];
  for (let i = 0; i < matches.length; i += 1) {
    const start = matches[i].index ?? 0;
    const end = i + 1 < matches.length ? (matches[i + 1].index ?? normalized.length) : normalized.length;
    const block = normalized.slice(start, end).trim();
    const headingLine = matches[i][1].trim();
    const articleNumMatch = headingLine.match(/Điều\s+(\d+[a-zA-Z]?)/i);

    units.push({
      unit_index: i + 1,
      article_no: articleNumMatch ? articleNumMatch[1] : '',
      heading: headingLine,
      content_text: block,
    });
  }
  return units;
}

export async function ingestLawDocument({
  ref,
  number,
  title,
  type = 'Luật',
  agency = 'Quốc hội',
  eff_status = 1,
  effective_from = null,
  replaces_number = null,
  content_text,
  onProgress,
}) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    onProgress?.({ stage: 'indexing', percent: 60, message: 'Đang lưu thông tin văn bản vào cơ sở dữ liệu...' });

    const docRes = await client.query(
      `INSERT INTO law_documents (ref, number, title, type, agency, eff_status, effective_from, html_content)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (ref) DO UPDATE
       SET number = EXCLUDED.number,
           title = EXCLUDED.title,
           type = EXCLUDED.type,
           agency = EXCLUDED.agency,
           eff_status = EXCLUDED.eff_status,
           effective_from = EXCLUDED.effective_from,
           html_content = EXCLUDED.html_content,
           updated_at = NOW()
       RETURNING *`,
      [ref.trim(), number.trim(), title.trim(), type, agency, eff_status, effective_from || null, content_text]
    );

    const doc = docRes.rows[0];
    await client.query('DELETE FROM law_units WHERE document_id = $1', [doc.id]);

    const units = splitLawIntoUnits(content_text);
    const totalUnits = units.length;
    onProgress?.({
      stage: 'indexing',
      percent: 65,
      message: `Đang đánh chỉ mục ${totalUnits} điều khoản...`,
      current: 0,
      total: totalUnits,
    });

    const reportEvery = Math.max(1, Math.floor(totalUnits / 15));
    for (let i = 0; i < totalUnits; i++) {
      const unit = units[i];
      await client.query(
        `INSERT INTO law_units (document_id, unit_index, article_no, heading, content_text)
         VALUES ($1, $2, $3, $4, $5)`,
        [doc.id, unit.unit_index, unit.article_no, unit.heading, unit.content_text]
      );
      if ((i + 1) % reportEvery === 0 || i + 1 === totalUnits) {
        const pct = 65 + Math.round(((i + 1) / Math.max(1, totalUnits)) * 30);
        onProgress?.({
          stage: 'indexing',
          percent: pct,
          message: `Đang đánh chỉ mục điều khoản (${i + 1}/${totalUnits})...`,
          current: i + 1,
          total: totalUnits,
        });
      }
    }

    if (replaces_number && replaces_number.trim()) {
      const targetRes = await client.query(
        'SELECT id FROM law_documents WHERE number = $1 LIMIT 1',
        [replaces_number.trim()]
      );
      if (targetRes.rowCount > 0) {
        const targetId = targetRes.rows[0].id;
        await client.query(
          `INSERT INTO law_relations (source_doc_id, target_doc_id, kind, whole, effective_from)
           VALUES ($1, $2, 'replaces', TRUE, $3)`,
          [doc.id, targetId, effective_from || null]
        );
        await client.query(
          'UPDATE law_documents SET eff_status = 0, updated_at = NOW() WHERE id = $1',
          [targetId]
        );
      }
    }

    await client.query('COMMIT');
    return { ...doc, unit_count: units.length };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function searchLawByNumber(number) {
  const res = await query(
    `SELECT d.id, d.ref, d.number, d.title, d.eff_status, d.effective_from,
            u.article_no, u.heading, u.content_text
     FROM law_documents d
     LEFT JOIN law_units u ON u.document_id = d.id
     WHERE d.number ILIKE $1
     ORDER BY u.unit_index ASC
     LIMIT 10`,
    [`%${number.trim()}%`]
  );
  return res.rows;
}

export async function searchLawSemantic(queryText, focusLaws = [], limit = 6) {
  const cleanQuery = (queryText || '').trim();
  if (!cleanQuery) return [];

  const params = [cleanQuery, limit];
  let focusClause = '';
  if (Array.isArray(focusLaws) && focusLaws.length > 0) {
    params.push(focusLaws);
    focusClause = 'AND (d.number = ANY($3::text[]) OR d.title = ANY($3::text[]))';
  }

  const res = await query(
    `SELECT d.id AS document_id, d.number, d.title, d.eff_status,
            u.article_no, u.heading, u.content_text,
            ts_rank(u.search_tsv, plainto_tsquery('simple', $1)) AS rank
     FROM law_units u
     JOIN law_documents d ON d.id = u.document_id
     WHERE (u.search_tsv @@ plainto_tsquery('simple', $1)
            OR u.content_text ILIKE '%' || $1 || '%'
            OR d.title ILIKE '%' || $1 || '%')
       ${focusClause}
     ORDER BY d.eff_status DESC, rank DESC
     LIMIT $2`,
    params
  );

  return res.rows;
}
