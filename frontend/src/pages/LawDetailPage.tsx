import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Columns2, ExternalLink, PanelRightClose, PanelRightOpen } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  Dialog,
  EmptyState,
  SkeletonCard,
  Tabs,
} from '@mtdd/ui';
import {
  getLawConsolidatedApi,
  getLawFormsApi,
  getLawHtmlApi,
  getLawRelationsApi,
  type LawFormItem,
  type LawRelationItem,
  type LawUnitItem,
} from '../api/lawApi';
import type { LawDocumentItem } from '../api/adminApi';

function formatDateShort(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}/${d.getFullYear()}`;
}

export function LawDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [tab, setTab] = useState('fulltext');
  const [showRelations, setShowRelations] = useState(true);
  const [loading, setLoading] = useState(true);
  const [doc, setDoc] = useState<(LawDocumentItem & { signer?: string; issued_on?: string | null }) | null>(null);
  const [units, setUnits] = useState<LawUnitItem[]>([]);
  const [htmlContent, setHtmlContent] = useState('');
  const [consolidated, setConsolidated] = useState('');
  const [outgoing, setOutgoing] = useState<LawRelationItem[]>([]);
  const [incoming, setIncoming] = useState<LawRelationItem[]>([]);
  const [forms, setForms] = useState<LawFormItem[]>([]);

  const [compareTarget, setCompareTarget] = useState<{
    id: string;
    number: string;
    title: string;
    units: LawUnitItem[];
    html: string;
  } | null>(null);
  const [loadingCompare, setLoadingCompare] = useState(false);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    Promise.all([
      getLawRelationsApi(id),
      getLawHtmlApi(id),
      getLawConsolidatedApi(id),
      getLawFormsApi(id),
    ])
      .then(([relRes, htmlRes, consRes, formsRes]) => {
        setDoc(relRes.document);
        setOutgoing(relRes.outgoing || []);
        setIncoming(relRes.incoming || []);
        setUnits(htmlRes.units || []);
        setHtmlContent(htmlRes.html_content || '');
        setConsolidated(consRes.consolidated_html || '');
        setForms(formsRes.items || []);
      })
      .catch(() => setDoc(null))
      .finally(() => setLoading(false));
  }, [id]);

  async function handleCompare(targetId: string, number: string, title: string) {
    setLoadingCompare(true);
    setCompareTarget({ id: targetId, number, title, units: [], html: '' });
    try {
      const res = await getLawHtmlApi(targetId);
      setCompareTarget({
        id: targetId,
        number,
        title,
        units: res.units || [],
        html: res.html_content || '',
      });
    } finally {
      setLoadingCompare(false);
    }
  }

  if (loading) {
    return <SkeletonCard />;
  }

  if (!doc) {
    return (
      <Card>
        <CardContent className="py-10">
          <EmptyState
            title="Không tìm thấy văn bản"
            action={<Button onClick={() => navigate('/tra-cuu-van-ban')}>Quay lại tra cứu</Button>}
          />
        </CardContent>
      </Card>
    );
  }

  const totalRelations = outgoing.length + incoming.length;
  const statusLabel =
    doc.eff_status === 1
      ? 'Còn hiệu lực'
      : doc.eff_status === 0
      ? 'Hết hiệu lực'
      : 'Chưa có hiệu lực';
  const statusBoxClass =
    doc.eff_status === 1
      ? 'border-emerald-400/70 bg-emerald-50/70 text-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200'
      : doc.eff_status === 0
      ? 'border-rose-400/70 bg-rose-50/70 text-rose-900 dark:bg-rose-950/30 dark:text-rose-200'
      : 'border-amber-400/70 bg-amber-50/70 text-amber-900 dark:bg-amber-950/30 dark:text-amber-200';

  const kindLabel = (k: string) =>
    k === 'replaces' ? 'Thay thế' : k === 'amends' ? 'Sửa đổi' : 'Hướng dẫn';

  function renderRelationCard(
    key: string,
    targetId: string,
    number: string,
    title: string,
    effStatus: number,
    kind: string,
    effectiveFrom: string | null
  ) {
    return (
      <div key={key} className="rounded-xl border p-3.5 space-y-2.5 bg-white dark:bg-zinc-900/50">
        <div className="flex items-start justify-between gap-2">
          <div className="text-xs font-semibold leading-snug">
            {title} ({number})
          </div>
          <Badge tone="primary">{kindLabel(kind)}</Badge>
        </div>

        <div className="flex items-center justify-between gap-2 text-[11px] opacity-75">
          <span>Hiệu lực: {formatDateShort(effectiveFrom)}</span>
          <Badge tone={effStatus === 1 ? 'success' : effStatus === 0 ? 'danger' : 'warning'} dot>
            {effStatus === 1 ? 'Còn hiệu lực' : effStatus === 0 ? 'Hết hiệu lực' : 'Chưa hiệu lực'}
          </Badge>
        </div>

        <div className="flex items-center gap-2 pt-0.5">
          <Button
            size="sm"
            variant="secondary"
            className="gap-1.5 flex-1"
            onClick={() => handleCompare(targetId, number, title)}
          >
            <Columns2 className="h-3.5 w-3.5" />
            <span>So sánh</span>
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="gap-1.5 flex-1"
            onClick={() => navigate(`/tra-cuu-van-ban/${targetId}`)}
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>Mở văn bản</span>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Top header */}
      <div className="flex items-center justify-between gap-3 border-b pb-3 flex-wrap">
        <div className="flex items-center gap-2.5 min-w-0">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate('/tra-cuu-van-ban')}
            title="Quay lại danh sách"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-bold text-sm">{doc.number}</span>
              <span className="text-sm truncate">{doc.title}</span>
              <span className="text-xs opacity-60">
                {formatDateShort(doc.issued_on || doc.effective_from || doc.created_at)}
              </span>
            </div>
            <div className="text-xs opacity-65">
              Đang xem · {doc.type} {doc.number}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Tabs
            variant="pill"
            value={tab}
            onChange={setTab}
            items={[
              { value: 'fulltext', label: 'Toàn văn' },
              { value: 'consolidated', label: 'Hợp nhất' },
              { value: 'forms', label: `Biểu mẫu (${forms.length})` },
            ]}
          />
          <Button
            variant="secondary"
            size="sm"
            className="gap-1.5"
            onClick={() => setShowRelations((s) => !s)}
          >
            {showRelations ? <PanelRightClose className="h-4 w-4" /> : <PanelRightOpen className="h-4 w-4" />}
            <span>Liên quan ({totalRelations})</span>
          </Button>
        </div>
      </div>

      {/* Main split content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Document Paper */}
        <div className={showRelations ? 'lg:col-span-8' : 'lg:col-span-12'}>
          {tab === 'forms' ? (
            <Card>
              <CardContent className="pt-5 space-y-2">
                {forms.length === 0 ? (
                  <EmptyState title="Chưa có biểu mẫu đính kèm" />
                ) : (
                  forms.map((f) => (
                    <div key={f.id} className="rounded-lg border p-3 flex items-center justify-between">
                      <div>
                        <div className="font-medium text-sm">{f.title}</div>
                        <div className="text-xs opacity-60">Mã: {f.code || f.form_key}</div>
                      </div>
                      <Badge tone="slate">{f.code || 'Biểu mẫu'}</Badge>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          ) : (
            <div className="rounded-xl border bg-white dark:bg-zinc-900 p-6 sm:p-10 shadow-sm max-w-4xl mx-auto space-y-6">
              {/* Status Box top-right */}
              <div className="flex justify-end">
                <div className={`rounded-lg border px-3.5 py-2 text-xs space-y-0.5 ${statusBoxClass}`}>
                  <div className="flex justify-between gap-4">
                    <span className="opacity-75">Ban hành:</span>
                    <span className="font-semibold">
                      {formatDateShort(doc.issued_on || doc.created_at)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="opacity-75">Hiệu lực:</span>
                    <span className="font-semibold">{formatDateShort(doc.effective_from)}</span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="opacity-75">Tình trạng:</span>
                    <span className="font-semibold">{statusLabel}</span>
                  </div>
                </div>
              </div>

              {/* Official Vietnamese Legal Header */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-center text-sm">
                <div className="space-y-1">
                  <div className="font-bold uppercase">{doc.agency || 'CƠ QUAN BAN HÀNH'}</div>
                  <div className="text-xs opacity-60">-------</div>
                  <div className="text-xs pt-1">Số: {doc.number}</div>
                </div>
                <div className="space-y-1">
                  <div className="font-bold uppercase">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</div>
                  <div className="text-xs font-semibold">Độc lập - Tự do - Hạnh phúc</div>
                  <div className="text-xs opacity-60">---------------</div>
                </div>
              </div>

              {/* Title */}
              <div className="text-center space-y-1 pt-2">
                <div className="font-bold uppercase text-base">{doc.type || 'VĂN BẢN'}</div>
                <div className="font-bold uppercase text-base leading-snug">{doc.title}</div>
              </div>

              {/* Body */}
              {tab === 'consolidated' ? (
                <div className="text-sm whitespace-pre-wrap leading-7">
                  {consolidated || htmlContent || 'Chưa có dữ liệu hợp nhất.'}
                </div>
              ) : units.length > 0 ? (
                <div className="space-y-4 pt-2">
                  {units.map((u) => (
                    <div key={u.id} className="space-y-1">
                      <div className="font-bold text-sm">{u.heading}</div>
                      <div className="text-sm whitespace-pre-wrap leading-7 opacity-90">
                        {u.content_text.replace(u.heading, '').trim() || u.content_text}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-sm whitespace-pre-wrap leading-7">{htmlContent}</div>
              )}
            </div>
          )}
        </div>

        {/* Right Relations Panel */}
        {showRelations && (
          <div className="lg:col-span-4 space-y-4">
            <div className="text-sm font-semibold">Liên quan · {totalRelations}</div>

            {totalRelations === 0 ? (
              <Card>
                <CardContent className="py-8">
                  <EmptyState
                    title="Chưa có văn bản liên quan"
                    description="Chưa ghi nhận quan hệ thay thế, sửa đổi hoặc hướng dẫn."
                  />
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-4">
                {outgoing.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-xs font-medium opacity-70">
                      Văn bản này tác động · {outgoing.length}
                    </div>
                    {outgoing.map((r) =>
                      r.target_id
                        ? renderRelationCard(
                            r.id,
                            r.target_id,
                            r.target_number || '',
                            r.target_title || '',
                            r.target_eff_status ?? 1,
                            r.kind,
                            r.effective_from
                          )
                        : null
                    )}
                  </div>
                )}

                {incoming.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-xs font-medium opacity-70">
                      Văn bản tác động tới văn bản này · {incoming.length}
                    </div>
                    {incoming.map((r) =>
                      r.source_id
                        ? renderRelationCard(
                            r.id,
                            r.source_id,
                            r.source_number || '',
                            r.source_title || '',
                            r.source_eff_status ?? 1,
                            r.kind,
                            r.effective_from
                          )
                        : null
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Side-by-side Compare Dialog */}
      <Dialog
        open={Boolean(compareTarget)}
        onClose={() => setCompareTarget(null)}
        title={`So sánh: ${doc.number} ↔ ${compareTarget?.number || ''}`}
        description="Đối chiếu nội dung giữa hai văn bản"
        size="xl"
      >
        {loadingCompare ? (
          <SkeletonCard />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-h-[65vh] overflow-y-auto">
            <div className="rounded-lg border p-3 space-y-2">
              <div className="font-semibold text-sm">
                {doc.number} — {doc.title}
              </div>
              <div className="text-xs whitespace-pre-wrap leading-relaxed opacity-90">
                {units.map((u) => u.content_text).join('\n\n') || htmlContent}
              </div>
            </div>
            <div className="rounded-lg border p-3 space-y-2">
              <div className="font-semibold text-sm">
                {compareTarget?.number} — {compareTarget?.title}
              </div>
              <div className="text-xs whitespace-pre-wrap leading-relaxed opacity-90">
                {compareTarget?.units.map((u) => u.content_text).join('\n\n') || compareTarget?.html}
              </div>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}
