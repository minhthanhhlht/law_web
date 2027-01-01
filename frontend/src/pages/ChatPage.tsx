import { useEffect, useRef, useState } from 'react';
import {
  AiStepIndicator,
  Badge,
  Button,
  Card,
  CardContent,
  ChatComposer,
  ChatMessage,
  ChatTypingIndicator,
  ConfirmDialog,
  Dialog,
  Drawer,
  Dropdown,
  EmptyState,
  Input,
  PageHeader,
  SearchInput,
  SegmentedControl,
  Switch,
  useToast,
} from '@mtdd/ui';
import { MoreVertical, Pencil, Pin, Plus, Trash2 } from 'lucide-react';
import {
  deleteChatApi,
  getChatConversationApi,
  getOrCreateAnonymousId,
  listChatHistoryApi,
  renameChatApi,
  resolveCitationsApi,
  streamLegalChatApi,
  toggleChatPinApi,
  type ChatConversationSummary,
  type ChatMessageItem,
  type CitationItem,
} from '../api/chatApi';
import { streamChatDebateApi } from '../api/debateApi';
import { stopChatStreamApi } from '../api/reviewApi';
import { FocusLawModal } from '../components/FocusLawModal';
import { LawDetailDialog } from '../components/LawDetailDialog';
import { MarkdownContent } from '../components/MarkdownContent';
import { RagLogPanel } from '../components/RagLogPanel';
import type { RagStep } from '../types/review';

export function ChatPage() {
  const toast = useToast();
  const [anonymousId, setAnonymousId] = useState<string>('');
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [input, setInput] = useState('');

  const [answerMode, setAnswerMode] = useState<'fast' | 'auto' | 'detailed'>('auto');
  const [advanced, setAdvanced] = useState(false);
  const [recentLaw, setRecentLaw] = useState(false);
  const [debateMode, setDebateMode] = useState(false);
  const [focusLaws, setFocusLaws] = useState<string[]>([]);

  const [focusModalOpen, setFocusModalOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [history, setHistory] = useState<ChatConversationSummary[]>([]);
  const [historyQuery, setHistoryQuery] = useState('');
  const [renameTarget, setRenameTarget] = useState<ChatConversationSummary | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [renaming, setRenaming] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ChatConversationSummary | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [streaming, setStreaming] = useState(false);
  const [progressLabel, setProgressLabel] = useState('');
  const [ragSteps, setRagSteps] = useState<RagStep[]>([]);
  const [citations, setCitations] = useState<CitationItem[]>([]);
  const [selectedLawId, setSelectedLawId] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const streamIdRef = useRef<string>('');
  const chatScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = chatScrollRef.current;
    if (!el) return;
    const raf = requestAnimationFrame(() => {
      el.scrollTop = el.scrollHeight;
    });
    return () => cancelAnimationFrame(raf);
  }, [messages, streaming, progressLabel, conversationId]);

  useEffect(() => {
    getOrCreateAnonymousId()
      .then((id) => {
        setAnonymousId(id);
        return listChatHistoryApi(id);
      })
      .then((res) => setHistory(res.items))
      .catch(() => {});
  }, []);

  async function refreshHistory(anonId: string) {
    try {
      const res = await listChatHistoryApi(anonId);
      setHistory(res.items);
    } catch {
      // ignore
    }
  }

  async function handleSend() {
    const prompt = input.trim();
    if (!prompt || streaming) return;

    setInput('');
    setStreaming(true);
    setProgressLabel(debateMode ? 'Đang khởi tạo Phòng tranh biện đa AI...' : 'Đang phân tích câu hỏi...');
    setRagSteps([]);

    const controller = new AbortController();
    abortRef.current = controller;

    if (debateMode) {
      setMessages((prev) => [...prev, { role: 'user', content: prompt }]);
      const roundKeyPrefix = `debate-${Date.now()}`;
      try {
        const anonId = anonymousId || (await getOrCreateAnonymousId());
        await streamChatDebateApi(
          {
            prompt,
            conversation_id: conversationId,
            anonymous_id: anonId,
            focus_laws: focusLaws,
          },
          {
            onConversation: ({ id }) => {
              setConversationId(id);
            },
            onStage: ({ role, title, provider }) => {
              setProgressLabel(`${title} (${provider.toUpperCase()}) đang trình bày...`);
              setMessages((prev) => [
                ...prev,
                {
                  id: `${roundKeyPrefix}-${role}`,
                  role: 'assistant',
                  content: '',
                  provider: `${title} · ${provider.toUpperCase()}`,
                  model: role === 'judge' ? 'Trọng tài' : role === 'opponent' ? 'Phản biện' : 'Đề xuất',
                },
              ]);
            },
            onDelta: ({ role, delta }) => {
              const targetId = `${roundKeyPrefix}-${role}`;
              setMessages((prev) =>
                prev.map((m) => (m.id === targetId ? { ...m, content: m.content + delta } : m))
              );
            },
            onDone: async (rounds, savedConvId) => {
              setProgressLabel('');
              if (savedConvId) setConversationId(savedConvId);
              setMessages((prev) =>
                prev.map((m) => {
                  const found = rounds.find((r) => `${roundKeyPrefix}-${r.role}` === m.id);
                  return found
                    ? {
                        ...m,
                        content: found.content,
                        provider: `${found.title} · ${found.provider.toUpperCase()}`,
                        model: found.model,
                      }
                    : m;
                })
              );
              const anonId = anonymousId || (await getOrCreateAnonymousId());
              refreshHistory(anonId);
              const allText = rounds.map((r) => r.content).filter(Boolean);
              if (allText.length > 0) {
                const citRes = await resolveCitationsApi(allText).catch(() => ({ items: [] }));
                setCitations(citRes.items);
              }
            },
            onError: (msg) => toast.error('Lỗi Phòng tranh biện AI', msg),
          },
          controller.signal
        );
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          toast.error('Không thể chạy tranh biện', err instanceof Error ? err.message : 'Thất bại');
        }
      } finally {
        setStreaming(false);
        setProgressLabel('');
        abortRef.current = null;
      }
      return;
    }

    setMessages((prev) => [
      ...prev,
      { role: 'user', content: prompt },
      { role: 'assistant', content: '' },
    ]);

    try {
      const anonId = anonymousId || (await getOrCreateAnonymousId());
      await streamLegalChatApi(
        {
          prompt,
          conversation_id: conversationId,
          anonymous_id: anonId,
          answer_mode: answerMode,
          quality: advanced ? 'advanced' : 'basic',
          focus_laws: focusLaws,
          recent_law: recentLaw,
        },
        {
          onConversation: ({ id, stream_id }) => {
            setConversationId(id);
            streamIdRef.current = stream_id;
          },
          onProgress: (p) => setProgressLabel(p.label),
          onReasoning: (text) => setProgressLabel(text),
          onRagLog: (steps) => setRagSteps(steps),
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
          onFinal: async ({ content, provider, model }) => {
            setProgressLabel('');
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
            refreshHistory(anonId);
            if (content) {
              try {
                const citRes = await resolveCitationsApi([content]);
                setCitations(citRes.items);
              } catch {
                // ignore
              }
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
            toast.error('Lỗi AI Hỏi đáp', msg);
          },
        },
        controller.signal
      );
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        toast.error('Không thể gửi câu hỏi', err instanceof Error ? err.message : 'Thất bại');
      }
    } finally {
      setStreaming(false);
      setProgressLabel('');
      abortRef.current = null;
    }
  }

  async function handleStop() {
    abortRef.current?.abort();
    if (streamIdRef.current) {
      await stopChatStreamApi(streamIdRef.current).catch(() => {});
    }
    setStreaming(false);
    setProgressLabel('');
  }

  async function handleLoadConversation(id: string) {
    setHistoryOpen(false);
    try {
      const data = await getChatConversationApi(id, anonymousId);
      const loadedMessages = data.messages || [];
      setConversationId(data.conversation.id);
      setMessages(loadedMessages);

      // Restore rag_log from the latest assistant message that has one
      const lastWithRag = [...loadedMessages]
        .reverse()
        .find((m) => m.role === 'assistant' && Array.isArray((m as { rag_log?: unknown[] }).rag_log));
      const restoredRag = (lastWithRag as { rag_log?: RagStep[] } | undefined)?.rag_log || [];
      setRagSteps(restoredRag);

      // Re-resolve legal citations from assistant messages
      const assistantTexts = loadedMessages
        .filter((m) => m.role === 'assistant' && Boolean(m.content))
        .map((m) => m.content);
      if (assistantTexts.length > 0) {
        const citRes = await resolveCitationsApi(assistantTexts).catch(() => ({ items: [] }));
        setCitations(citRes.items);
      } else {
        setCitations([]);
      }
      setTimeout(() => {
        if (chatScrollRef.current) {
          chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
        }
      }, 80);
    } catch (err) {
      toast.error('Không tải được hội thoại', err instanceof Error ? err.message : 'Thất bại');
    }
  }

  const filteredHistory = (() => {
    const q = historyQuery.trim().toLowerCase();
    return q ? history.filter((item) => item.title.toLowerCase().includes(q)) : history;
  })();

  const conversationListContent = (
    <div className="flex flex-col gap-2 flex-1 min-h-0">
      <div className="[&_input]:!h-8 [&_input]:!min-h-0 [&_input]:!py-1 [&_input]:!text-xs">
        <SearchInput
          value={historyQuery}
          onChange={setHistoryQuery}
          placeholder="Tìm cuộc trò chuyện..."
        />
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto space-y-0.5 pr-1">
        {filteredHistory.length === 0 ? (
          <EmptyState
            title={history.length === 0 ? 'Chưa có cuộc trò chuyện' : 'Không tìm thấy'}
            description={
              history.length === 0
                ? 'Hãy đặt câu hỏi đầu tiên ở khung bên phải.'
                : 'Thử tìm với từ khóa khác.'
            }
          />
        ) : (
          filteredHistory.map((item) => {
            const isActive = conversationId === item.id;
            return (
              <div
                key={item.id}
                className={`rounded-md px-2 py-1 flex items-center justify-between gap-1 transition-colors ${
                  isActive
                    ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-200'
                    : 'hover:bg-zinc-100 dark:hover:bg-zinc-800/70'
                }`}
              >
                <button
                  type="button"
                  onClick={() => handleLoadConversation(item.id)}
                  className="flex-1 min-w-0 text-left cursor-pointer flex items-center gap-1.5"
                >
                  {item.is_pinned && <Pin className="h-3.5 w-3.5 text-zinc-500 dark:text-zinc-400 shrink-0" />}
                  <span className="text-xs font-medium truncate">{item.title}</span>
                </button>
                <Dropdown
                  align="right"
                  trigger={({ ref, onClick, ...aria }) => (
                    <Button
                      ref={ref}
                      size="icon"
                      variant="ghost"
                      className="!h-6 !w-6 !min-h-0 !p-0 shrink-0"
                      title="Tùy chọn"
                      onClick={onClick}
                      {...aria}
                    >
                      <MoreVertical className="h-3.5 w-3.5 text-zinc-500" />
                    </Button>
                  )}
                  items={[
                    {
                      id: 'pin',
                      label: item.is_pinned ? 'Bỏ ghim' : 'Ghim lên đầu',
                      icon: <Pin className="h-4 w-4" />,
                      onSelect: async () => {
                        try {
                          const anonId = anonymousId || (await getOrCreateAnonymousId());
                          const res = await toggleChatPinApi(item.id, anonId, !item.is_pinned);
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
                      label: 'Xóa cuộc trò chuyện',
                      icon: <Trash2 className="h-4 w-4" />,
                      danger: true,
                      onSelect: () => setDeleteTarget(item),
                    },
                  ]}
                />
              </div>
            );
          })
        )}
      </div>
    </div>
  );

  return (
    <div className="h-[calc(100vh-112px)] min-h-[540px] flex flex-col gap-3 max-w-7xl mx-auto">
      <PageHeader
        title="Hỏi đáp Pháp lý AI"
        description="Tư vấn pháp luật Việt Nam có đối chiếu Kho Luật thực tế và trích dẫn điều khoản trực tiếp."
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              className="lg:hidden"
              onClick={() => setHistoryOpen(true)}
            >
              Cuộc trò chuyện ({history.length})
            </Button>
            <Button
              variant="soft"
              size="sm"
              className="gap-1.5"
              onClick={() => {
                setConversationId(null);
                setMessages([]);
                setCitations([]);
                setRagSteps([]);
              }}
            >
              <Plus className="h-4 w-4" />
              <span>Cuộc trò chuyện mới</span>
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-[290px_1fr] gap-4 flex-1 min-h-0">
        {/* Cột trái: Danh sách toàn bộ cuộc trò chuyện */}
        <Card className="hidden lg:flex flex-col min-h-0">
          <CardContent className="pt-4 flex-1 min-h-0 flex flex-col gap-2.5">
            <div className="flex items-center justify-between text-xs font-semibold opacity-75">
              <span>Tất cả cuộc trò chuyện ({history.length})</span>
            </div>
            {conversationListContent}
          </CardContent>
        </Card>

        {/* Cột phải: Tùy chọn + Khung hội thoại */}
        <div className="flex flex-col gap-3 min-h-0">

      {/* Thanh tùy chọn câu trả lời */}
      <Card>
        <CardContent className="pt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <SegmentedControl
              size="sm"
              value={answerMode}
              onChange={(v) => setAnswerMode((v as 'fast' | 'auto' | 'detailed') || 'auto')}
              options={[
                { value: 'fast', label: 'Nhanh' },
                { value: 'auto', label: 'Tự động' },
                { value: 'detailed', label: 'Chi tiết' },
              ]}
            />
            <Switch checked={advanced} onChange={setAdvanced} label="Model nâng cao" size="sm" />
            <Switch checked={recentLaw} onChange={setRecentLaw} label="Ưu tiên luật mới" size="sm" />
            <Switch checked={debateMode} onChange={setDebateMode} label="Phòng tranh biện AI" size="sm" />
          </div>

          <Button variant="soft" size="sm" onClick={() => setFocusModalOpen(true)}>
            Luật áp dụng ({focusLaws.length})
          </Button>
        </CardContent>
      </Card>

      {/* Khung hội thoại */}
      <Card className="flex-1 min-h-0 flex flex-col">
        <CardContent className="pt-4 flex-1 min-h-0 flex flex-col gap-3">
          <div ref={chatScrollRef} className="flex-1 min-h-0 overflow-y-auto space-y-3 pr-1">
            {messages.length === 0 ? (
              <EmptyState
                title="Đặt câu hỏi pháp lý bất kỳ"
                description="Ví dụ: Mức phạt vi phạm hợp đồng thương mại tối đa là bao nhiêu phần trăm? Hoặc hợp đồng dịch vụ cần lưu ý gì?"
              />
            ) : (
              messages.map((m, idx) => {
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
              })
            )}

            {streaming && (
              <div className="space-y-2">
                {progressLabel && <AiStepIndicator label={progressLabel} active />}
                <ChatTypingIndicator label="Trợ lý AI đang phản hồi..." />
              </div>
            )}
          </div>

          {ragSteps.length > 0 && <RagLogPanel steps={ragSteps} />}

          {citations.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-xs font-medium opacity-70">Căn cứ được trích dẫn:</span>
              {citations.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedLawId(c.id)}
                  className="cursor-pointer"
                >
                  <Badge tone={c.eff_status === 0 ? 'danger' : 'primary'}>
                    {c.number} — {c.title}
                  </Badge>
                </button>
              ))}
            </div>
          )}

          <div className="flex items-center gap-2">
            <div className="flex-1 min-w-0">
              <ChatComposer
                value={input}
                onChange={setInput}
                onSend={handleSend}
                placeholder="Nhập câu hỏi pháp lý của bạn..."
                loading={streaming}
                disabled={streaming}
              />
            </div>
            {streaming && (
              <Button variant="danger" size="sm" className="h-10 shrink-0" onClick={handleStop}>
                Dừng
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
        </div>
      </div>

      <FocusLawModal
        open={focusModalOpen}
        onClose={() => setFocusModalOpen(false)}
        selected={focusLaws}
        onChange={setFocusLaws}
      />

      <LawDetailDialog lawId={selectedLawId} onClose={() => setSelectedLawId(null)} />

      <Drawer
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        title="Tất cả cuộc trò chuyện"
        description="Tìm kiếm, ghim, đổi tên hoặc xóa cuộc trò chuyện"
        size="md"
      >
        <div className="h-[70vh] flex flex-col">
          {conversationListContent}
        </div>
      </Drawer>

      <Dialog
        open={Boolean(renameTarget)}
        onClose={() => setRenameTarget(null)}
        title="Đổi tên cuộc trò chuyện"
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
              const anonId = anonymousId || (await getOrCreateAnonymousId());
              const res = await renameChatApi(renameTarget.id, anonId, trimmed);
              setHistory((prev) =>
                prev.map((x) => (x.id === renameTarget.id ? { ...x, title: res.item.title } : x))
              );
              toast.success('Đã đổi tên', res.item.title);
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
        title="Xóa cuộc trò chuyện"
        description={`Bạn có chắc muốn xóa "${deleteTarget?.title || ''}"? Hành động này không thể hoàn tác.`}
        confirmLabel="Xóa"
        cancelLabel="Hủy"
        tone="danger"
        loading={deleting}
        onConfirm={async () => {
          if (!deleteTarget) return;
          setDeleting(true);
          try {
            const anonId = anonymousId || (await getOrCreateAnonymousId());
            await deleteChatApi(deleteTarget.id, anonId);
            setHistory((prev) => prev.filter((x) => x.id !== deleteTarget.id));
            if (conversationId === deleteTarget.id) {
              setConversationId(null);
              setMessages([]);
              setCitations([]);
              setRagSteps([]);
            }
            toast.success('Đã xóa cuộc trò chuyện', deleteTarget.title);
            setDeleteTarget(null);
          } catch (err) {
            toast.error('Lỗi xóa', err instanceof Error ? err.message : 'Thất bại');
          } finally {
            setDeleting(false);
          }
        }}
      />
    </div>
  );
}
