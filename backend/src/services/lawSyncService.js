import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import * as cheerio from 'cheerio';
import { v4 as uuidv4 } from 'uuid';
import { extractDocxPages, extractPdfPages, ocrPdfWithGemini } from './documentService.js';
import { ingestLawDocument } from './lawRagService.js';

const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const ALLOWED_HOSTS = new Set([
  'vanban.chinhphu.vn',
  'datafiles.chinhphu.vn',
  'chinhphu.vn',
  'congbao.chinhphu.vn',
  'congbaocdn.chinhphu.vn',
  'vbpl.vn',
]);

function assertAllowedUrl(rawUrl) {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'https:' || !ALLOWED_HOSTS.has(parsed.hostname.toLowerCase())) {
    throw new Error(`URL không thuộc nguồn công khai được phép: ${parsed.hostname}`);
  }
  return parsed.toString();
}

function normalizeDateIso(rawDate) {
  if (!rawDate) return null;
  const m = String(rawDate).trim().match(/(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
  if (!m) return null;
  const [, d, mo, y] = m;
  return `${y}-${mo.padStart(2, '0')}-${d.padStart(2, '0')}`;
}

function normalizeDocType(rawType, title = '') {
  const t = `${rawType || ''} ${title || ''}`.toLowerCase();
  if (t.includes('bộ luật')) return 'Bộ luật';
  if (t.includes('luật')) return 'Luật';
  if (t.includes('nghị định')) return 'Nghị định';
  if (t.includes('thông tư')) return 'Thông tư';
  if (t.includes('nghị quyết')) return 'Nghị quyết';
  if (t.includes('quyết định')) return 'Quyết định';
  if (t.includes('chỉ thị')) return 'Chỉ thị';
  return rawType?.trim() || 'Văn bản';
}

function buildRef(number, fallbackId) {
  const clean = (number || fallbackId || uuidv4())
    .toString()
    .trim()
    .replace(/\s+/g, '_')
    .replace(/[^a-zA-Z0-9/_-]/g, '');
  return `SYNC_${clean}`;
}

async function fetchText(url) {
  const safeUrl = assertAllowedUrl(url);
  const res = await fetch(safeUrl, {
    headers: { 'User-Agent': USER_AGENT, Accept: 'text/html,application/xhtml+xml' },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} khi tải ${safeUrl}`);
  }
  return await res.text();
}

async function downloadAndExtractAttachment(fileUrl) {
  const safeUrl = assertAllowedUrl(fileUrl);
  const res = await fetch(safeUrl, {
    headers: { 'User-Agent': USER_AGENT },
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) {
    throw new Error(`Không tải được tệp đính kèm (${res.status})`);
  }
  const ext = path.extname(new URL(safeUrl).pathname).toLowerCase() || '.pdf';
  if (!['.pdf', '.docx'].includes(ext)) {
    return '';
  }

  const tmpPath = path.join(os.tmpdir(), `law_sync_${uuidv4()}${ext}`);
  try {
    const buf = Buffer.from(await res.arrayBuffer());
    await fs.writeFile(tmpPath, buf);

    if (ext === '.pdf') {
      const pages = await extractPdfPages(tmpPath);
      let text = pages.map((p) => p.text).filter(Boolean).join('\n\n').trim();
      if (text.length < 30) {
        text = (await ocrPdfWithGemini(tmpPath)).trim();
      }
      return text;
    }

    const pages = await extractDocxPages(tmpPath);
    return pages.map((p) => p.text).filter(Boolean).join('\n\n').trim();
  } finally {
    await fs.unlink(tmpPath).catch(() => {});
  }
}

async function parseChinhPhuDetail(detailUrl) {
  const html = await fetchText(detailUrl);
  const $ = cheerio.load(html);

  const meta = {};
  $('table tr').each((_, tr) => {
    const cells = $(tr).find('td, th');
    if (cells.length >= 2) {
      const key = $(cells[0]).text().replace(/\s+/g, ' ').trim().toLowerCase();
      const val = $(cells[1]).text().replace(/\s+/g, ' ').trim();
      if (key && val) meta[key] = val;
    }
  });

  const number = meta['số ký hiệu'] || meta['số hiệu'] || $('title').text().split('của')[0]?.trim() || '';
  const issuedOn = normalizeDateIso(meta['ngày ban hành']);
  const effectiveFrom = normalizeDateIso(meta['ngày có hiệu lực']);
  const agency = meta['cơ quan ban hành'] || 'Chính phủ';
  const rawType = meta['loại văn bản'] || '';
  const summary = meta['trích yếu'] || $('title').text().trim();
  const statusText = (meta['tình trạng hiệu lực'] || meta['trạng thái'] || '').toLowerCase();
  const effStatus = statusText.includes('hết hiệu lực')
    ? 0
    : statusText.includes('chưa có hiệu lực')
      ? 2
      : 1;

  // 1. Try inline fulltext HTML
  let contentText = $('.detail-content, .document-content, #divContent').text().replace(/\s+\n/g, '\n').trim();

  // 2. Fallback to attached PDF / DOCX
  if (contentText.length < 80) {
    const fileHref =
      $('a[href$=".pdf"], a[href$=".docx"], a[href*=".pdf?"], a[href*="datafiles.chinhphu.vn"]')
        .first()
        .attr('href') || '';
    if (fileHref) {
      const fullFileUrl = fileHref.startsWith('http')
        ? fileHref
        : `https://vanban.chinhphu.vn${fileHref.startsWith('/') ? '' : '/'}${fileHref}`;
      contentText = await downloadAndExtractAttachment(fullFileUrl);
    }
  }

  if (!contentText || contentText.length < 20) {
    throw new Error(`Không trích xuất được nội dung từ ${detailUrl}`);
  }

  const docIdMatch = detailUrl.match(/docid=(\d+)/i);
  const title = summary && number && !summary.includes(number) ? `${number} — ${summary}` : summary || number;

  return {
    ref: buildRef(number, docIdMatch ? `CP_${docIdMatch[1]}` : undefined),
    number: number || `CP-${docIdMatch?.[1] || Date.now()}`,
    title: title.slice(0, 480),
    type: normalizeDocType(rawType, title),
    agency,
    eff_status: effStatus,
    issued_on: issuedOn,
    effective_from: effectiveFrom,
    content_text: contentText,
  };
}

async function fetchChinhPhuList({ keyword = '', docType = '', limit = 5 }) {
  const html = await fetchText('https://vanban.chinhphu.vn/he-thong-van-ban');
  const $ = cheerio.load(html);
  const seen = new Set();
  const candidates = [];

  $('a[href*="docid="]').each((_, el) => {
    const href = $(el).attr('href') || '';
    const m = href.match(/docid=(\d+)/i);
    if (!m) return;
    const docId = m[1];
    if (seen.has(docId)) return;

    const rowText = $(el).closest('tr').text().replace(/\s+/g, ' ').trim();
    const linkText = $(el).text().replace(/\s+/g, ' ').trim();
    const hay = `${rowText} ${linkText}`.toLowerCase();

    if (keyword && !hay.includes(keyword.toLowerCase())) return;
    if (docType && docType !== 'all' && !hay.includes(docType.toLowerCase())) return;

    seen.add(docId);
    const fullUrl = href.startsWith('http')
      ? href
      : `https://vanban.chinhphu.vn${href.startsWith('/') ? '' : '/'}${href}`;
    candidates.push({ docId, url: fullUrl, label: linkText || rowText.slice(0, 100) });
  });

  return candidates.slice(0, limit);
}

async function fetchCongBaoList({ keyword = '', docType = '', limit = 5 }) {
  const html = await fetchText('https://congbao.chinhphu.vn/van-ban-dang-cong-bao.htm');
  const $ = cheerio.load(html);
  const seen = new Set();
  const candidates = [];

  $('a[href^="/van-ban/"]').each((_, el) => {
    const href = $(el).attr('href') || '';
    if (!href || seen.has(href)) return;

    const label = $(el).text().replace(/\s+/g, ' ').trim();
    if (!label || label.length < 8) return;

    const hay = label.toLowerCase();
    if (keyword && !hay.includes(keyword.toLowerCase())) return;
    if (docType && docType !== 'all' && !hay.includes(docType.toLowerCase())) return;

    seen.add(href);
    candidates.push({
      url: `https://congbao.chinhphu.vn${href}`,
      label,
    });
  });

  return candidates.slice(0, limit);
}

async function parseCongBaoDetail(detailUrl) {
  const html = await fetchText(detailUrl);
  const $ = cheerio.load(html);

  const meta = {};
  $('.popup__detail--thuoctinh tr, table tr').each((_, tr) => {
    const cells = $(tr).find('td, th');
    if (cells.length >= 2) {
      const key = $(cells[0]).text().replace(/\s+/g, ' ').trim().toLowerCase();
      const val = $(cells[1]).text().replace(/\s+/g, ' ').trim();
      if (key && val) meta[key] = val;
    }
  });

  const pageTitle = $('title').text().replace(/\s+/g, ' ').trim();
  const number = meta['số ký hiệu'] || meta['số hiệu'] || '';
  const issuedOn = normalizeDateIso(meta['ngày ban hành']);
  const effectiveFrom = normalizeDateIso(meta['ngày có hiệu lực']);
  const agency = meta['cơ quan ban hành'] || '';
  const rawType = meta['loại văn bản'] || '';
  const statusText = (meta['tình trạng hiệu lực'] || meta['trạng thái'] || '').toLowerCase();
  const effStatus = statusText.includes('hết hiệu lực')
    ? 0
    : statusText.includes('chưa có hiệu lực')
      ? 2
      : 1;

  // Prefer official PDF attachment if available (cleanest fulltext), fallback to HTML tab
  let contentText = '';
  const pdfHref =
    $('a[href*="congbaocdn.chinhphu.vn"], a[href*=".pdf"]')
      .filter((_, a) => /congbaocdn\.chinhphu\.vn|\.pdf/i.test($(a).attr('href') || ''))
      .first()
      .attr('href') || '';

  if (pdfHref) {
    const fullPdfUrl = pdfHref.startsWith('http')
      ? pdfHref
      : `https://congbao.chinhphu.vn${pdfHref.startsWith('/') ? '' : '/'}${pdfHref}`;
    contentText = await downloadAndExtractAttachment(fullPdfUrl).catch(() => '');
  }

  if (contentText.length < 80) {
    contentText = $('.content.show_tab, .content--main, .box-content').first().text().replace(/\s+\n/g, '\n').trim();
  }

  if (!contentText || contentText.length < 20) {
    throw new Error(`Không trích xuất được nội dung từ ${detailUrl}`);
  }

  const idMatch = detailUrl.match(/-(\d+)\.htm/i);
  return {
    ref: number ? buildRef(number, idMatch ? `CB_${idMatch[1]}` : undefined) : '',
    number,
    title: pageTitle.slice(0, 480),
    type: rawType ? normalizeDocType(rawType, pageTitle) : '',
    agency,
    eff_status: effStatus,
    issued_on: issuedOn,
    effective_from: effectiveFrom,
    content_text: contentText,
  };
}

async function parseVbplDetail(detailUrl) {
  const html = await fetchText(detailUrl);
  if (html.includes('/_fec_sbu/') || html.includes('Portal VBPL - Đang tải nội dung')) {
    throw new Error(
      'Cổng vbpl.vn đang bật cơ chế chống bot (JS challenge) nên máy chủ không thể đọc trực tiếp qua HTTP. Vui lòng dùng nguồn vanban.chinhphu.vn hoặc tải file từ vbpl.vn rồi nạp thủ công.'
    );
  }

  const $ = cheerio.load(html);
  const contentText = $('#toanvancontent, .fulltext, .content').text().replace(/\s+\n/g, '\n').trim();
  if (contentText.length < 20) {
    throw new Error(`Không tìm thấy toàn văn trên trang ${detailUrl}`);
  }

  const title = $('title').text().replace(/\|.*$/, '').trim() || 'Văn bản pháp luật VBPL';
  const itemMatch = detailUrl.match(/ItemID=(\d+)/i);
  const numberMatch = title.match(/\b\d+\/\d{4}\/[A-ZĐÂÊÔƠƯ-]+/i);
  const number = numberMatch?.[0] || `VBPL-${itemMatch?.[1] || Date.now()}`;

  return {
    ref: buildRef(number, itemMatch ? `VBPL_${itemMatch[1]}` : undefined),
    number,
    title: title.slice(0, 480),
    type: normalizeDocType('', title),
    agency: 'Cơ sở dữ liệu VBPL',
    eff_status: 1,
    effective_from: null,
    content_text: contentText,
  };
}

export async function syncLawsFromPortal({
  source = 'chinhphu',
  mode = 'latest',
  url = '',
  keyword = '',
  docType = 'all',
  limit = 5,
  onProgress,
}) {
  const safeLimit = Math.min(20, Math.max(1, Number(limit) || 5));
  const synced = [];
  const errors = [];

  if (mode === 'url') {
    const targetUrl = (url || '').trim();
    if (!targetUrl) throw new Error('Vui lòng nhập đường dẫn văn bản hợp lệ.');
    onProgress?.({ stage: 'fetching', percent: 15, message: `Đang tải trang văn bản từ ${source}...` });

    const payload =
      source === 'vbpl' || targetUrl.includes('vbpl.vn')
        ? await parseVbplDetail(targetUrl)
        : source === 'congbao' || targetUrl.includes('congbao.chinhphu.vn')
          ? await parseCongBaoDetail(targetUrl)
          : await parseChinhPhuDetail(targetUrl);

    onProgress?.({ stage: 'indexing', percent: 55, message: `Đang đánh chỉ mục ${payload.number}...` });
    const doc = await ingestLawDocument({
      ...payload,
      onProgress: (info) => onProgress?.(info),
    });
    synced.push(doc);
    return { synced, errors };
  }

  if (source === 'vbpl') {
    onProgress?.({ stage: 'fetching', percent: 15, message: 'Đang kiểm tra kết nối tới vbpl.vn...' });
    const html = await fetchText('https://vbpl.vn/TW/Pages/vbpq-timkiem.aspx');
    if (html.includes('/_fec_sbu/') || html.includes('Portal VBPL - Đang tải nội dung')) {
      throw new Error(
        'Cổng vbpl.vn hiện đang bật lớp bảo vệ JS chống bot nên không hỗ trợ quét tự động danh sách. Vui lòng chọn nguồn vanban.chinhphu.vn hoặc tải file từ vbpl.vn để nạp.'
      );
    }
    throw new Error('Không tìm thấy danh sách văn bản từ vbpl.vn.');
  }

  const portalLabel = source === 'congbao' ? 'congbao.chinhphu.vn' : 'vanban.chinhphu.vn';
  onProgress?.({
    stage: 'fetching',
    percent: 10,
    message: keyword
      ? `Đang tìm văn bản "${keyword}" trên ${portalLabel}...`
      : `Đang lấy danh sách văn bản mới nhất từ ${portalLabel}...`,
  });

  const list =
    source === 'congbao'
      ? await fetchCongBaoList({ keyword, docType, limit: safeLimit })
      : await fetchChinhPhuList({ keyword, docType, limit: safeLimit });
  if (list.length === 0) {
    throw new Error(`Không tìm thấy văn bản phù hợp trên trang danh sách ${portalLabel}.`);
  }

  for (let i = 0; i < list.length; i++) {
    const item = list[i];
    const basePct = 15 + Math.round((i / list.length) * 80);
    onProgress?.({
      stage: 'fetching',
      percent: basePct,
      message: `Đang tải & trích xuất (${i + 1}/${list.length}): ${item.label.slice(0, 70)}...`,
      current: i + 1,
      total: list.length,
    });

    try {
      const payload =
        source === 'congbao'
          ? await parseCongBaoDetail(item.url)
          : await parseChinhPhuDetail(item.url);
      const doc = await ingestLawDocument(payload);
      synced.push(doc);
    } catch (err) {
      errors.push({ url: item.url, error: err?.message || 'Lỗi không xác định' });
    }

    if (i < list.length - 1) {
      await new Promise((r) => setTimeout(r, 400));
    }
  }

  return { synced, errors };
}
