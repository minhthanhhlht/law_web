import { Navigate } from 'react-router-dom';
import { Alert, Button, SkeletonCard } from '@mtdd/ui';
import { useAuth } from '../contexts/AuthContext';
import { isAdminRole, type UserRole } from '../types/auth';
import { getMainDomainOrigin } from '../utils/subdomain';

interface ProtectedRouteProps {
  children: React.ReactNode;
  requiredRole?: UserRole;
}

export function ProtectedRoute({ children, requiredRole }: ProtectedRouteProps) {
  const { user, loading, logout } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="w-full max-w-md">
          <SkeletonCard />
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  const hasPermission =
    !requiredRole ||
    (requiredRole === 'admin' ? isAdminRole(user.role) : user.role === requiredRole);

  if (!hasPermission) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="w-full max-w-md space-y-4">
          <Alert tone="danger" title="Không có quyền truy cập">
            Tài khoản <strong>{user.email}</strong> không có quyền Quản trị (Admin).
          </Alert>
          <div className="flex items-center gap-2 justify-end">
            <Button variant="secondary" onClick={() => (window.location.href = getMainDomainOrigin())}>
              Về trang người dùng
            </Button>
            <Button variant="ghost" onClick={logout}>
              Đăng xuất
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
