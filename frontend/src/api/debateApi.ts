import { getAuthToken } from './client';

export type DebateRole = 'proponent' | 'opponent' | 'judge';

export interface DebateRound {
  role: DebateRole;
  title: string;
  provider: string;
  model?: string;
  content: string;
}

export interface DebateHandlers {
  onConversation?: (info: { id: string }) => void;
  onStage?: (info: { role: DebateRole; title: string; provider: string }) => void;
  onDelta?: (info: { role: DebateRole; delta: string }) => void;
  onDone?: (rounds: DebateRound[], conversationId?: string | null) => void;
  onError?: (message: string) => void;
}

async function streamDebateEndpoint(
  url: string,
  body: Record<string, unknown>,
  handlers: DebateHandlers,
  signal?: AbortSignal
): Promise<void> {
  const token = getAuthToken();
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
    signal,
  });

  if (!res.ok || !res.body) {
    throw new Error(`Không thể khởi tạo phản biện đa AI (${res.status})`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const parts = buffer.split('\n\n');
    buffer = parts.pop() ?? '';

    for (const part of parts) {
      let eventName = 'message';
      let dataStr = '';
      for (const line of part.split('\n')) {
        if (line.startsWith('event: ')) eventName = line.slice(7).trim();
        if (line.startsWith('data: ')) dataStr += line.slice(6);
      }
      if (!dataStr) continue;
      try {
        const data = JSON.parse(dataStr);
        if (eventName === 'debate_conversation') handlers.onConversation?.(data);
        else if (eventName === 'debate_stage') handlers.onStage?.(data);
        else if (eventName === 'debate_delta') handlers.onDelta?.(data);
        else if (eventName === 'debate_done') handlers.onDone?.(data.rounds || [], data.conversation_id);
        else if (eventName === 'error') handlers.onError?.(data.message || 'Lỗi phản biện AI');
      } catch {
        // ignore partial JSON
      }
    }
  }
}

export function streamFindingDebateApi(
  conversationId: string,
  findingIndex: number,
  handlers: DebateHandlers,
  signal?: AbortSignal
) {
  return streamDebateEndpoint(
    `/api/review/${conversationId}/findings/${findingIndex}/debate`,
    {},
    handlers,
    signal
  );
}

export function streamChatDebateApi(
  payload: {
    prompt: string;
    conversation_id?: string | null;
    anonymous_id?: string | null;
    focus_laws?: string[];
  },
  handlers: DebateHandlers,
  signal?: AbortSignal
) {
  return streamDebateEndpoint('/api/chat/debate', payload, handlers, signal);
}
