import { useEffect, useState } from 'react';
import { Badge, Dialog, SkeletonCard } from '@mtdd/ui';
import { getLawDetailApi, type LawDocumentDetail } from '../api/lawApi';

interface LawDetailDialogProps {
  lawId: string | null;
  onClose: () => void;
}

export function LawDetailDialog({ lawId, onClose }: LawDetailDialogProps) {
  const [loading, setLoading] = useState(false);
  const [detail, setDetail] = useState<LawDocumentDetail | null>(null);

  useEffect(() => {
    if (!lawId) {
      setDetail(null);
      return;
    }
    setLoading(true);
    getLawDetailApi(lawId)
      .then((res) => setDetail(res.item))
      .catch(() => setDetail(null))
      .finally(() => setLoading(false));
  }, [lawId]);

  return (
    <Dialog
      open={Boolean(lawId)}
      onClose={onClose}
      title={detail ? `${detail.number} — ${detail.title}` : 'Chi tiết văn bản pháp luật'}
      description={detail ? `${detail.agency} · ${detail.type}` : undefined}
      size="lg"
    >
      {loading ? (
        <SkeletonCard />
      ) : !detail ? (
        <div className="text-sm opacity-70">Không tải được nội dung văn bản.</div>
      ) : (
        <div className="space-y-3 max-h-[65vh] overflow-y-auto pr-1">
          <div className="flex items-center gap-2">
            <Badge tone={detail.eff_status === 1 ? 'success' : 'danger'}>
              {detail.eff_status === 1 ? 'Còn hiệu lực' : 'Hết hiệu lực'}
            </Badge>
            {detail.effective_from && (
              <span className="text-xs opacity-70">
                Hiệu lực từ: {detail.effective_from.slice(0, 10)}
              </span>
            )}
          </div>

          {detail.units?.length > 0 ? (
            detail.units.map((u) => (
              <div key={u.id} className="rounded-lg border p-3 space-y-1">
                <div className="font-semibold text-sm">{u.heading}</div>
                <div className="text-sm whitespace-pre-wrap leading-relaxed opacity-90">
                  {u.content_text}
                </div>
              </div>
            ))
          ) : (
            <div className="text-sm whitespace-pre-wrap">{detail.html_content}</div>
          )}
        </div>
      )}
    </Dialog>
  );
}
