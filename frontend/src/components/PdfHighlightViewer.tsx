import { useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import { Badge, Button } from '@mtdd/ui';
import { getAuthToken } from '../api/client';
import type { ContractPageText, RiskLevel } from '../types/review';
import { matchTextSnippet } from '../utils/vn-text-match';

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

export interface ActiveHighlight {
  page: number;
  text: string;
  riskLevel: RiskLevel;
  autoScroll?: boolean;
}

interface HighlightBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface PdfHighlightViewerProps {
  pdfUrl: string | null;
  pages?: ContractPageText[];
  activeHighlight: ActiveHighlight | null;
}

export function PdfHighlightViewer({
  pdfUrl,
  pages = [],
  activeHighlight,
}: PdfHighlightViewerProps) {
  const [scale, setScale] = useState(1.0);
  const [numPages, setNumPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const pageRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const docPaperRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    setPdfDoc(null);
    setPdfError(null);
    setNumPages(0);

    if (!pdfUrl) return;

    const token = getAuthToken();
    fetch(pdfUrl, {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    })
      .then((res) => {
        if (!res.ok) throw new Error('Không tải được file PDF');
        return res.arrayBuffer();
      })
      .then((buf) => pdfjsLib.getDocument({ data: new Uint8Array(buf) }).promise)
      .then((doc) => {
        if (cancelled) return;
        setPdfDoc(doc);
        setNumPages(doc.numPages);
        setCurrentPage(1);
      })
      .catch((err) => {
        if (!cancelled) setPdfError(err instanceof Error ? err.message : 'Lỗi PDF');
      });

    return () => {
      cancelled = true;
    };
  }, [pdfUrl]);

  useEffect(() => {
    if (!activeHighlight) return;
    const targetPage = Math.max(1, activeHighlight.page || 1);
    setCurrentPage(targetPage);

    if (pdfDoc) {
      if (activeHighlight.autoScroll !== false) {
        pageRefs.current[targetPage]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return;
    }

    // Highlight matching paragraph inside rich HTML Word paper
    const container = docPaperRef.current;
    if (container) {
      const prevMarks = container.querySelectorAll('[data-ai-highlight="true"]');
      prevMarks.forEach((el) => {
        el.removeAttribute('data-ai-highlight');
        (el as HTMLElement).style.backgroundColor = '';
        (el as HTMLElement).style.borderRadius = '';
        (el as HTMLElement).style.padding = '';
      });

      if (activeHighlight.text) {
        const blocks = container.querySelectorAll('p, td, li, h1, h2, h3');
        let firstMatch: HTMLElement | null = null;
        blocks.forEach((block) => {
          const text = block.textContent || '';
          if (matchTextSnippet(text, activeHighlight.text)) {
            const htmlEl = block as HTMLElement;
            htmlEl.setAttribute('data-ai-highlight', 'true');
            htmlEl.style.backgroundColor =
              activeHighlight.riskLevel === 'Nguy hiểm'
                ? 'rgba(239, 68, 68, 0.22)'
                : activeHighlight.riskLevel === 'Cảnh báo'
                ? 'rgba(245, 158, 11, 0.25)'
                : 'rgba(16, 185, 129, 0.22)';
            htmlEl.style.borderRadius = '4px';
            htmlEl.style.padding = '2px 4px';
            if (!firstMatch) firstMatch = htmlEl;
          }
        });
        if (firstMatch) {
          if (activeHighlight.autoScroll !== false) {
            (firstMatch as HTMLElement).scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
          return;
        }
      }
    }

    if (activeHighlight.autoScroll !== false) {
      pageRefs.current[targetPage]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [activeHighlight, pdfDoc]);

  const highlightColor =
    activeHighlight?.riskLevel === 'Nguy hiểm'
      ? 'rgba(239, 68, 68, 0.35)'
      : activeHighlight?.riskLevel === 'Cảnh báo'
      ? 'rgba(245, 158, 11, 0.35)'
      : 'rgba(16, 185, 129, 0.30)';

  const richHtmlPage = pages.find((p) => Boolean(p.html));

  return (
    <div className="flex flex-col h-full rounded-xl border overflow-hidden">
      <div className="flex items-center justify-between gap-2 px-3 py-2 border-b text-xs shrink-0">
        <div className="flex items-center gap-2">
          <span className="font-semibold">Tài liệu hợp đồng</span>
          {numPages > 0 ? (
            <Badge tone="slate">
              Trang {currentPage} / {numPages}
            </Badge>
          ) : (
            <Badge tone="slate">
              {richHtmlPage ? 'Bản xem chuẩn Word' : `${pages.length || 1} phần`}
            </Badge>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            size="sm"
            variant="ghost"
            disabled={scale <= 0.5}
            onClick={() => setScale((s) => Math.max(0.5, Number((s - 0.1).toFixed(2))))}
          >
            -
          </Button>
          <button
            type="button"
            onClick={() => setScale(1.0)}
            title="Đặt lại 100%"
            className="w-12 text-center font-medium hover:underline cursor-pointer"
          >
            {Math.round(scale * 100)}%
          </button>
          <Button
            size="sm"
            variant="ghost"
            disabled={scale >= 2.0}
            onClick={() => setScale((s) => Math.min(2.0, Number((s + 0.1).toFixed(2))))}
          >
            +
          </Button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 bg-zinc-100 dark:bg-zinc-950/60">
        {pdfDoc ? (
          Array.from({ length: numPages }, (_, idx) => idx + 1).map((pageNum) => (
            <div
              key={pageNum}
              ref={(el) => {
                pageRefs.current[pageNum] = el;
              }}
              className="flex justify-center"
            >
              <PdfPageCanvas
                pdfDoc={pdfDoc}
                pageNum={pageNum}
                scale={scale}
                highlightText={
                  activeHighlight && activeHighlight.page === pageNum
                    ? activeHighlight.text
                    : null
                }
                highlightColor={highlightColor}
              />
            </div>
          ))
        ) : richHtmlPage?.html ? (
          <div className="flex justify-center">
            <div
              ref={docPaperRef}
              className="docx-paper w-full max-w-[794px] bg-white border border-zinc-200 shadow-md rounded-sm px-8 sm:px-14 py-10"
              style={{ fontSize: `${Math.round(scale * 14)}px` }}
              dangerouslySetInnerHTML={{ __html: richHtmlPage.html }}
            />
          </div>
        ) : (
          <div className="space-y-4 max-w-[794px] mx-auto">
            {pdfError && (
              <div className="text-xs text-amber-600 dark:text-amber-400">
                Đang hiển thị chế độ văn bản ({pdfError}).
              </div>
            )}
            {pages.map((p) => {
              const isMatchPage = activeHighlight?.page === p.page;
              return (
                <div
                  key={p.page}
                  ref={(el) => {
                    pageRefs.current[p.page] = el;
                  }}
                  className="docx-paper rounded-sm border border-zinc-200 bg-white px-8 sm:px-12 py-8 shadow-sm space-y-2"
                  style={{ fontSize: `${Math.round(scale * 14)}px` }}
                >
                  <div className="text-xs font-sans font-semibold text-zinc-400">Trang {p.page}</div>
                  <div className="whitespace-pre-wrap leading-relaxed">
                    {renderHighlightedText(
                      p.text,
                      isMatchPage ? activeHighlight?.text || '' : '',
                      highlightColor
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

function PdfPageCanvas({
  pdfDoc,
  pageNum,
  scale,
  highlightText,
  highlightColor,
}: {
  pdfDoc: pdfjsLib.PDFDocumentProxy;
  pageNum: number;
  scale: number;
  highlightText: string | null;
  highlightColor: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [boxes, setBoxes] = useState<HighlightBox[]>([]);
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });

  useEffect(() => {
    let cancelled = false;

    pdfDoc.getPage(pageNum).then(async (page) => {
      if (cancelled) return;
      const viewport = page.getViewport({ scale });
      setDimensions({ width: viewport.width, height: viewport.height });

      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      canvas.width = viewport.width;
      canvas.height = viewport.height;

      await page.render({ canvas, canvasContext: ctx, viewport }).promise;

      if (highlightText && !cancelled) {
        const textContent = await page.getTextContent();
        const nextBoxes: HighlightBox[] = [];
        for (const item of textContent.items) {
          if (!('str' in item) || !item.str) continue;
          if (matchTextSnippet(item.str, highlightText)) {
            const tx = pdfjsLib.Util.transform(viewport.transform, item.transform);
            const itemHeight = Math.hypot(tx[2], tx[3]) || 12 * scale;
            const itemWidth = item.width * scale;
            nextBoxes.push({
              left: tx[4],
              top: tx[5] - itemHeight,
              width: Math.max(itemWidth, 16),
              height: itemHeight * 1.25,
            });
          }
        }
        if (!cancelled) setBoxes(nextBoxes);
      } else if (!cancelled) {
        setBoxes([]);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [pdfDoc, pageNum, scale, highlightText]);

  return (
    <div
      className="relative shadow-md bg-white"
      style={{ width: dimensions.width || 'auto', height: dimensions.height || 'auto' }}
    >
      <canvas ref={canvasRef} className="block" />
      {boxes.map((b, i) => (
        <div
          key={i}
          className="absolute pointer-events-none rounded-sm"
          style={{
            left: b.left,
            top: b.top,
            width: b.width,
            height: b.height,
            backgroundColor: highlightColor,
          }}
        />
      ))}
    </div>
  );
}

function renderHighlightedText(text: string, snippet: string, bgColor: string) {
  if (!snippet || !matchTextSnippet(text, snippet)) {
    return text;
  }
  const sentences = text.split(/(?<=[.;\n])/);
  return sentences.map((part, i) =>
    matchTextSnippet(part, snippet) ? (
      <mark key={i} style={{ backgroundColor: bgColor }} className="rounded px-0.5">
        {part}
      </mark>
    ) : (
      <span key={i}>{part}</span>
    )
  );
}
