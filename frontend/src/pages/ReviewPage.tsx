import { useEffect, useRef, useState } from 'react';
import {
  AiStepIndicator,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CopyButton,
  Dialog,
  Drawer,
  EmptyState,
  FileUpload,
  PageHeader,
  Tabs,
  useToast,
} from '@mtdd/ui';
import {
  downloadReviewDocxApi,
  getReviewHistoryApi,
  getReviewSessionApi,
  patchFindingApi,
  processDocumentApi,
  shareReviewApi,
  stopChatStreamApi,
  streamReviewChat,
  streamReviewGenerate,
} from '../api/reviewApi';
import { ExpiredLawBanner } from '../components/ExpiredLawBanner';
import { FindingCard } from '../components/FindingCard';
import { PdfHighlightViewer, type ActiveHighlight } from '../components/PdfHighlightViewer';
import { PreAnalysisModal } from '../components/PreAnalysisModal';
import { RagLogPanel } from '../components/RagLogPanel';
import { ReviewChatPanel } from '../components/ReviewChatPanel';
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

  const [files, setFiles] = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);
  const [preModalOpen, setPreModalOpen] = useState(false);

  const [session, setSession] = useState<ReviewSession | null>(null);
  const [findings, setFindings] = useState<FindingItem[]>([]);
  const [messages, setMessages] = useState<ReviewMessage[]>([]);
  const [ragSteps, setRagSteps] = useState<RagStep[]>([]);
  const [reasoningText, setReasoningText] = useState('');

  const [reviewing, setReviewing] = useState(false);
  const [chatting, setChatting] = useState(false);
  const [exporting, setExporting] = useState(false);

  const [leftTab, setLeftTab] = useState('findings');
  const [showSafe, setShowSafe] = useState(false);
  const [activeFindingIdx, setActiveFindingIdx] = useState<number | null>(null);
  const [activeHighlight, setActiveHighlight] = useState<ActiveHighlight | null>(null);

  const [historyOpen, setHistoryOpen] = useState(false);
  const [history, setHistory] = useState<HistoryItem[]>([]);

  const [shareOpen, setShareOpen] = useState(false);
  const [shareUrl, setShareUrl] = useState('');

  const streamAbortRef = useRef<AbortController | null>(null);
  const streamIdRef = useRef<string>('');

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

  async function handleUpload() {
    if (files.length === 0) return;
    setUploading(true);
    try {
      const res = await processDocumentApi(files[0], 'basic');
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
      setFiles([]);
      setPreModalOpen(true);
      refreshHistory();
    } catch (err) {
      toast.error('Lỗi tải tệp', err instanceof Error ? err.message : 'Không thể xử lý tệp');
    } finally {
      setUploading(false);
    }
  }

  async function handleStartReview(options: {
    prompt: string;
    quality: 'basic' | 'advanced';
    focusLaws: string[];
  }) {
    if (!session) return;
    setPreModalOpen(false);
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
          onFinding: (item) =>
            setFindings((prev) => [...prev, item]),
          onFinal: ({ summary }) => {
            setSession((prev) => (prev ? { ...prev, summary } : prev));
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

  async function handleSendChat(prompt: string) {
    if (!session) return;
    setChatting(true);
    setMessages((prev) => [...prev, { role: 'user', content: prompt }, { role: 'assistant', content: '' }]);

    const controller = new AbortController();
    streamAbortRef.current = controller;

    try {
      await streamReviewChat(
        {
          conversation_id: session.id,
          prompt,
          quality: session.quality || 'basic',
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
          onError: (msg) => toast.error('Lỗi chat AI', msg),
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
      setActiveHighlight(null);
      setActiveFindingIdx(null);
      setRagSteps([]);
    } catch (err) {
      toast.error('Không tải được phiên', err instanceof Error ? err.message : 'Thất bại');
    }
  }

  async function handleSaveProposal(itemIndex: number, edits: ProposedEdit[]) {
    if (!session) return;
    const res = await patchFindingApi(session.id, itemIndex, edits);
    setFindings((prev) =>
      prev.map((f) => (f.item_index === itemIndex ? { ...f, de_xuat_sua: res.item.de_xuat_sua } : f))
    );
    toast.success('Đã cập nhật đề xuất', 'Nội dung chỉnh sửa đã được lưu.');
  }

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

  function handleLocateFinding(finding: FindingItem) {
    setActiveFindingIdx(finding.item_index);
    const loc = finding.location?.[0];
    if (loc) {
      setActiveHighlight({
        page: loc.page || 1,
        text: loc.text || '',
        riskLevel: finding.muc_do,
      });
    }
  }

  const visibleFindings = showSafe
    ? findings
    : findings.filter((f) => f.muc_do !== 'An toàn');

  return (
    <div className="space-y-4">
      <PageHeader
        title={session ? session.title : 'Rà soát hợp đồng bằng AI'}
        description={
          session
            ? 'Bấm "Xem vị trí" trên từng thẻ rủi ro để tự động cuộn và tô sáng điều khoản.'
            : 'Tải lên hợp đồng (.doc, .docx, .pdf <= 100MB) để AI phân tích rủi ro pháp lý.'
        }
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <Button variant="secondary" size="sm" onClick={() => setHistoryOpen(true)}>
              Lịch sử ({history.length})
            </Button>
            {session && (
              <>
                <Button variant="secondary" size="sm" onClick={() => setPreModalOpen(true)}>
                  Rà soát lại
                </Button>
                <Button variant="secondary" size="sm" onClick={handleShare}>
                  Chia sẻ
                </Button>
                <Button size="sm" loading={exporting} onClick={handleExportDocx}>
                  Tải bản rà soát (.docx)
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setSession(null);
                    setFindings([]);
                    setMessages([]);
                    setActiveHighlight(null);
                  }}
                >
                  Tải file mới
                </Button>
              </>
            )}
          </div>
        }
      />

      {!session ? (
        <Card>
          <CardHeader>
            <CardTitle>Tải lên hợp đồng cần rà soát</CardTitle>
            <CardDescription>Hỗ trợ .doc, .docx, .pdf dung lượng tối đa 100 MB</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <FileUpload
              files={files}
              onChange={setFiles}
              accept=".doc,.docx,.pdf"
              maxSizeMb={100}
              label="Kéo thả hoặc chọn file hợp đồng"
              hint="Định dạng hỗ trợ: .doc, .docx, .pdf (tối đa 100 MB)"
            />
            <div className="flex justify-end">
              <Button disabled={files.length === 0} loading={uploading} onClick={handleUpload}>
                Tiếp tục &amp; Cấu hình rà soát
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-4 h-[calc(100vh-190px)] min-h-[600px]">
          {/* Cột trái: 2/5 */}
          <div className="lg:col-span-2 space-y-3 overflow-y-auto pr-1 h-full">
            <ExpiredLawBanner laws={session.het_hieu_luc} />

            {reviewing && (
              <div className="flex items-center justify-between gap-2 rounded-lg border p-3">
                <AiStepIndicator label={reasoningText || 'AI đang phân tích...'} active />
                <Button size="sm" variant="danger" onClick={handleStopStream}>
                  Dừng
                </Button>
              </div>
            )}

            <RagLogPanel steps={ragSteps} />

            <Tabs
              value={leftTab}
              onChange={setLeftTab}
              items={[
                { value: 'findings', label: `Rủi ro (${visibleFindings.length})` },
                { value: 'summary', label: 'Tóm tắt' },
                { value: 'chat', label: `Hỏi đáp AI (${messages.length})` },
              ]}
            />

            {leftTab === 'summary' && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Tóm tắt tổng quan</CardTitle>
                </CardHeader>
                <CardContent className="text-sm whitespace-pre-wrap leading-relaxed">
                  {session.summary || 'Chưa có tóm tắt. Hãy bấm "Rà soát lại" để chạy phân tích AI.'}
                </CardContent>
              </Card>
            )}

            {leftTab === 'findings' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="opacity-70">
                    Đang hiển thị {visibleFindings.length} / {findings.length} mục
                  </span>
                  <button
                    type="button"
                    className="underline cursor-pointer opacity-80 hover:opacity-100"
                    onClick={() => setShowSafe((s) => !s)}
                  >
                    {showSafe ? 'Ẩn mục An toàn' : 'Hiện cả mục An toàn'}
                  </button>
                </div>

                {visibleFindings.length === 0 ? (
                  <EmptyState
                    title={reviewing ? 'Đang trích xuất rủi ro...' : 'Chưa có thẻ rủi ro'}
                    description="Các điều khoản rủi ro và đề xuất sửa sẽ hiển thị tại đây."
                  />
                ) : (
                  visibleFindings.map((f) => (
                    <FindingCard
                      key={f.item_index}
                      finding={f}
                      isActive={activeFindingIdx === f.item_index}
                      onLocate={handleLocateFinding}
                      onSelectSnippet={(snippet) => {
                        if (snippet.autoScroll) {
                          setActiveFindingIdx(snippet.itemIndex);
                        }
                        setActiveHighlight({
                          page: snippet.page,
                          text: snippet.text,
                          riskLevel: snippet.riskLevel,
                          autoScroll: snippet.autoScroll,
                        });
                      }}
                      onSaveProposal={handleSaveProposal}
                    />
                  ))
                )}
              </div>
            )}

            {leftTab === 'chat' && (
              <ReviewChatPanel
                messages={messages}
                streaming={chatting}
                onSend={handleSendChat}
                onStop={handleStopStream}
              />
            )}
          </div>

          {/* Cột phải: 3/5 */}
          <div className="lg:col-span-3 h-full min-h-[450px]">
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
        description="Chọn một phiên cũ để xem lại kết quả và tiếp tục hỏi đáp"
        size="md"
      >
        <div className="space-y-2">
          {history.length === 0 ? (
            <EmptyState title="Chưa có lịch sử" description="Bạn chưa rà soát hợp đồng nào." />
          ) : (
            history.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleLoadSession(item.id)}
                className="w-full text-left rounded-lg border p-3 hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="font-medium text-sm truncate">{item.title}</div>
                  <div className="text-xs opacity-60 truncate">{item.original_filename}</div>
                </div>
                <Badge tone="slate">{item.quality}</Badge>
              </button>
            ))
          )}
        </div>
      </Drawer>

      <Dialog
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        title="Chia sẻ kết quả rà soát"
        description="Bất kỳ ai có liên kết này đều có thể xem bản rà soát ở chế độ chỉ đọc."
        size="sm"
      >
        <div className="space-y-3">
          <div className="rounded-lg border p-2.5 text-xs break-all select-all">{shareUrl}</div>
          <div className="flex justify-end">
            <CopyButton value={shareUrl} label="Sao chép link" copiedLabel="Đã sao chép!" />
          </div>
        </div>
      </Dialog>
    </div>
  );
}
