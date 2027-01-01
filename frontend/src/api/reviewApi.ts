import { apiRequest, getAuthToken } from './client';
import type {
  ContractPageText,
  ExpiredLawNotice,
  FindingItem,
  HistoryItem,
  ProposedEdit,
  RagStep,
  ReviewMessage,
  ReviewSession,
} from '../types/review';

export interface ProcessResponse {
  id: string;
  conversation_id: string;
  title: string;
  contract: string;
  display_contract_url: string | null;
  can_export_docx: boolean;
  het_hieu_luc: ExpiredLawNotice[];
  pages: ContractPageText[];
}

export async function processDocumentApi(
  file: File,
  quality: 'basic' | 'advanced' = 'basic'
): Promise<ProcessResponse> {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('quality', quality);

  const token = getAuthToken();
  const res = await fetch('/api/review/process', {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    body: formData,
  });

  const data = (await res.json()) as ProcessResponse & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || 'Tải lên hợp đồng thất bại');
  }
  return data;
}

export function getReviewHistoryApi(q?: string): Promise<{ items: HistoryItem[] }> {
  const qs = q?.trim() ? `&q=${encodeURIComponent(q.trim())}` : '';
  return apiRequest<{ items: HistoryItem[] }>(`/api/review/history?limit=50${qs}`);
}

export function deleteReviewSessionApi(conversationId: string): Promise<{ ok: boolean; id: string }> {
  return apiRequest<{ ok: boolean; id: string }>(`/api/review/${conversationId}`, {
    method: 'DELETE',
  });
}

export function getReviewSessionApi(conversationId: string): Promise<{
  session: ReviewSession;
  findings: FindingItem[];
  messages: ReviewMessage[];
}> {
  return apiRequest(`/api/review/${conversationId}`);
}

export function patchFindingApi(
  conversationId: string,
  itemIndex: number,
  deXuatSua: ProposedEdit[]
): Promise<{ item: FindingItem }> {
  return apiRequest(`/api/review/findings/${conversationId}`, {
    method: 'PATCH',
    body: JSON.stringify({ item_index: itemIndex, de_xuat_sua: deXuatSua }),
  });
}

export function shareReviewApi(
  conversationId: string
): Promise<{ share_id: string; share_url: string }> {
  return apiRequest(`/api/review/share/${conversationId}`, { method: 'POST' });
}

export function toggleReviewPinApi(
  conversationId: string,
  isPinned?: boolean
): Promise<{ item: HistoryItem }> {
  return apiRequest(`/api/review/${conversationId}/pin`, {
    method: 'PATCH',
    body: JSON.stringify({ is_pinned: isPinned }),
  });
}

export function renameReviewApi(
  conversationId: string,
  title: string
): Promise<{ item: HistoryItem }> {
  return apiRequest(`/api/review/${conversationId}/title`, {
    method: 'PATCH',
    body: JSON.stringify({ title }),
  });
}

export function getSharedReviewApi(shareId: string): Promise<{
  session: ReviewSession;
  findings: FindingItem[];
}> {
  return apiRequest(`/api/review/shared/${shareId}`);
}

export function stopChatStreamApi(streamId: string): Promise<{ ok: boolean }> {
  return apiRequest('/api/chat/stop', {
    method: 'POST',
    body: JSON.stringify({ stream_id: streamId }),
  });
}

export async function downloadReviewDocxApi(conversationId: string, filename: string): Promise<void> {
  const token = getAuthToken();
  const res = await fetch(`/api/review/export-docx/${conversationId}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });
  if (!res.ok) {
    throw new Error('Xuất file Word thất bại');
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${filename}_reviewed.docx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

async function consumeSsePost(
  url: string,
  body: unknown,
  onEvent: (eventName: string, data: unknown) => void,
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
    const text = await res.text();
    throw new Error(text || `SSE request failed (${res.status})`);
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
        if (raw) {
          try {
            onEvent(currentEvent, JSON.parse(raw));
          } catch {
            onEvent(currentEvent, raw);
          }
        }
      } else if (line.trim() === '') {
        currentEvent = 'message';
      }
    }
  }
}

export interface ReviewGenerateHandlers {
  onStarted?: (meta: { stream_id: string }) => void;
  onReasoning?: (text: string) => void;
  onRagLog?: (steps: RagStep[]) => void;
  onSummary?: (summary: string) => void;
  onFinding?: (item: FindingItem) => void;
  onFinal?: (data: {
    summary: string;
    finding_list: FindingItem[];
    provider?: string;
    model?: string;
  }) => void;
  onError?: (message: string) => void;
}

export function streamReviewGenerate(
  payload: {
    conversation_id: string;
    prompt: string;
    quality: 'basic' | 'advanced';
    focus_laws: string[];
  },
  handlers: ReviewGenerateHandlers,
  signal?: AbortSignal
): Promise<void> {
  return consumeSsePost(
    '/api/review/generate',
    payload,
    (event, data) => {
      const obj = (typeof data === 'object' && data !== null ? data : {}) as Record<string, unknown>;
      if (event === 'reviewed_contract') {
        handlers.onStarted?.({ stream_id: String(obj.stream_id || '') });
      } else if (event === 'reasoning') {
        handlers.onReasoning?.(String(obj.text || ''));
      } else if (event === 'ragLog') {
        handlers.onRagLog?.((obj.steps as RagStep[]) || []);
      } else if (event === 'streamingReviewSummary') {
        handlers.onSummary?.(String(obj.summary || ''));
      } else if (event === 'streamingReviewFinding' && obj.item) {
        handlers.onFinding?.(obj.item as FindingItem);
      } else if (event === 'finalResponse') {
        handlers.onFinal?.({
          summary: String(obj.summary || ''),
          finding_list: (obj.finding_list as FindingItem[]) || [],
          provider: obj.provider ? String(obj.provider) : undefined,
          model: obj.model ? String(obj.model) : undefined,
        });
      } else if (event === 'error') {
        handlers.onError?.(String(obj.message || 'Lỗi phân tích AI'));
      }
    },
    signal
  );
}

export function streamReviewChat(
  payload: {
    conversation_id: string;
    prompt: string;
    quality: 'basic' | 'advanced';
  },
  handlers: {
    onRagLog?: (steps: RagStep[], streamId?: string) => void;
    onDelta?: (delta: string) => void;
    onFinal?: (data: { content: string; provider?: string; model?: string }) => void;
    onError?: (message: string) => void;
  },
  signal?: AbortSignal
): Promise<void> {
  return consumeSsePost(
    '/api/review/stream',
    payload,
    (event, data) => {
      const obj = (typeof data === 'object' && data !== null ? data : {}) as Record<string, unknown>;
      if (event === 'ragLog') {
        const meta = (obj.meta as Record<string, unknown>) || {};
        handlers.onRagLog?.((obj.steps as RagStep[]) || [], String(meta.stream_id || ''));
      } else if (event === 'content') {
        handlers.onDelta?.(String(obj.delta || ''));
      } else if (event === 'finalResponse') {
        handlers.onFinal?.({
          content: String(obj.content || ''),
          provider: obj.provider ? String(obj.provider) : undefined,
          model: obj.model ? String(obj.model) : undefined,
        });
      } else if (event === 'error') {
        handlers.onError?.(String(obj.message || 'Lỗi chat AI'));
      }
    },
    signal
  );
}
