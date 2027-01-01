import { apiRequest } from './client';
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
