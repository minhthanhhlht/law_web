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

export function getAdminLawsApi(): Promise<{ items: LawDocumentItem[] }> {
  return apiRequest<{ items: LawDocumentItem[] }>('/api/admin/laws');
}

export async function uploadAdminLawApi(payload: {
  ref: string;
  number: string;
  title: string;
  type?: string;
  agency?: string;
  eff_status: number;
  effective_from?: string;
  replaces_number?: string;
  content_text?: string;
  file?: File | null;
}): Promise<{ item: LawDocumentItem }> {
  if (payload.file) {
    const formData = new FormData();
    formData.append('file', payload.file);
    formData.append('ref', payload.ref);
    formData.append('number', payload.number);
    formData.append('title', payload.title);
    if (payload.type) formData.append('type', payload.type);
    if (payload.agency) formData.append('agency', payload.agency);
    formData.append('eff_status', String(payload.eff_status));
    if (payload.effective_from) formData.append('effective_from', payload.effective_from);
    if (payload.replaces_number) formData.append('replaces_number', payload.replaces_number);
    if (payload.content_text) formData.append('content_text', payload.content_text);

    const token = getAuthToken();
    const res = await fetch('/api/admin/laws/upload', {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      body: formData,
    });
    const data = (await res.json()) as { item: LawDocumentItem; error?: string };
    if (!res.ok) {
      throw new Error(data.error || 'Upload văn bản luật thất bại');
    }
    return data;
  }

  return apiRequest<{ item: LawDocumentItem }>('/api/admin/laws/upload', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
