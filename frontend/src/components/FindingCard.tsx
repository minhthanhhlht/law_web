import { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Field,
  Textarea,
} from '@mtdd/ui';
import type { FindingItem, ProposedEdit, RiskLevel } from '../types/review';

interface FindingCardProps {
  finding: FindingItem;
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
  readOnly = false,
  isActive = false,
  onLocate,
  onSelectSnippet,
  onSaveProposal,
}: FindingCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [editingIdx, setEditingIdx] = useState<number | null>(null);
  const [draftEdit, setDraftEdit] = useState<ProposedEdit>({
    van_ban_goc: '',
    van_ban_moi: '',
    ly_do: '',
  });
  const [saving, setSaving] = useState(false);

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

  const defaultPage = finding.location?.[0]?.page || 1;
  const defaultText = finding.location?.[0]?.text || finding.de_xuat_sua?.[0]?.van_ban_goc || '';

  return (
    <Card
      className={`rounded-2xl transition cursor-pointer ${
        isActive ? 'ring-2 ring-blue-500' : 'hover:border-blue-400/70'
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
      <CardHeader className={!expanded ? 'pb-3' : undefined}>
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <Badge tone={tone}>{finding.muc_do}</Badge>
              {finding.bo_phan && (
                <span className="text-xs font-medium opacity-70">{finding.bo_phan}</span>
              )}
              {!expanded && finding.de_xuat_sua?.length > 0 && (
                <span className="text-[11px] opacity-55">
                  · {finding.de_xuat_sua.length} đề xuất sửa
                </span>
              )}
            </div>
            <CardTitle className="text-base leading-snug">{finding.tieu_de}</CardTitle>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {(finding.location?.length > 0 || defaultText) && onLocate && (
              <Button
                size="sm"
                variant="soft"
                className="rounded-full"
                onClick={(e) => {
                  e.stopPropagation();
                  setExpanded(true);
                  onLocate(finding);
                }}
              >
                Xem vị trí (Tr.{defaultPage})
              </Button>
            )}
            <Button
              size="icon"
              variant="ghost"
              aria-label={expanded ? 'Thu gọn' : 'Mở rộng'}
              onClick={(e) => {
                e.stopPropagation();
                setExpanded((prev) => !prev);
              }}
            >
              {expanded ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </Button>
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
                <div key={idx} className="rounded-lg border p-3 space-y-2 bg-black/5 dark:bg-white/5">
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
                  className="rounded-lg border p-2.5 space-y-1.5 text-xs hover:border-blue-400 hover:bg-blue-500/5 transition cursor-pointer"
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
        </CardContent>
      )}
    </Card>
  );
}
