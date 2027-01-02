import { apiRequest, getAuthToken } from './client';
import type { AuthUser, UserRole } from '../types/auth';

export type AiProviderName = 'gemini' | 'claude' | 'openai';

export interface AiProviderConfig {
  id: string;
  provider: AiProviderName;
  is_default: boolean;
  is_enabled: boolean;
  model_basic: string;
  model_advanced: string;
  has_api_key: boolean;
  temperature: number;
  max_tokens: number;
  updated_at: string;
}

export interface LawDocumentItem {
  id: string;
  ref: string;
  number: string;
  title: string;
  type: string;
  agency: string;
  eff_status: number;
  effective_from: string | null;
  created_at: string;
}

export function getAiSettingsApi(): Promise<{ items: AiProviderConfig[] }> {
  return apiRequest<{ items: AiProviderConfig[] }>('/api/admin/ai-settings');
}

export function updateAiSettingApi(
  provider: AiProviderName,
  payload: {
    is_default?: boolean;
    is_enabled?: boolean;
    model_basic?: string;
    model_advanced?: string;
    api_key?: string;
    temperature?: number;
    max_tokens?: number;
  }
): Promise<{ item: AiProviderConfig }> {
  return apiRequest<{ item: AiProviderConfig }>(`/api/admin/ai-settings/${provider}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export interface AiModelOption {
  value: string;
  label: string;
}

export function testAiSettingApi(
  provider: AiProviderName,
  apiKey?: string
): Promise<{ ok: boolean; provider: string; sample?: string; models?: AiModelOption[]; error?: string }> {
  return apiRequest<{
    ok: boolean;
    provider: string;
    sample?: string;
    models?: AiModelOption[];
    error?: string;
  }>(`/api/admin/ai-settings/${provider}/test`, {
    method: 'POST',
    body: JSON.stringify(apiKey?.trim() ? { api_key: apiKey.trim() } : {}),
  });
}

export function fetchAiModelsApi(
  provider: AiProviderName,
  apiKey?: string
): Promise<{ ok: boolean; items: AiModelOption[] }> {
  return apiRequest<{ ok: boolean; items: AiModelOption[] }>(
    `/api/admin/ai-settings/${provider}/models`,
    {
      method: 'POST',
      body: JSON.stringify(apiKey?.trim() ? { api_key: apiKey.trim() } : {}),
    }
  );
}

export function getAdminUsersApi(): Promise<{ items: AuthUser[] }> {
  return apiRequest<{ items: AuthUser[] }>('/api/admin/users');
}

export function createAdminUserApi(payload: {
  name: string;
  email: string;
  password: string;
  role: UserRole;
}): Promise<{ user: AuthUser }> {
  return apiRequest<{ user: AuthUser }>('/api/admin/users', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateAdminUserApi(
  id: string,
  payload: { role?: UserRole; is_active?: boolean }
): Promise<{ user: AuthUser }> {
  return apiRequest<{ user: AuthUser }>(`/api/admin/users/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function resetAdminUserPasswordApi(
  id: string,
  newPassword: string
): Promise<{ ok: boolean; id: string }> {
  return apiRequest<{ ok: boolean; id: string }>(`/api/admin/users/${id}/reset-password`, {
    method: 'POST',
    body: JSON.stringify({ new_password: newPassword }),
  });
}

export function getAdminLawsApi(): Promise<{ items: LawDocumentItem[] }> {
  return apiRequest<{ items: LawDocumentItem[] }>('/api/admin/laws');
}

export interface LawUploadProgress {
  stage: 'uploading' | 'extracting' | 'indexing' | 'done' | 'error';
  percent: number;
  message: string;
  current?: number;
  total?: number;
}

export async function uploadAdminLawApi(
  payload: {
    ref: string;
    number: string;
    title: string;
    type?: string;
    agency?: string;
    eff_status: number;
    issued_on?: string;
    effective_from?: string;
    replaces_number?: string;
    content_text?: string;
    file?: File | null;
  },
  onProgress?: (progress: LawUploadProgress) => void
): Promise<{ item: LawDocumentItem }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/admin/laws/upload?stream=1', true);

    const token = getAuthToken();
    if (token) {
      xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    }
    xhr.setRequestHeader('Accept', 'text/event-stream');

    let processedLen = 0;
    let buffer = '';
    let settled = false;
    let resultItem: LawDocumentItem | null = null;
    let streamError: string | null = null;

    const parseChunk = (text: string) => {
      buffer += text;
      const events = buffer.split('\n\n');
      buffer = events.pop() ?? '';
      for (const evt of events) {
        const line = evt
          .split('\n')
          .find((l) => l.startsWith('data: '));
        if (!line) continue;
        try {
          const data = JSON.parse(line.slice(6)) as LawUploadProgress & {
            item?: LawDocumentItem;
            error?: string;
          };
          if (data.stage === 'error') {
            streamError = data.error || 'Nạp văn bản luật thất bại';
            onProgress?.({ stage: 'error', percent: 0, message: streamError });
          } else {
            onProgress?.({
              stage: data.stage,
              percent: data.percent,
              message: data.message,
              current: data.current,
              total: data.total,
            });
            if (data.stage === 'done' && data.item) {
              resultItem = data.item;
            }
          }
        } catch {
          // ignore partial JSON
        }
      }
    };

    if (payload.file) {
      onProgress?.({ stage: 'uploading', percent: 5, message: 'Đang tải file lên máy chủ...' });
      xhr.upload.onprogress = (ev) => {
        if (ev.lengthComputable && ev.total > 0) {
          const pct = Math.min(30, Math.max(5, Math.round((ev.loaded / ev.total) * 30)));
          onProgress?.({
            stage: 'uploading',
            percent: pct,
            message: `Đang tải file lên máy chủ (${Math.round((ev.loaded / ev.total) * 100)}%)...`,
          });
        }
      };
    } else {
      onProgress?.({ stage: 'indexing', percent: 35, message: 'Đang gửi nội dung lên máy chủ...' });
    }

    xhr.onprogress = () => {
      const nextChunk = xhr.responseText.slice(processedLen);
      processedLen = xhr.responseText.length;
      if (nextChunk) parseChunk(nextChunk);
    };

    xhr.onload = () => {
      if (settled) return;
      const tail = xhr.responseText.slice(processedLen);
      if (tail) parseChunk(tail);
      if (buffer.trim()) parseChunk('\n\n');

      settled = true;
      if (streamError) {
        reject(new Error(streamError));
        return;
      }
      if (resultItem) {
        resolve({ item: resultItem });
        return;
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const json = JSON.parse(xhr.responseText) as { item?: LawDocumentItem; error?: string };
          if (json.item) {
            resolve({ item: json.item });
            return;
          }
        } catch {
          // fallthrough
        }
      }
      reject(new Error('Không nhận được kết quả nạp văn bản luật từ máy chủ.'));
    };

    xhr.onerror = () => {
      if (settled) return;
      settled = true;
      reject(new Error('Mất kết nối mạng khi nạp văn bản luật.'));
    };

    if (payload.file) {
      const formData = new FormData();
      formData.append('file', payload.file);
      formData.append('ref', payload.ref);
      formData.append('number', payload.number);
      formData.append('title', payload.title);
      if (payload.type) formData.append('type', payload.type);
      if (payload.agency) formData.append('agency', payload.agency);
      formData.append('eff_status', String(payload.eff_status));
      if (payload.issued_on) formData.append('issued_on', payload.issued_on);
      if (payload.effective_from) formData.append('effective_from', payload.effective_from);
      if (payload.replaces_number) formData.append('replaces_number', payload.replaces_number);
      if (payload.content_text) formData.append('content_text', payload.content_text);
      xhr.send(formData);
    } else {
      xhr.setRequestHeader('Content-Type', 'application/json');
      xhr.send(JSON.stringify(payload));
    }
  });
}

export interface LawSyncProgress {
  stage: 'fetching' | 'indexing' | 'done' | 'error';
  percent: number;
  message: string;
  current?: number;
  total?: number;
  syncedCount?: number;
  errorCount?: number;
  error?: string;
}

export async function syncAdminLawsApi(
  payload: {
    source: 'chinhphu' | 'congbao' | 'vbpl';
    mode: 'latest' | 'url';
    url?: string;
    keyword?: string;
    docType?: string;
    limit?: number;
  },
  onProgress?: (progress: LawSyncProgress) => void
): Promise<{ syncedCount: number; errorCount: number }> {
  const token = getAuthToken();
  const res = await fetch('/api/admin/laws/sync', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok || !res.body) {
    throw new Error(`Không thể kết nối đồng bộ (${res.status})`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let finalResult = { syncedCount: 0, errorCount: 0 };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const events = buffer.split('\n\n');
    buffer = events.pop() ?? '';

    for (const evt of events) {
      const line = evt.split('\n').find((l) => l.startsWith('data: '));
      if (!line) continue;
      const data = JSON.parse(line.slice(6)) as LawSyncProgress;
      onProgress?.(data);
      if (data.stage === 'error') {
        throw new Error(data.error || 'Đồng bộ Kho Luật thất bại');
      }
      if (data.stage === 'done') {
        finalResult = {
          syncedCount: data.syncedCount ?? 0,
          errorCount: data.errorCount ?? 0,
        };
      }
    }
  }

  return finalResult;
}

export interface AiUsageAnalytics {
  summary: {
    total_requests: number;
    total_prompt_tokens: number;
    total_completion_tokens: number;
    total_tokens: number;
    today_tokens: number;
    today_requests: number;
  };
  byModel: Array<{
    provider: string;
    model: string;
    requests: number;
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  }>;
  byFeature: Array<{
    feature: string;
    requests: number;
    total_tokens: number;
  }>;
  byDay: Array<{
    day: string;
    requests: number;
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  }>;
  logs: Array<{
    id: string;
    provider: string;
    model: string;
    feature: string;
    quality: string;
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
    estimated: boolean;
    created_at: string;
    user_email: string | null;
    user_name: string | null;
  }>;
  pagination: {
    page: number;
    pageSize: number;
    total: number;
  };
}

export function getAiUsageAnalyticsApi(params: {
  days?: number;
  provider?: string;
  page?: number;
  pageSize?: number;
}): Promise<AiUsageAnalytics> {
  const qs = new URLSearchParams();
  if (params.days) qs.set('days', String(params.days));
  if (params.provider) qs.set('provider', params.provider);
  if (params.page) qs.set('page', String(params.page));
  if (params.pageSize) qs.set('pageSize', String(params.pageSize));
  return apiRequest<AiUsageAnalytics>(`/api/admin/ai-usage?${qs.toString()}`);
}
