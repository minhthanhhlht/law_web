import { useEffect, useRef, useState } from 'react';
import { Button, ChatComposer, ChatMessage, ChatTypingIndicator } from '@mtdd/ui';
import type { ReviewMessage } from '../types/review';

interface ReviewChatPanelProps {
  messages: ReviewMessage[];
  streaming: boolean;
  onSend: (prompt: string) => void;
  onStop?: () => void;
}

export function ReviewChatPanel({
  messages,
  streaming,
  onSend,
  onStop,
}: ReviewChatPanelProps) {
  const [input, setInput] = useState('');
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: streaming ? 'auto' : 'smooth' });
  }, [messages, streaming]);

  function handleSend() {
    const trimmed = input.trim();
    if (!trimmed || streaming) return;
    setInput('');
    onSend(trimmed);
  }

  return (
    <div className="rounded-xl border p-3 space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold">Hỏi đáp AI về hợp đồng</span>
        {streaming && onStop && (
          <Button size="sm" variant="danger" onClick={onStop}>
            Dừng
          </Button>
        )}
      </div>

      <div ref={scrollRef} className="max-h-64 overflow-y-auto space-y-2 pr-1">
        {messages.map((m, idx) => (
          <ChatMessage key={m.id || idx} role={m.role} content={m.content} />
        ))}
        {streaming && <ChatTypingIndicator label="AI đang trả lời..." />}
      </div>

      <ChatComposer
        value={input}
        onChange={setInput}
        onSend={handleSend}
        placeholder="Hỏi thêm về điều khoản, mức phạt, hoặc đề xuất sửa..."
        loading={streaming}
        disabled={streaming}
      />
    </div>
  );
}
