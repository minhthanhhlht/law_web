import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import mammoth from 'mammoth';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import { v4 as uuidv4 } from 'uuid';
import { env } from '../config/env.js';
import { query } from '../config/db.js';
import { getProviderConfig } from './aiProviderService.js';

const execFileAsync = promisify(execFile);

const pdfsDir = path.join(env.storageDir, 'pdfs');

export async function convertDocToPdf(inputPath) {
  await fs.mkdir(pdfsDir, { recursive: true });
  const profileDir = path.join(os.tmpdir(), `lo_${uuidv4()}`);
  await fs.mkdir(profileDir, { recursive: true });

  const baseName = path.basename(inputPath, path.extname(inputPath));
  const expectedPdfPath = path.join(pdfsDir, `${baseName}.pdf`);

  try {
    const userInstallUrl = pathToFileURL(profileDir).href;
    await execFileAsync(
      env.libreOfficePath,
      [
        '--headless',
        `-env:UserInstallation=${userInstallUrl}`,
        '--convert-to',
        'pdf',
        '--outdir',
        pdfsDir,
        inputPath,
      ],
      { timeout: 60000 }
    );

    await fs.access(expectedPdfPath);
    return expectedPdfPath;
  } catch (err) {
    console.warn('[DocumentService] LibreOffice PDF conversion unavailable:', err.message);
    return null;
  } finally {
    await fs.rm(profileDir, { recursive: true, force: true }).catch(() => {});
  }
}

export async function extractPdfPages(pdfPath) {
  const data = new Uint8Array(await fs.readFile(pdfPath));
  const loadingTask = pdfjsLib.getDocument({ data, useSystemFonts: true });
  const pdfDoc = await loadingTask.promise;

  const pages = [];
  for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum += 1) {
    const page = await pdfDoc.getPage(pageNum);
    const content = await page.getTextContent();
    const text = content.items
      .map((item) => ('str' in item ? item.str : ''))
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
    pages.push({ page: pageNum, text });
  }

  return pages;
}

export async function extractDocxPages(docxPath) {
  const transformAlignment = mammoth.transforms.paragraph((paragraph) => {
    if (paragraph.alignment === 'center' && !paragraph.styleName) {
      return { ...paragraph, styleName: 'DocxCenter' };
    }
    if (paragraph.alignment === 'right' && !paragraph.styleName) {
      return { ...paragraph, styleName: 'DocxRight' };
    }
    return paragraph;
  });

  const [rawRes, htmlRes] = await Promise.all([
    mammoth.extractRawText({ path: docxPath }),
    mammoth.convertToHtml(
      { path: docxPath },
      {
        transformDocument: transformAlignment,
        styleMap: [
          "p[style-name='DocxCenter'] => p.docx-center:fresh",
          "p[style-name='DocxRight'] => p.docx-right:fresh",
        ],
      }
    ),
  ]);

  const fullText = (rawRes.value || '').trim();
  const fullHtml = (htmlRes.value || '').trim();

  if (!fullText && !fullHtml) {
    return [{ page: 1, text: '', html: '' }];
  }

  // Approximate page chunks (~3000 chars) for text matching while keeping rich HTML on page 1
  const chunkSize = 3000;
  const pages = [];
  for (let i = 0; i < fullText.length; i += chunkSize) {
    pages.push({
      page: pages.length + 1,
      text: fullText.slice(i, i + chunkSize).trim(),
      ...(pages.length === 0 && fullHtml ? { html: fullHtml } : {}),
    });
  }

  if (pages.length === 0) {
    pages.push({ page: 1, text: fullText, html: fullHtml });
  }
  return pages;
}

export async function ocrPdfWithGemini(pdfPath) {
  try {
    const stat = await fs.stat(pdfPath);
    if (stat.size > 20 * 1024 * 1024) {
      return '';
    }
    const config = await getProviderConfig('gemini').catch(() => null);
    if (!config || !config.apiKey) {
      return '';
    }
    const base64Data = (await fs.readFile(pdfPath)).toString('base64');
    const model = config.model_basic || 'gemini-2.5-flash';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(config.apiKey)}`;

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [
              { inlineData: { mimeType: 'application/pdf', data: base64Data } },
              {
                text: 'Hãy trích xuất toàn bộ nội dung văn bản trong tài liệu PDF này thành text tiếng Việt sạch, giữ nguyên các đề mục Chương, Điều, Khoản. Chỉ trả về văn bản, không thêm lời bình.',
              },
            ],
          },
        ],
      }),
    });

    if (!res.ok) return '';
    const data = await res.json();
    return data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('')?.trim() || '';
  } catch (err) {
    console.warn('[DocumentService] Gemini OCR fallback failed:', err.message);
    return '';
  }
}

export async function processUploadedContract(file) {
  const ext = path.extname(file.originalname).toLowerCase();
  let pdfPath = null;
  let pages = [];

  if (ext === '.pdf') {
    pdfPath = file.path;
    pages = await extractPdfPages(pdfPath);
  } else {
    pdfPath = await convertDocToPdf(file.path);
    if (pdfPath) {
      pages = await extractPdfPages(pdfPath);
    } else if (ext === '.docx') {
      pages = await extractDocxPages(file.path);
    } else {
      pages = [{ page: 1, text: '' }];
    }
  }

  let extractedText = pages.map((p) => p.text).filter(Boolean).join('\n\n');
  if (pdfPath && extractedText.length < 50) {
    const ocrText = await ocrPdfWithGemini(pdfPath);
    if (ocrText.length >= 50) {
      extractedText = ocrText;
      pages = [{ page: 1, text: ocrText }];
    }
  }
  const expiredLaws = await detectExpiredLaws(extractedText);

  return {
    pdfPath,
    pages,
    extractedText,
    expiredLaws,
  };
}

export async function detectExpiredLaws(text) {
  if (!text) return [];
  const regex = /\b\d{1,4}\/\d{4}\/[A-ZĐƯƠĂÂÊÔ0-9-]+\b/g;
  const matches = Array.from(new Set(text.match(regex) || []));
  if (matches.length === 0) return [];

  const result = await query(
    `SELECT id, ref, number, title, eff_status, effective_from
     FROM law_documents
     WHERE number = ANY($1::text[]) AND eff_status = 0`,
    [matches]
  );

  return result.rows.map((row) => ({
    id: row.id,
    ref: row.ref,
    number: row.number,
    title: row.title,
    eff_status: row.eff_status,
    effective_from: row.effective_from,
  }));
}
