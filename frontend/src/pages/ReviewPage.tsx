import { useCallback, useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  Clock,
  Download,
  Loader2,
  MoreVertical,
  Pencil,
  Pin,
  Plus,
  Send,
  Share2,
  Square,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  Badge,
  Button,
  ChatMessage,
  ChatTypingIndicator,
  ConfirmDialog,
  CopyButton,
  Dialog,
  Drawer,
  Dropdown,
  EmptyState,
  Input,
  SearchInput,
  useToast,
} from '@mtdd/ui';
import {
  deleteReviewSessionApi,
  downloadReviewDocxApi,
  getReviewHistoryApi,
  getReviewSessionApi,
  patchFindingApi,
  processDocumentApi,
  renameReviewApi,
  shareReviewApi,
  stopChatStreamApi,
  streamReviewChat,
  streamReviewGenerate,
  toggleReviewPinApi,
} from '../api/reviewApi';
import { ExpiredLawBanner } from '../components/ExpiredLawBanner';
import { FindingCard } from '../components/FindingCard';
import { MarkdownContent } from '../components/MarkdownContent';
import { PdfHighlightViewer, type ActiveHighlight } from '../components/PdfHighlightViewer';
import { PreAnalysisModal } from '../components/PreAnalysisModal';
import { RagLogPanel } from '../components/RagLogPanel';
import type {
  FindingItem,
  HistoryItem,
  ProposedEdit,
  RagStep,
  ReviewMessage,
  ReviewSession,
} from '../types/review';

export function ReviewPage() {
  const toast = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [preModalOpen, setPreModalOpen] = useState(false);

  const [session, setSession] = useState<ReviewSession | null>(null);
  const [findings, setFindings] = useState<FindingItem[]>([]);
  const [messages, setMessages] = useState<ReviewMessage[]>([]);
  const [ragSteps, setRagSteps] = useState<RagStep[]>([]);
  const [reasoningText, setReasoningText] = useState('');
  const [reviewModelInfo, setReviewModelInfo] = useState<{
    provider: string;
    model: string;
  } | null>(null);

  const [reviewing, setReviewing] = useState(false);
  const [chatting, setChatting] = useState(false);
  const [exporting, setExporting] = useState(false);

  const [chatInput, setChatInput] = useState('');
  const [chatQuality, setChatQuality] = useState<'basic' | 'advanced'>('basic');

  const [showSafe, setShowSafe] = useState(false);
  const [activeFindingIdx, setActiveFindingIdx] = useState<number | null>(null);
  const [activeHighlight, setActiveHighlight] = useState<ActiveHighlight | null>(null);

  const [historyOpen, setHistoryOpen] = useState(false);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [historyQuery, setHistoryQuery] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<HistoryItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [renameTarget, setRenameTarget] = useState<HistoryItem | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [renaming, setRenaming] = useState(false);

  const [shareOpen, setShareOpen] = useState(false);
  const [shareUrl, setShareUrl] = useState('');

  const streamAbortRef = useRef<AbortController | null>(null);
  const streamIdRef = useRef<string>('');
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  async function refreshHistory() {
    try {
      const res = await getReviewHistoryApi();
      setHistory(res.items);
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    refreshHistory();
  }, []);

  useEffect(() => {
    if (messages.length > 0 || chatting) {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [messages, chatting]);

  async function processSelectedFile(file: File) {
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (!['doc', 'docx', 'pdf'].includes(ext)) {
      toast.error('Định dạng không hỗ trợ', 'Chỉ hỗ trợ file .doc, .docx, .pdf');
      return;
    }
    if (file.size > 100 * 1024 * 1024) {
      toast.error('File quá lớn', 'Dung lượng tối đa là 100 MB');
      return;
    }

    setUploading(true);
    try {
      const res = await processDocumentApi(file, 'basic');
      setSession({
        id: res.id,
        title: res.title,
        display_contract_url: res.display_contract_url,
        summary: '',
        quality: 'basic',
        het_hieu_luc: res.het_hieu_luc || [],
        pages: res.pages || [],
        extracted_text: res.contract,
      });
      setFindings([]);
      setMessages([]);
      setRagSteps([]);
      setActiveHighlight(null);
      setActiveFindingIdx(null);
      setPreModalOpen(true);
      refreshHistory();
    } catch (err) {
      toast.error('Lỗi tải tệp', err instanceof Error ? err.message : 'Không thể xử lý tệp');
    } finally {
      setUploading(false);
    }
  }

  function handleFileInputChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) processSelectedFile(file);
    e.target.value = '';
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) processSelectedFile(file);
  }

  async function handleStartReview(options: {
    prompt: string;
    quality: 'basic' | 'advanced';
    focusLaws: string[];
  }) {
    if (!session) return;
    setPreModalOpen(false);
    setChatQuality(options.quality);
    setReviewing(true);
    setFindings([]);
    setRagSteps([]);
    setReasoningText('Đang khởi tạo phiên rà soát...');
    setSession((prev) => (prev ? { ...prev, summary: '', quality: options.quality } : prev));

    const controller = new AbortController();
    streamAbortRef.current = controller;

    try {
      await streamReviewGenerate(
        {
          conversation_id: session.id,
          prompt: options.prompt,
          quality: options.quality,
          focus_laws: options.focusLaws,
        },
        {
          onStarted: ({ stream_id }) => {
            streamIdRef.current = stream_id;
          },
          onReasoning: (text) => setReasoningText(text),
          onRagLog: (steps) => setRagSteps(steps),
          onSummary: (summary) =>
            setSession((prev) => (prev ? { ...prev, summary } : prev)),
          onFinding: (item) => setFindings((prev) => [...prev, item]),
          onFinal: ({ summary, provider, model }) => {
            setSession((prev) => (prev ? { ...prev, summary } : prev));
            if (provider && model) {
              setReviewModelInfo({ provider, model });
            }
            setReasoningText('');
            toast.success('Hoàn tất rà soát', 'AI đã phân tích xong toàn bộ hợp đồng.');
          },
          onError: (msg) => toast.error('Lỗi phân tích AI', msg),
        },
        controller.signal
      );
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        toast.error('Lỗi kết nối AI', err instanceof Error ? err.message : 'Thất bại');
      }
    } finally {
      setReviewing(false);
      setReasoningText('');
      streamAbortRef.current = null;
    }
  }

  async function handleStopStream() {
    streamAbortRef.current?.abort();
    if (streamIdRef.current) {
      await stopChatStreamApi(streamIdRef.current).catch(() => {});
    }
    setReviewing(false);
    setChatting(false);
  }

  async function handleSendChat() {
    const prompt = chatInput.trim();
    if (!session || !prompt || chatting) return;
    setChatInput('');
    setChatting(true);
    setMessages((prev) => [...prev, { role: 'user', content: prompt }, { role: 'assistant', content: '' }]);

    const controller = new AbortController();
    streamAbortRef.current = controller;

    try {
      await streamReviewChat(
        {
          conversation_id: session.id,
          prompt,
          quality: chatQuality,
        },
        {
          onRagLog: (_steps, streamId) => {
            if (streamId) streamIdRef.current = streamId;
          },
          onDelta: (delta) => {
            setMessages((prev) => {
              const copy = [...prev];
              const last = copy[copy.length - 1];
              if (last && last.role === 'assistant') {
                copy[copy.length - 1] = { ...last, content: last.content + delta };
              }
              return copy;
            });
          },
          onFinal: ({ provider, model }) => {
            if (provider && model) {
              setMessages((prev) => {
                const copy = [...prev];
                const last = copy[copy.length - 1];
                if (last && last.role === 'assistant') {
                  copy[copy.length - 1] = { ...last, provider, model };
                }
                return copy;
              });
            }
          },
          onError: (msg) => {
            setMessages((prev) => {
              const copy = [...prev];
              const last = copy[copy.length - 1];
              if (last && last.role === 'assistant' && !last.content) {
                copy[copy.length - 1] = { ...last, content: `⚠️ Lỗi AI: ${msg}` };
              }
              return copy;
            });
            toast.error('Lỗi chat AI', msg);
          },
        },
        controller.signal
      );
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        toast.error('Lỗi chat', err instanceof Error ? err.message : 'Thất bại');
      }
    } finally {
      setChatting(false);
      streamAbortRef.current = null;
    }
  }

  async function handleLoadSession(id: string) {
    setHistoryOpen(false);
    try {
      const data = await getReviewSessionApi(id);
      setSession(data.session);
      setFindings(data.findings || []);
      setMessages(data.messages || []);
      setChatQuality(data.session.quality || 'basic');
      setActiveHighlight(null);
      setActiveFindingIdx(null);
      setRagSteps([]);
    } catch (err) {
      toast.error('Không tải được phiên', err instanceof Error ? err.message : 'Thất bại');
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteReviewSessionApi(deleteTarget.id);
      setHistory((prev) => prev.filter((x) => x.id !== deleteTarget.id));
      if (session?.id === deleteTarget.id) {
        setSession(null);
        setFindings([]);
        setMessages([]);
        setActiveHighlight(null);
        setActiveFindingIdx(null);
      }
      toast.success('Đã xóa phiên rà soát', deleteTarget.title);
      setDeleteTarget(null);
    } catch (err) {
      toast.error('Lỗi xóa phiên', err instanceof Error ? err.message : 'Thất bại');
    } finally {
      setDeleting(false);
    }
  }

  const handleSaveProposal = useCallback(
    async (itemIndex: number, edits: ProposedEdit[]) => {
      if (!session) return;
      const res = await patchFindingApi(session.id, itemIndex, edits);
      setFindings((prev) =>
        prev.map((f) => (f.item_index === itemIndex ? { ...f, de_xuat_sua: res.item.de_xuat_sua } : f))
      );
      toast.success('Đã cập nhật đề xuất', 'Nội dung chỉnh sửa đã được lưu.');
    },
    [session, toast]
  );

  async function handleExportDocx() {
    if (!session) return;
    setExporting(true);
    try {
      await downloadReviewDocxApi(session.id, session.title);
      toast.success('Đã xuất file Word', 'File .docx kèm redline đang được tải xuống.');
    } catch (err) {
      toast.error('Lỗi xuất Word', err instanceof Error ? err.message : 'Thất bại');
    } finally {
      setExporting(false);
    }
  }

  async function handleShare() {
    if (!session) return;
    try {
      const res = await shareReviewApi(session.id);
      setShareUrl(`${window.location.origin}${res.share_url}`);
      setShareOpen(true);
    } catch (err) {
      toast.error('Không thể chia sẻ', err instanceof Error ? err.message : 'Thất bại');
    }
  }

  const handleLocateFinding = useCallback((finding: FindingItem) => {
    setActiveFindingIdx(finding.item_index);
    const loc = finding.location?.[0];
    const fallbackText = finding.de_xuat_sua?.[0]?.van_ban_goc || '';
    if (loc || fallbackText) {
      setActiveHighlight({
        page: loc?.page || 1,
        text: loc?.text || fallbackText,
        riskLevel: finding.muc_do,
        autoScroll: true,
      });
    }
  }, []);

  const handleSelectSnippet = useCallback(
    (snippet: {
      itemIndex: number;
      text: string;
      page: number;
      riskLevel: FindingItem['muc_do'];
      autoScroll: boolean;
    }) => {
      if (snippet.autoScroll) {
        setActiveFindingIdx(snippet.itemIndex);
      }
      setActiveHighlight({
        page: snippet.page,
        text: snippet.text,
        riskLevel: snippet.riskLevel,
        autoScroll: snippet.autoScroll,
      });
    },
    []
  );

  const warningCount = findings.filter((f) => f.muc_do === 'Cảnh báo').length;
  const dangerCount = findings.filter((f) => f.muc_do === 'Nguy hiểm').length;
  const visibleFindings = showSafe
    ? findings
    : findings.filter((f) => f.muc_do !== 'An toàn');

  const filteredHistory = history.filter((item) => {
    const q = historyQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      item.title.toLowerCase().includes(q) ||
      item.original_filename.toLowerCase().includes(q)
    );
  });

  return (
    <div className="h-[calc(100vh-112px)] min-h-[560px] flex flex-col">
      <input
        ref={fileInputRef}
        type="file"
        accept=".doc,.docx,.pdf"
        className="hidden"
        onChange={handleFileInputChange}
      />

      {!session ? (
        /* Initial Empty Upload State matching emlaw.vn/phan-tich-hop-dong */
        <div className="relative flex-1 flex flex-col items-center justify-center p-4">
          <div className="absolute top-0 right-0">
            <Button
              variant="secondary"
              size="sm"
              className="rounded-full gap-1.5 px-4 bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 border-0"
              onClick={() => setHistoryOpen(true)}
            >
              <Clock className="h-4 w-4" />
              <span>Lịch sử</span>
            </Button>
          </div>

          <div
            role="button"
            tabIndex={0}
            onClick={() => !uploading && fileInputRef.current?.click()}
            onKeyDown={(e) => {
              if ((e.key === 'Enter' || e.key === ' ') && !uploading) {
                fileInputRef.current?.click();
              }
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            className={`w-full max-w-[848px] h-[384px] rounded-2xl border-2 border-dashed p-8 shadow-sm flex flex-col items-center justify-center text-center transition cursor-pointer ${
              dragging
                ? 'border-blue-500 bg-blue-50/60 dark:bg-blue-950/20'
                : 'border-zinc-300 hover:border-blue-400 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-50/80 dark:hover:bg-zinc-900/80'
            }`}
          >
            {uploading ? (
              <div className="space-y-3 flex flex-col items-center">
                <Loader2 className="h-10 w-10 animate-spin text-blue-600" />
                <div className="text-base font-semibold">Đang xử lý tài liệu hợp đồng...</div>
                <div className="text-sm opacity-60">Vui lòng chờ trong giây lát</div>
              </div>
            ) : (
              <div className="space-y-3 flex flex-col items-center">
                <div className="h-12 w-12 rounded-xl bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center">
                  <Upload className="h-6 w-6 text-zinc-800 dark:text-zinc-200" />
                </div>
                <div className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                  Kéo thả hoặc nhấn để chọn hợp đồng, văn bản
                </div>
                <div className="text-sm text-zinc-500">
                  Chỉ hỗ trợ file .doc, .docx, .pdf (tối đa 100 MB)
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* 50 / 50 Split-Screen Review State matching emlaw.vn */
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 flex-1 min-h-0">
          {/* Cột trái (50%) */}
          <div className="flex flex-col h-full min-h-0 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden">
            {/* Topbar cột trái */}
            <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-b border-zinc-200/80 dark:border-zinc-800 shrink-0">
              <div className="flex items-center gap-1">
                <Button
                  size="icon"
                  variant="ghost"
                  className="rounded-full"
                  title="Chia sẻ"
                  onClick={handleShare}
                >
                  <Share2 className="h-4 w-4" />
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="rounded-full gap-1.5 text-xs"
                  onClick={() => setHistoryOpen(true)}
                >
                  <Clock className="h-3.5 w-3.5" />
                  <span>Lịch sử ({history.length})</span>
                </Button>
              </div>

              <div className="flex items-center gap-1.5">
                <Button
                  size="sm"
                  variant="ghost"
                  className="rounded-full text-xs"
                  onClick={() => setPreModalOpen(true)}
                >
                  Rà soát lại
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  className="rounded-full gap-1 text-xs bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 border-0"
                  onClick={() => {
                    setSession(null);
                    setFindings([]);
                    setMessages([]);
                    setActiveHighlight(null);
                    setActiveFindingIdx(null);
                  }}
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Review hợp đồng mới</span>
                </Button>
              </div>
            </div>

            {/* Vùng nội dung phân tích cuộn được */}
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
              {reviewing && (
                <div className="rounded-xl border border-blue-200/80 dark:border-blue-800/50 bg-gradient-to-r from-blue-50/90 via-indigo-50/60 to-white dark:from-blue-950/40 dark:via-indigo-950/20 dark:to-zinc-900 p-3.5 shadow-sm space-y-2.5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="h-7 w-7 rounded-full bg-blue-600/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                        <Loader2 className="h-4 w-4 animate-spin" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-blue-950 dark:text-blue-100 truncate">
                          {reasoningText || 'AI đang phân tích hợp đồng...'}
                        </div>
                        <div className="text-[11px] opacity-70">
                          {findings.length > 0
                            ? `Đã trích xuất ${findings.length} điểm lưu ý...`
                            : 'Đang đối chiếu điều khoản & căn cứ pháp luật'}
                        </div>
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="gap-1.5 text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40 shrink-0"
                      onClick={handleStopStream}
                    >
                      <Square className="h-3 w-3 fill-current" />
                      <span>Dừng</span>
                    </Button>
                  </div>
                  <div className="h-1 w-full rounded-full bg-blue-100 dark:bg-blue-950 overflow-hidden">
                    <div className="h-full w-2/3 rounded-full bg-gradient-to-r from-blue-500 via-indigo-500 to-blue-400 animate-pulse" />
                  </div>
                </div>
              )}

              {/* Tóm tắt nội dung & Đánh giá tổng quan */}
              {session.summary && (
                <section className="space-y-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <h2 className="text-lg font-bold tracking-tight">Tóm tắt &amp; Đánh giá tổng quan</h2>
                    {reviewModelInfo && (
                      <Badge tone="slate">
                        {reviewModelInfo.provider.toUpperCase()} · {reviewModelInfo.model}
                      </Badge>
                    )}
                  </div>
                  <div className="max-h-48 overflow-y-auto pr-2 rounded-xl border border-zinc-200/80 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/30 p-3 text-zinc-700 dark:text-zinc-300">
                    <MarkdownContent content={session.summary} />
                  </div>
                </section>
              )}

              {/* Hiệu lực văn bản */}
              {session.het_hieu_luc?.length > 0 && (
                <section className="space-y-2">
                  <h2 className="text-lg font-bold tracking-tight">Hiệu lực văn bản</h2>
                  <ExpiredLawBanner laws={session.het_hieu_luc} />
                </section>
              )}

              <RagLogPanel steps={ragSteps} />

              {/* Những điểm cần lưu ý trong hợp đồng */}
              <section className="space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <h3 className="text-sm font-semibold">
                    Những điểm cần lưu ý trong hợp đồng ({visibleFindings.length})
                  </h3>
                  <div className="flex items-center gap-2">
                    {warningCount > 0 && (
                      <Badge tone="warning">{warningCount} Cần lưu ý</Badge>
                    )}
                    {dangerCount > 0 && (
                      <Badge tone="danger">{dangerCount} Rủi ro cao</Badge>
                    )}
                    <button
                      type="button"
                      className="text-xs underline opacity-70 hover:opacity-100 cursor-pointer"
                      onClick={() => setShowSafe((s) => !s)}
                    >
                      {showSafe ? 'Ẩn An toàn' : 'Hiện An toàn'}
                    </button>
                  </div>
                </div>

                {visibleFindings.length === 0 ? (
                  <EmptyState
                    title={reviewing ? 'Đang trích xuất rủi ro...' : 'Chưa có thẻ rủi ro'}
                    description="Các điều khoản cần lưu ý sẽ xuất hiện tại đây."
                  />
                ) : (
                  <div className="space-y-2.5">
                    {visibleFindings.map((f) => (
                      <FindingCard
                        key={f.item_index}
                        finding={f}
                        conversationId={session?.id}
                        isActive={activeFindingIdx === f.item_index}
                        onLocate={handleLocateFinding}
                        onSelectSnippet={handleSelectSnippet}
                        onSaveProposal={handleSaveProposal}
                      />
                    ))}
                  </div>
                )}

                {findings.length > 0 && (
                  <div className="pt-1">
                    <Button
                      variant="soft"
                      className="w-full rounded-xl gap-2"
                      loading={exporting}
                      onClick={handleExportDocx}
                    >
                      <Download className="h-4 w-4" />
                      <span>Tải bản rà soát (.docx)</span>
                    </Button>
                  </div>
                )}
              </section>

              {/* Lịch sử chat hỏi đáp tiếp trên hợp đồng */}
              {messages.length > 0 && (
                <section className="space-y-2.5 pt-3 border-t border-zinc-200/80 dark:border-zinc-800">
                  <h3 className="text-sm font-semibold">Hỏi đáp tiếp về hợp đồng</h3>
                  <div className="space-y-2">
                    {messages.map((m, idx) => {
                      if (m.role === 'assistant' && !m.content) {
                        return null;
                      }
                      return (
                        <ChatMessage
                          key={m.id || idx}
                          role={m.role}
                          timestamp={
                            m.provider && m.model
                              ? `${m.provider.toUpperCase()} · ${m.model}`
                              : undefined
                          }
                          content={
                            m.role === 'assistant' ? (
                              <MarkdownContent content={m.content} />
                            ) : (
                              m.content
                            )
                          }
                        />
                      );
                    })}
                    {chatting &&
                      !messages[messages.length - 1]?.content && (
                        <ChatTypingIndicator label="AI đang đọc hợp đồng và soạn câu trả lời..." />
                      )}
                    <div ref={chatEndRef} />
                  </div>
                </section>
              )}
            </div>

            {/* Bottom Sticky Prompt/Chat Bar matching emlaw.vn */}
            <div className="p-3 border-t border-zinc-200/80 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/80 shrink-0">
              <div className="rounded-2xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 p-2.5 shadow-sm space-y-2">
                <textarea
                  rows={2}
                  maxLength={5000}
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSendChat();
                    }
                  }}
                  placeholder="Nhập câu hỏi hoặc yêu cầu phân tích thêm về hợp đồng..."
                  className="w-full resize-none bg-transparent text-sm outline-none placeholder:text-zinc-400 px-1"
                />
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setChatQuality('basic')}
                      className={`px-2.5 py-1 rounded-full text-xs font-medium transition cursor-pointer ${
                        chatQuality === 'basic'
                          ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900'
                          : 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300'
                      }`}
                    >
                      Cơ bản
                    </button>
                    <button
                      type="button"
                      onClick={() => setChatQuality('advanced')}
                      className={`px-2.5 py-1 rounded-full text-xs font-medium transition cursor-pointer ${
                        chatQuality === 'advanced'
                          ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900'
                          : 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300'
                      }`}
                    >
                      Nâng cao
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-[11px] opacity-50">{chatInput.length} / 5000</span>
                    {chatting ? (
                      <Button
                        size="icon"
                        variant="danger"
                        className="h-8 w-8 rounded-full"
                        onClick={handleStopStream}
                        title="Dừng"
                      >
                        <Square className="h-3.5 w-3.5 fill-current" />
                      </Button>
                    ) : (
                      <Button
                        size="icon"
                        className="h-8 w-8 rounded-full"
                        disabled={!chatInput.trim()}
                        onClick={handleSendChat}
                        title="Gửi"
                      >
                        <Send className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Cột phải (50%) */}
          <div className="h-full min-h-[450px]">
            <PdfHighlightViewer
              pdfUrl={session.display_contract_url}
              pages={session.pages}
              activeHighlight={activeHighlight}
            />
          </div>
        </div>
      )}

      {session && (
        <PreAnalysisModal
          open={preModalOpen}
          onClose={() => setPreModalOpen(false)}
          title={session.title}
          onStart={handleStartReview}
        />
      )}

      <Drawer
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        title="Lịch sử rà soát hợp đồng"
        description="Tìm kiếm, mở lại hoặc xóa các phiên đã rà soát"
        size="md"
      >
        <div className="space-y-3">
          <SearchInput
            value={historyQuery}
            onChange={setHistoryQuery}
            placeholder="Tìm theo tên hợp đồng hoặc tên file..."
          />

          {filteredHistory.length === 0 ? (
            <EmptyState
              title={history.length === 0 ? 'Chưa có lịch sử' : 'Không tìm thấy phiên phù hợp'}
              description={
                history.length === 0
                  ? 'Bạn chưa rà soát hợp đồng nào.'
                  : 'Thử tìm với từ khóa khác.'
              }
            />
          ) : (
            <div className="space-y-2">
              {filteredHistory.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-zinc-200/80 dark:border-zinc-800 p-3 hover:bg-black/5 dark:hover:bg-white/5 flex items-center justify-between gap-2"
                >
                  <button
                    type="button"
                    onClick={() => handleLoadSession(item.id)}
                    className="flex-1 min-w-0 text-left cursor-pointer"
                  >
                    <div className="font-medium text-sm truncate flex items-center gap-1.5">
                      {item.is_pinned && <Pin className="h-3.5 w-3.5 text-zinc-500 dark:text-zinc-400 shrink-0" />}
                      <span className="truncate">{item.title}</span>
                    </div>
                    <div className="text-xs opacity-60 truncate">{item.original_filename}</div>
                  </button>
                  <div className="flex items-center gap-1 shrink-0">
                    <Badge tone="slate">{item.quality}</Badge>
                    <Dropdown
                      align="right"
                      trigger={({ ref, onClick, ...aria }) => (
                        <Button
                          ref={ref}
                          size="icon"
                          variant="ghost"
                          title="Tùy chọn"
                          onClick={onClick}
                          {...aria}
                        >
                          <MoreVertical className="h-4 w-4 text-zinc-500" />
                        </Button>
                      )}
                      items={[
                        {
                          id: 'pin',
                          label: item.is_pinned ? 'Bỏ ghim' : 'Ghim lên đầu',
                          icon: <Pin className="h-4 w-4" />,
                          onSelect: async () => {
                            try {
                              const res = await toggleReviewPinApi(item.id, !item.is_pinned);
                              setHistory((prev) => {
                                const updated = prev.map((x) =>
                                  x.id === item.id ? { ...x, is_pinned: res.item.is_pinned } : x
                                );
                                return [...updated].sort(
                                  (a, b) => Number(Boolean(b.is_pinned)) - Number(Boolean(a.is_pinned))
                                );
                              });
                            } catch (err) {
                              toast.error('Lỗi ghim', err instanceof Error ? err.message : 'Thất bại');
                            }
                          },
                        },
                        {
                          id: 'rename',
                          label: 'Đổi tên',
                          icon: <Pencil className="h-4 w-4" />,
                          onSelect: () => {
                            setRenameTarget(item);
                            setRenameValue(item.title);
                          },
                        },
                        {
                          id: 'delete',
                          label: 'Xóa phiên rà soát',
                          icon: <Trash2 className="h-4 w-4" />,
                          danger: true,
                          onSelect: () => setDeleteTarget(item),
                        },
                      ]}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </Drawer>

      <Dialog
        open={Boolean(renameTarget)}
        onClose={() => setRenameTarget(null)}
        title="Đổi tên phiên rà soát"
        size="sm"
      >
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!renameTarget) return;
            const trimmed = renameValue.trim();
            if (!trimmed) return;
            setRenaming(true);
            try {
              const res = await renameReviewApi(renameTarget.id, trimmed);
              setHistory((prev) =>
                prev.map((x) => (x.id === renameTarget.id ? { ...x, title: res.item.title } : x))
              );
              if (session?.id === renameTarget.id) {
                setSession((prev) => (prev ? { ...prev, title: res.item.title } : prev));
              }
              toast.success('Đã đổi tên phiên', res.item.title);
              setRenameTarget(null);
            } catch (err) {
              toast.error('Lỗi đổi tên', err instanceof Error ? err.message : 'Thất bại');
            } finally {
              setRenaming(false);
            }
          }}
        >
          <Input
            value={renameValue}
            onChange={(e) => setRenameValue(e.target.value)}
            placeholder="Nhập tên mới..."
            required
            maxLength={200}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setRenameTarget(null)}>
              Hủy
            </Button>
            <Button type="submit" loading={renaming}>
              Lưu tên mới
            </Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="Xác nhận xóa phiên rà soát"
        description={`Bạn có chắc muốn xóa "${deleteTarget?.title || ''}"? Dữ liệu phân tích và file đã tải lên sẽ bị xóa vĩnh viễn.`}
        confirmLabel="Xóa"
        cancelLabel="Hủy"
        tone="danger"
        loading={deleting}
      />

      <Dialog
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        title="Chia sẻ kết quả rà soát"
        description="Bất kỳ ai có liên kết này đều có thể xem bản rà soát ở chế độ chỉ đọc."
        size="sm"
      >
        <div className="space-y-3">
          <div className="rounded-xl border border-zinc-200 dark:border-zinc-700 p-2.5 text-xs break-all select-all">{shareUrl}</div>
          <div className="flex justify-end">
            <CopyButton value={shareUrl} label="Sao chép link" copiedLabel="Đã sao chép!" />
          </div>
        </div>
      </Dialog>
    </div>
  );
}
