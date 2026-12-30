export type UserRole = 'super' | 'admin' | 'user';

export function isAdminRole(role?: UserRole | null): boolean {
  return role === 'super' || role === 'admin';
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  is_active: boolean;
  is_premium: boolean;
  balance_xu: number;
  created_at: string;
}

export interface AuthResponse {
  user: AuthUser;
  token: string;
}
