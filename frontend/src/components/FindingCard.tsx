import { useState } from 'react';
import { ChevronDown, ChevronRight, Scale } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Field,
  Textarea,
  useToast,
} from '@mtdd/ui';
import { streamFindingDebateApi, type DebateRound } from '../api/debateApi';
import { MarkdownContent } from './MarkdownContent';
import type { FindingItem, ProposedEdit, RiskLevel } from '../types/review';

interface FindingCardProps {
  finding: FindingItem;
  conversationId?: string;
  readOnly?: boolean;
  isActive?: boolean;
  onLocate?: (finding: FindingItem) => void;
  onSelectSnippet?: (snippet: {
    itemIndex: number;
    text: string;
    page: number;
    riskLevel: RiskLevel;
    autoScroll: boolean;
  }) => void;
  onSaveProposal?: (itemIndex: number, edits: ProposedEdit[]) => Promise<void>;
}

export function FindingCard({
  finding,
  conversationId,
  readOnly = false,
  isActive = false,
  onLocate,
  onSelectSnippet,
  onSaveProposal,
}: FindingCardProps) {
  const toast = useToast();
  const [expanded, setExpanded] = useState(false);
  const [editingIdx, setEditingIdx] = useState<number | null>(null);
  const [draftEdit, setDraftEdit] = useState<ProposedEdit>({
    van_ban_goc: '',
    van_ban_moi: '',
    ly_do: '',
  });
  const [saving, setSaving] = useState(false);
  const [debating, setDebating] = useState(false);
  const [debateRounds, setDebateRounds] = useState<DebateRound[]>([]);

  const tone =
    finding.muc_do === 'Nguy hiểm'
      ? 'danger'
      : finding.muc_do === 'Cảnh báo'
      ? 'warning'
      : 'success';

  async function handleSave(idx: number) {
    if (!onSaveProposal) return;
    setSaving(true);
    try {
      const next = finding.de_xuat_sua.map((item, i) => (i === idx ? draftEdit : item));
      await onSaveProposal(finding.item_index, next);
      setEditingIdx(null);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(idx: number) {
    if (!onSaveProposal) return;
    setSaving(true);
    try {
      const next = finding.de_xuat_sua.filter((_, i) => i !== idx);
      await onSaveProposal(finding.item_index, next);
    } finally {
      setSaving(false);
    }
  }

  async function handleRunDebate() {
    if (!conversationId || debating) return;
    setDebating(true);
    setDebateRounds([]);
    try {
      await streamFindingDebateApi(conversationId, finding.item_index, {
        onStage: ({ role, title, provider }) => {
          setDebateRounds((prev) => [
            ...prev,
            { role, title, provider, content: '' },
          ]);
        },
        onDelta: ({ role, delta }) => {
          setDebateRounds((prev) =>
            prev.map((r) => (r.role === role ? { ...r, content: r.content + delta } : r))
          );
        },
        onDone: (finalRounds) => {
          if (finalRounds.length > 0) setDebateRounds(finalRounds);
        },
        onError: (msg) => toast.error('Lỗi phản biện AI', msg),
      });
    } catch (err) {
      toast.error('Không thể chạy phản biện AI', err instanceof Error ? err.message : 'Thất bại');
    } finally {
      setDebating(false);
    }
  }

  const defaultPage = finding.location?.[0]?.page || 1;
  const defaultText = finding.location?.[0]?.text || finding.de_xuat_sua?.[0]?.van_ban_goc || '';

  return (
    <Card
      className={`rounded-2xl border-zinc-200/80 dark:border-zinc-800 transition cursor-pointer ${
        isActive ? 'ring-2 ring-blue-500 border-blue-400' : 'hover:border-blue-400/70'
      }`}
      onClick={() => {
        setExpanded((prev) => !prev);
        onLocate?.(finding);
      }}
      onMouseEnter={() => {
        if (defaultText && onSelectSnippet) {
          onSelectSnippet({
            itemIndex: finding.item_index,
            text: defaultText,
            page: defaultPage,
            riskLevel: finding.muc_do,
            autoScroll: false,
          });
        }
      }}
    >
      <CardHeader
        className={
          !expanded
            ? '!p-3.5 md:!p-4'
            : '!px-4 !pt-3.5 !pb-2 md:!px-4 md:!pt-3.5 md:!pb-2'
        }
      >
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <span className="text-zinc-500 shrink-0">
              {expanded ? (
                <ChevronDown className="h-4 w-4" />
              ) : (
                <ChevronRight className="h-4 w-4" />
              )}
            </span>
            <div className="min-w-0">
              <CardTitle className="text-sm font-semibold leading-snug">
                {finding.tieu_de}
              </CardTitle>
              {finding.bo_phan && (
                <div className="text-xs opacity-60 truncate mt-0.5">{finding.bo_phan}</div>
              )}
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <Badge tone={tone}>{finding.muc_do}</Badge>
            {(finding.location?.length > 0 || defaultText) && onLocate && (
              <Button
                size="sm"
                variant="soft"
                className="rounded-full text-xs h-7 px-2.5"
                onClick={(e) => {
                  e.stopPropagation();
                  setExpanded(true);
                  onLocate(finding);
                }}
              >
                Tr.{defaultPage}
              </Button>
            )}
          </div>
        </div>
      </CardHeader>

      {expanded && (
        <CardContent
          className="space-y-3 text-sm pt-0"
          onClick={(e) => e.stopPropagation()}
        >
        <p className="whitespace-pre-wrap leading-relaxed">{finding.noi_dung_phan_tich}</p>

        {finding.de_xuat_sua?.length > 0 && (
          <div className="space-y-2 pt-1">
            <div className="text-xs font-semibold uppercase tracking-wide opacity-70">
              Đề xuất chỉnh sửa
            </div>
            {finding.de_xuat_sua.map((edit, idx) =>
              editingIdx === idx ? (
                <div key={idx} className="rounded-xl border border-zinc-200 dark:border-zinc-700 p-3 space-y-2 bg-zinc-50/70 dark:bg-white/5">
                  <Field label="Văn bản gốc">
                    <Textarea
                      rows={2}
                      value={draftEdit.van_ban_goc}
                      onChange={(e) =>
                        setDraftEdit((d) => ({ ...d, van_ban_goc: e.target.value }))
                      }
                    />
                  </Field>
                  <Field label="Đề xuất mới">
                    <Textarea
                      rows={2}
                      value={draftEdit.van_ban_moi}
                      onChange={(e) =>
                        setDraftEdit((d) => ({ ...d, van_ban_moi: e.target.value }))
                      }
                    />
                  </Field>
                  <Field label="Lý do">
                    <Textarea
                      rows={2}
                      value={draftEdit.ly_do}
                      onChange={(e) => setDraftEdit((d) => ({ ...d, ly_do: e.target.value }))}
                    />
                  </Field>
                  <div className="flex justify-end gap-2">
                    <Button size="sm" variant="ghost" onClick={() => setEditingIdx(null)}>
                      Hủy
                    </Button>
                    <Button size="sm" loading={saving} onClick={() => handleSave(idx)}>
                      Lưu đề xuất
                    </Button>
                  </div>
                </div>
              ) : (
                <div
                  key={idx}
                  onMouseEnter={(e) => {
                    e.stopPropagation();
                    const snippetText = edit.van_ban_goc || defaultText;
                    if (snippetText && onSelectSnippet) {
                      onSelectSnippet({
                        itemIndex: finding.item_index,
                        text: snippetText,
                        page: defaultPage,
                        riskLevel: finding.muc_do,
                        autoScroll: false,
                      });
                    }
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    const snippetText = edit.van_ban_goc || defaultText;
                    if (snippetText && onSelectSnippet) {
                      onSelectSnippet({
                        itemIndex: finding.item_index,
                        text: snippetText,
                        page: defaultPage,
                        riskLevel: finding.muc_do,
                        autoScroll: true,
                      });
                    }
                  }}
                  title="Bấm hoặc trỏ chuột để xem vị trí trong tài liệu"
                  className="rounded-xl border border-zinc-200/80 dark:border-zinc-800 p-2.5 space-y-1.5 text-xs hover:border-blue-400 hover:bg-blue-500/5 transition cursor-pointer"
                >
                  {edit.van_ban_goc && (
                    <div className="text-red-600 dark:text-red-400 line-through">
                      {edit.van_ban_goc}
                    </div>
                  )}
                  {edit.van_ban_moi && (
                    <div className="text-emerald-700 dark:text-emerald-400 font-medium">
                      {edit.van_ban_moi}
                    </div>
                  )}
                  {edit.ly_do && <div className="opacity-75 italic">Lý do: {edit.ly_do}</div>}

                  {!readOnly && onSaveProposal && (
                    <div className="flex justify-end gap-2 pt-1">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDraftEdit({ ...edit });
                          setEditingIdx(idx);
                        }}
                      >
                        Sửa
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={saving}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDelete(idx);
                        }}
                      >
                        Xóa
                      </Button>
                    </div>
                  )}
                </div>
              )
            )}
          </div>
        )}

        {!readOnly && conversationId && (
          <div className="pt-2 border-t border-zinc-200/80 dark:border-zinc-800 space-y-2.5" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-zinc-500">
                Kiểm chứng đa chiều (2 phe đối lập + Trọng tài)
              </span>
              <Button
                size="sm"
                variant="soft"
                className="h-7 px-2.5 text-xs rounded-full gap-1.5"
                loading={debating}
                onClick={handleRunDebate}
              >
                <Scale className="h-3.5 w-3.5" />
                <span>{debateRounds.length > 0 ? 'Phản biện lại' : 'Phản biện đa AI'}</span>
              </Button>
            </div>

            {debateRounds.length > 0 && (
              <div className="space-y-2">
                {debateRounds.map((round) => (
                  <div
                    key={round.role}
                    className={`rounded-xl border p-2.5 text-xs space-y-1 ${
                      round.role === 'judge'
                        ? 'border-blue-300/80 bg-blue-50/60 dark:border-blue-800 dark:bg-blue-950/30'
                        : round.role === 'opponent'
                        ? 'border-amber-300/70 bg-amber-50/50 dark:border-amber-800 dark:bg-amber-950/20'
                        : 'border-zinc-200/80 bg-zinc-50/70 dark:border-zinc-800 dark:bg-zinc-900/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold">{round.title}</span>
                      <Badge tone={round.role === 'judge' ? 'primary' : round.role === 'opponent' ? 'warning' : 'slate'}>
                        {round.provider.toUpperCase()}
                        {round.model ? ` · ${round.model}` : ''}
                      </Badge>
                    </div>
                    <div className="leading-relaxed">
                      {round.content ? (
                        <MarkdownContent content={round.content} />
                      ) : (
                        <span className="opacity-60 italic">Đang lập luận...</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
        </CardContent>
      )}
    </Card>
  );
}
