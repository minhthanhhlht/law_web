import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Alert, Badge, Card, CardContent, CardHeader, CardTitle, SkeletonCard } from '@mtdd/ui';
import { getSharedReviewApi } from '../api/reviewApi';
import { ExpiredLawBanner } from '../components/ExpiredLawBanner';
import { FindingCard } from '../components/FindingCard';
import { PdfHighlightViewer, type ActiveHighlight } from '../components/PdfHighlightViewer';
import type { FindingItem, ReviewSession } from '../types/review';

export function SharedReviewPage() {
  const { shareId } = useParams<{ shareId: string }>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [session, setSession] = useState<ReviewSession | null>(null);
  const [findings, setFindings] = useState<FindingItem[]>([]);
  const [activeHighlight, setActiveHighlight] = useState<ActiveHighlight | null>(null);

  useEffect(() => {
    if (!shareId) return;
    getSharedReviewApi(shareId)
      .then((res) => {
        setSession(res.session);
        setFindings(res.findings || []);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Không tìm thấy bản chia sẻ'))
      .finally(() => setLoading(false));
  }, [shareId]);

  if (loading) {
    return (
      <div className="p-6 max-w-4xl mx-auto">
        <SkeletonCard />
      </div>
    );
  }

  if (error || !session) {
    return (
      <div className="p-6 max-w-xl mx-auto">
        <Alert tone="danger" title="Không thể mở liên kết chia sẻ">
          {error || 'Liên kết không tồn tại hoặc đã bị thu hồi.'}
        </Alert>
      </div>
    );
  }

  return (
    <div className="min-h-screen p-4 md:p-6 space-y-4 max-w-7xl mx-auto">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div>
          <h1 className="text-xl font-bold">{session.title}</h1>
          <p className="text-xs opacity-70">Bản chia sẻ chỉ đọc · {session.original_filename}</p>
        </div>
        <Badge tone="info">Chế độ chỉ đọc</Badge>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4 h-[calc(100vh-140px)] min-h-[550px]">
        <div className="lg:col-span-2 overflow-y-auto space-y-3 pr-1">
          <ExpiredLawBanner laws={session.het_hieu_luc || []} />
          {session.summary && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Tóm tắt tổng quan</CardTitle>
              </CardHeader>
              <CardContent className="text-sm whitespace-pre-wrap">{session.summary}</CardContent>
            </Card>
          )}
          {findings.map((f) => (
            <FindingCard
              key={f.item_index}
              finding={f}
              readOnly
              onSelectSnippet={(snippet) => {
                setActiveHighlight({
                  page: snippet.page,
                  text: snippet.text,
                  riskLevel: snippet.riskLevel,
                  autoScroll: snippet.autoScroll,
                });
              }}
              onLocate={(item) => {
                const loc = item.location?.[0];
                if (loc) {
                  setActiveHighlight({
                    page: loc.page || 1,
                    text: loc.text || '',
                    riskLevel: item.muc_do,
                    autoScroll: true,
                  });
                }
              }}
            />
          ))}
        </div>

        <div className="lg:col-span-3 h-full min-h-[450px]">
          <PdfHighlightViewer
            pdfUrl={null}
            pages={session.pages || []}
            activeHighlight={activeHighlight}
          />
        </div>
      </div>
    </div>
  );
}
