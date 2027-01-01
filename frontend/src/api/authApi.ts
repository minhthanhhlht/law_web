import { apiRequest, getAuthToken } from './client';
import type { AuthResponse, AuthUser } from '../types/auth';

export function loginApi(payload: { email: string; password: string }): Promise<AuthResponse> {
  return apiRequest<AuthResponse>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function registerApi(payload: {
  email: string;
  password: string;
  name: string;
}): Promise<AuthResponse> {
  return apiRequest<AuthResponse>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchMeApi(): Promise<{ user: AuthUser }> {
  return apiRequest<{ user: AuthUser }>('/api/auth/me');
}

export function updateMeApi(payload: {
  name?: string;
  phone?: string;
  company?: string;
  position?: string;
  bio?: string;
  current_password?: string;
  new_password?: string;
}): Promise<{ user: AuthUser }> {
  return apiRequest<{ user: AuthUser }>('/api/auth/me', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function uploadAvatarApi(file: File): Promise<{ user: AuthUser }> {
  const formData = new FormData();
  formData.append('avatar', file);
  const token = getAuthToken();
  const res = await fetch('/api/auth/avatar', {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    body: formData,
  });
  const data = (await res.json()) as { user?: AuthUser; error?: string };
  if (!res.ok || !data.user) {
    throw new Error(data.error || 'Tải ảnh đại diện thất bại');
  }
  return { user: data.user };
}
