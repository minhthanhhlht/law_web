import { apiRequest, getAuthToken } from './client';
import type { RagStep } from '../types/review';

const ANON_KEY = 'law_web_anonymous_id';

export async function getOrCreateAnonymousId(): Promise<string> {
  const existing = localStorage.getItem(ANON_KEY);
  if (existing) return existing;
  const res = await apiRequest<{ anonymous_id: string }>('/api/users/anonymous-id');
  localStorage.setItem(ANON_KEY, res.anonymous_id);
  return res.anonymous_id;
}

export interface ChatConversationSummary {
  id: string;
  title: string;
  answer_mode: 'fast' | 'auto' | 'detailed';
  quality: 'basic' | 'advanced';
  is_pinned?: boolean;
  created_at: string;
  updated_at: string;
}

export interface ChatMessageItem {
  id?: string;
  role: 'user' | 'assistant';
  content: string;
  provider?: string;
  model?: string;
  reasoning?: string;
  rag_log?: RagStep[];
  created_at?: string;
}

export interface CitationItem {
  id: string;
  ref: string;
  number: string;
  title: string;
  eff_status: number;
  effective_from: string | null;
}

export function listChatHistoryApi(
  anonymousId: string
): Promise<{ items: ChatConversationSummary[] }> {
  return apiRequest(`/api/chat/history?anonymous_id=${encodeURIComponent(anonymousId)}`);
}

export function getChatConversationApi(
  id: string,
  anonymousId: string
): Promise<{ conversation: ChatConversationSummary; messages: ChatMessageItem[] }> {
  return apiRequest(`/api/chat/${id}?anonymous_id=${encodeURIComponent(anonymousId)}`);
}

export function toggleChatPinApi(
  id: string,
  anonymousId: string,
  isPinned?: boolean
): Promise<{ item: ChatConversationSummary }> {
  return apiRequest(`/api/chat/${id}/pin`, {
    method: 'PATCH',
    body: JSON.stringify({ anonymous_id: anonymousId, is_pinned: isPinned }),
  });
}

export function renameChatApi(
  id: string,
  anonymousId: string,
  title: string
): Promise<{ item: ChatConversationSummary }> {
  return apiRequest(`/api/chat/${id}/title`, {
    method: 'PATCH',
    body: JSON.stringify({ anonymous_id: anonymousId, title }),
  });
}

export function deleteChatApi(id: string, anonymousId: string): Promise<{ ok: boolean; id: string }> {
  return apiRequest(`/api/chat/${id}?anonymous_id=${encodeURIComponent(anonymousId)}`, {
    method: 'DELETE',
  });
}

export function resolveCitationsApi(texts: string[]): Promise<{ items: CitationItem[] }> {
  return apiRequest('/api/law/citations', {
    method: 'POST',
    body: JSON.stringify({ texts: texts.slice(0, 50) }),
  });
}

export async function streamLegalChatApi(
  payload: {
    prompt: string;
    conversation_id?: string | null;
    anonymous_id?: string | null;
    answer_mode: 'fast' | 'auto' | 'detailed';
    quality: 'basic' | 'advanced';
    focus_laws: string[];
    recent_law: boolean;
  },
  handlers: {
    onConversation?: (meta: { id: string; stream_id: string }) => void;
    onProgress?: (data: { kind: string; label: string }) => void;
    onReasoning?: (text: string) => void;
    onRagLog?: (steps: RagStep[]) => void;
    onDelta?: (delta: string) => void;
    onFinal?: (data: {
      conversation_id: string;
      content: string;
      rag_log: RagStep[];
      provider?: string;
      model?: string;
    }) => void;
    onError?: (msg: string) => void;
  },
  signal?: AbortSignal
): Promise<void> {
  const token = getAuthToken();
  const res = await fetch('/api/chat/stream', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(payload),
    signal,
  });

  if (!res.ok || !res.body) {
    const text = await res.text();
    throw new Error(text || `Chat stream failed (${res.status})`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let currentEvent = 'message';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() || '';

    for (const line of lines) {
      if (line.startsWith('event:')) {
        currentEvent = line.slice(6).trim();
      } else if (line.startsWith('data:')) {
        const raw = line.slice(5).trim();
        if (!raw) continue;
        try {
          const obj = JSON.parse(raw) as Record<string, unknown>;
          if (currentEvent === 'conversation') {
            handlers.onConversation?.({
              id: String(obj.id || ''),
              stream_id: String(obj.stream_id || ''),
            });
          } else if (currentEvent === 'progress') {
            handlers.onProgress?.({
              kind: String(obj.kind || 'call'),
              label: String(obj.label || ''),
            });
          } else if (currentEvent === 'reasoning') {
            handlers.onReasoning?.(String(obj.text || ''));
          } else if (currentEvent === 'ragLog') {
            handlers.onRagLog?.((obj.steps as RagStep[]) || []);
          } else if (currentEvent === 'content') {
            handlers.onDelta?.(String(obj.content || ''));
          } else if (currentEvent === 'finalResponse') {
            handlers.onFinal?.({
              conversation_id: String(obj.conversation_id || ''),
              content: String(obj.content || ''),
              rag_log: (obj.rag_log as RagStep[]) || [],
              provider: obj.provider ? String(obj.provider) : undefined,
              model: obj.model ? String(obj.model) : undefined,
            });
          } else if (currentEvent === 'error') {
            handlers.onError?.(String(obj.message || 'Lỗi AI'));
          }
        } catch {
          // ignore
        }
      } else if (line.trim() === '') {
        currentEvent = 'message';
      }
    }
  }
}
