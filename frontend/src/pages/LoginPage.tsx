import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Field,
  Input,
  ThemeToggle,
  useToast,
} from '@mtdd/ui';
import { useAuth } from '../contexts/AuthContext';
import { isAdminRole } from '../types/auth';
import { isAdminSubdomain } from '../utils/subdomain';

export function LoginPage() {
  const { user, login, register, logout } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const adminMode = isAdminSubdomain();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (user) {
    if (adminMode && !isAdminRole(user.role)) {
      logout();
    } else {
      return <Navigate to={adminMode ? '/' : '/review'} replace />;
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const loggedUser =
        mode === 'login' || adminMode
          ? await login(email, password)
          : await register(name, email, password);

      if (adminMode && !isAdminRole(loggedUser.role)) {
        logout();
        throw new Error('Tài khoản của bạn không có quyền Quản trị (Admin).');
      }

      toast.success(
        mode === 'login' || adminMode ? 'Đăng nhập thành công' : 'Đăng ký thành công',
        `Xin chào ${loggedUser.name}`
      );
      navigate(adminMode ? '/' : '/review', { replace: true });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Có lỗi xảy ra';
      setError(message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen mtdd-grid-bg flex flex-col items-center justify-center p-4">
      <div className="fixed top-4 right-4">
        <ThemeToggle />
      </div>

      <div className="w-full max-w-md space-y-4">
        <div className="text-center space-y-1">
          <div className="flex items-center justify-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight">LAW_WEB</h1>
            {adminMode && <Badge tone="primary">ADMIN</Badge>}
          </div>
          <p className="text-sm opacity-75">
            {adminMode
              ? 'Cổng Quản trị Hệ thống & Cấu hình AI'
              : 'Nền tảng Rà soát & Phân tích Rủi ro Hợp đồng bằng AI'}
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>
              {adminMode
                ? 'Đăng nhập Quản trị viên'
                : mode === 'login'
                ? 'Đăng nhập hệ thống'
                : 'Tạo tài khoản mới'}
            </CardTitle>
            <CardDescription>
              {adminMode
                ? 'Chỉ dành cho tài khoản có quyền Admin.'
                : mode === 'login'
                ? 'Đăng nhập bằng tài khoản của bạn để rà soát hợp đồng.'
                : 'Đăng ký tài khoản để bắt đầu rà soát hợp đồng.'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <Alert tone="danger" title="Không thể xác thực">
                  {error}
                </Alert>
              )}

              {!adminMode && mode === 'register' && (
                <Field label="Họ và tên" htmlFor="name" required>
                  <Input
                    id="name"
                    type="text"
                    placeholder="Nguyễn Văn A"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </Field>
              )}

              <Field label="Email" htmlFor="email" required>
                <Input
                  id="email"
                  type="email"
                  placeholder="name@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </Field>

              <Field label="Mật khẩu" htmlFor="password" required>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Tối thiểu 6 ký tự"
                    className="pr-10"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    minLength={6}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                    title={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                    className="absolute inset-y-0 right-0 flex items-center px-3 opacity-60 hover:opacity-100 cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </Field>

              <Button type="submit" className="w-full" loading={submitting}>
                {mode === 'login' || adminMode ? 'Đăng nhập' : 'Đăng ký'}
              </Button>
            </form>

            {!adminMode && (
              <div className="mt-4 text-center text-sm">
                {mode === 'login' ? (
                  <button
                    type="button"
                    className="underline opacity-80 hover:opacity-100 cursor-pointer"
                    onClick={() => {
                      setMode('register');
                      setError(null);
                    }}
                  >
                    Chưa có tài khoản? Đăng ký ngay
                  </button>
                ) : (
                  <button
                    type="button"
                    className="underline opacity-80 hover:opacity-100 cursor-pointer"
                    onClick={() => {
                      setMode('login');
                      setError(null);
                    }}
                  >
                    Đã có tài khoản? Quay lại đăng nhập
                  </button>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
