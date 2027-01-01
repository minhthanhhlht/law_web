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

function toIsoDate(day, month, year) {
  const d = Number(day);
  const m = Number(month);
  const y = Number(year);
  if (!Number.isInteger(d) || !Number.isInteger(m) || !Number.isInteger(y)) return null;
  if (y < 1945 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return null;
  return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export function extractIssuedOnFromText(text) {
  if (!text) return null;
  const head = text.slice(0, 4000);
  const tail = text.slice(-3000);
  const sample = `${head}\n${tail}`;

  const patterns = [
    /(?:Hà\s*Nội|TP\.?\s*Hồ\s*Chí\s*Minh|Thành\s*phố\s*Hồ\s*Chí\s*Minh|Đà\s*Nẵng|Cần\s*Thơ|Hải\s*Phòng|[^\n,]{2,35}),\s*ngày\s+(\d{1,2})\s+tháng\s+(\d{1,2})\s+năm\s+(\d{4})/i,
    /(?:thông\s*qua|ban\s*hành)\s+ngày\s+(\d{1,2})\s+tháng\s+(\d{1,2})\s+năm\s+(\d{4})/i,
    /\bngày\s+(\d{1,2})[/-](\d{1,2})[/-](\d{4})\b/i,
  ];

  for (const re of patterns) {
    const m = sample.match(re);
    if (m) {
      const iso = toIsoDate(m[1], m[2], m[3]);
      if (iso) return iso;
    }
  }
  return null;
}

export function extractEffectiveFromText(text) {
  if (!text) return null;
  const tail = text.slice(-4500);
  const m1 = tail.match(
    /có\s+hiệu\s+lực\s+(?:thi\s+hành\s+)?(?:kể\s+)?từ\s+ngày\s+(\d{1,2})\s+tháng\s+(\d{1,2})\s+năm\s+(\d{4})/i
  );
  if (m1) return toIsoDate(m1[1], m1[2], m1[3]);

  const m2 = tail.match(
    /có\s+hiệu\s+lực\s+(?:thi\s+hành\s+)?(?:kể\s+)?từ\s+ngày\s+(\d{1,2})[/-](\d{1,2})[/-](\d{4})/i
  );
  if (m2) return toIsoDate(m2[1], m2[2], m2[3]);
  return null;
}

function extractNumberFromText(text) {
  const head = (text || '').slice(0, 3000);
  const m1 = head.match(/Số\s*:\s*([0-9]+(?:[./-][0-9A-ZĐÂÊÔƠƯa-zđâêôơư]+)+)/i);
  if (m1) return m1[1].trim();
  const m2 = head.match(/\b(\d+\/\d{4}\/[A-ZĐÂÊÔƠƯ][A-ZĐÂÊÔƠƯ0-9-]+)\b/);
  if (m2) return m2[1].trim();
  return '';
}

function extractTypeFromText(text, number = '') {
  const head = (text || '').slice(0, 2500);
  const numUpper = (number || '').toUpperCase();
  if (/^\s*BỘ\s+LUẬT\b/im.test(head)) return 'Bộ luật';
  if (/^\s*LUẬT\b/im.test(head) || numUpper.includes('/QH')) return 'Luật';
  if (/^\s*NGHỊ\s+ĐỊNH\b/im.test(head) || numUpper.includes('/NĐ-')) return 'Nghị định';
  if (/^\s*THÔNG\s+TƯ\b/im.test(head) || numUpper.includes('/TT-')) return 'Thông tư';
  if (/^\s*NGHỊ\s+QUYẾT\b/im.test(head) || numUpper.includes('/NQ-')) return 'Nghị quyết';
  if (/^\s*QUYẾT\s+ĐỊNH\b/im.test(head) || numUpper.includes('/QĐ-')) return 'Quyết định';
  if (/^\s*CHỈ\s+THỊ\b/im.test(head) || numUpper.includes('/CT-')) return 'Chỉ thị';
  return 'Luật';
}

function extractAgencyFromText(text, type = '') {
  const head = (text || '').slice(0, 1800);
  const agencyPatterns = [
    /ỦY\s+BAN\s+THƯỜNG\s+VỤ\s+QUỐC\s+HỘI/i,
    /THỦ\s+TƯỚNG\s+CHÍNH\s+PHỦ/i,
    /CHÍNH\s+PHỦ/i,
    /QUỐC\s+HỘI/i,
    /NGÂN\s+HÀNG\s+NHÀ\s+NƯỚC\s+VIỆT\s+NAM/i,
    /TÒA\s+ÁN\s+NHÂN\s+DÂN\s+TỐI\s+CAO/i,
    /VIỆN\s+KIỂM\s+SÁT\s+NHÂN\s+DÂN\s+TỐI\s+CAO/i,
    /(BỘ[ \t]+[A-ZĐÂÊÔƠƯÀÁẢÃẠẮẰẲẴẶẤẦẨẪẬÈÉẺẼẸẾỀỂỄỆÌÍỈĨỊÒÓỎÕỌỐỒỔỖỘỚỜỞỠỢÙÚỦŨỤỨỪỬỮỰỲÝỶỸỴ \t]{3,45})/,
  ];
  for (const re of agencyPatterns) {
    const m = head.match(re);
    if (m) {
      return m[0].replace(/\s+/g, ' ').trim();
    }
  }
  if (type === 'Luật' || type === 'Bộ luật') return 'Quốc hội';
  if (type === 'Nghị định') return 'Chính phủ';
  return 'Cơ quan nhà nước';
}

function extractTitleFromText(text, type = '', number = '', fallbackFileName = '') {
  const lines = (text || '')
    .slice(0, 3500)
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const typeIdx = lines.findIndex((l) =>
    /^(BỘ\s+LUẬT|LUẬT|NGHỊ\s+ĐỊNH|THÔNG\s+TƯ|NGHỊ\s+QUYẾT|QUYẾT\s+ĐỊNH|CHỈ\s+THỊ)(?:\s|$|:)/i.test(l)
  );
  if (typeIdx !== -1) {
    const collected = [];
    for (let i = typeIdx; i < Math.min(lines.length, typeIdx + 5); i++) {
      const line = lines[i];
      if (/^(Căn\s+cứ|Chương\s+|Điều\s+1\b|Số\s*:)/i.test(line)) break;
      collected.push(line);
      if (collected.join(' ').length > 220) break;
    }
    const candidate = collected.join(' ').replace(/\s+/g, ' ').trim();
    if (candidate.length >= 6) {
      return number && !candidate.includes(number) ? `${candidate} (${number})` : candidate;
    }
  }

  const baseName = (fallbackFileName || '').replace(/\.[^.]+$/, '').trim();
  if (baseName.length >= 3) return baseName;
  if (number) return `${type || 'Văn bản'} số ${number}`;
  return 'Văn bản pháp luật';
}

function extractReplacesNumberFromText(text) {
  const sample = `${(text || '').slice(0, 3000)}\n${(text || '').slice(-3500)}`;
  const m = sample.match(
    /(?:thay\s+thế|bãi\s+bỏ)\s+(?:toàn\s+bộ\s+)?(?:Luật|Bộ\s+luật|Nghị\s+định|Thông\s+tư|Quyết\s+định|Nghị\s+quyết)?\s*(?:số\s*)?(\d+\/\d{4}\/[A-ZĐÂÊÔƠƯ][A-ZĐÂÊÔƠƯ0-9-]+)/i
  );
  return m ? m[1].trim() : null;
}

export function extractLawMetadataFromText(text, fallbackFileName = '') {
  const number = extractNumberFromText(text);
  const type = extractTypeFromText(text, number);
  const agency = extractAgencyFromText(text, type);
  const title = extractTitleFromText(text, type, number, fallbackFileName);
  const issued_on = extractIssuedOnFromText(text);
  const effective_from = extractEffectiveFromText(text);
  const replaces_number = extractReplacesNumberFromText(text);
  const rawSlug = (number || title || fallbackFileName || `law-${Date.now()}`)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  const ref = rawSlug || `law-${Date.now()}`;

  return { ref, number, type, agency, title, issued_on, effective_from, replaces_number };
}

export async function ingestLawDocument({
  ref = '',
  number = '',
  title = '',
  type = '',
  agency = '',
  eff_status = 1,
  issued_on = null,
  effective_from = null,
  replaces_number = null,
  original_filename = '',
  content_text,
  onProgress,
}) {
  const extracted = extractLawMetadataFromText(content_text, original_filename);
  const resolvedRef = (ref || '').trim() || extracted.ref;
  const resolvedNumber = (number || '').trim() || extracted.number || resolvedRef.toUpperCase();
  const resolvedType = (type || '').trim() || extracted.type;
  const resolvedAgency = (agency || '').trim() || extracted.agency;
  const resolvedTitle = (title || '').trim() || extracted.title;
  const resolvedIssuedOn = (issued_on || '').trim() || extracted.issued_on;
  const resolvedEffectiveFrom = (effective_from || '').trim() || extracted.effective_from;
  const resolvedReplaces = (replaces_number || '').trim() || extracted.replaces_number;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    onProgress?.({ stage: 'indexing', percent: 60, message: 'Đang lưu thông tin văn bản vào cơ sở dữ liệu...' });

    const docRes = await client.query(
      `INSERT INTO law_documents (ref, number, title, type, agency, eff_status, issued_on, effective_from, html_content)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       ON CONFLICT (ref) DO UPDATE
       SET number = EXCLUDED.number,
           title = EXCLUDED.title,
           type = EXCLUDED.type,
           agency = EXCLUDED.agency,
           eff_status = EXCLUDED.eff_status,
           issued_on = COALESCE(EXCLUDED.issued_on, law_documents.issued_on),
           effective_from = COALESCE(EXCLUDED.effective_from, law_documents.effective_from),
           html_content = EXCLUDED.html_content,
           updated_at = NOW()
       RETURNING *`,
      [
        resolvedRef,
        resolvedNumber,
        resolvedTitle,
        resolvedType,
        resolvedAgency,
        eff_status,
        resolvedIssuedOn || null,
        resolvedEffectiveFrom || null,
        content_text,
      ]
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

    if (resolvedReplaces) {
      const targetRes = await client.query(
        'SELECT id FROM law_documents WHERE number = $1 LIMIT 1',
        [resolvedReplaces]
      );
      if (targetRes.rowCount > 0) {
        const targetId = targetRes.rows[0].id;
        await client.query(
          `INSERT INTO law_relations (source_doc_id, target_doc_id, kind, whole, effective_from)
           VALUES ($1, $2, 'replaces', TRUE, $3)`,
          [doc.id, targetId, resolvedEffectiveFrom || null]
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
