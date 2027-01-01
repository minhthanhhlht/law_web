import { useState, type FormEvent } from 'react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Field,
  Input,
  PageHeader,
  ThemeToggle,
  useToast,
} from '@mtdd/ui';
import { Eye, EyeOff } from 'lucide-react';
import { updateMeApi } from '../api/authApi';
import { useAuth } from '../contexts/AuthContext';

export function SettingsPage() {
  const { user, updateUser } = useAuth();
  const toast = useToast();

  const [name, setName] = useState(user?.name || '');
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (trimmed.length < 2) {
      toast.error('Tên không hợp lệ', 'Tên hiển thị phải có ít nhất 2 ký tự.');
      return;
    }
    setSavingProfile(true);
    try {
      const res = await updateMeApi({ name: trimmed });
      updateUser(res.user);
      toast.success('Đã cập nhật hồ sơ', 'Tên hiển thị mới đã được lưu.');
    } catch (err) {
      toast.error('Lỗi cập nhật', err instanceof Error ? err.message : 'Thất bại');
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleChangePassword(e: FormEvent) {
    e.preventDefault();
    if (newPassword.length < 6) {
      toast.error('Mật khẩu quá ngắn', 'Mật khẩu mới phải có ít nhất 6 ký tự.');
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error('Không khớp mật khẩu', 'Xác nhận mật khẩu mới không trùng khớp.');
      return;
    }
    setSavingPassword(true);
    try {
      await updateMeApi({
        current_password: currentPassword,
        new_password: newPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      toast.success('Đã đổi mật khẩu', 'Mật khẩu mới đã được áp dụng cho tài khoản của bạn.');
    } catch (err) {
      toast.error('Lỗi đổi mật khẩu', err instanceof Error ? err.message : 'Thất bại');
    } finally {
      setSavingPassword(false);
    }
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <PageHeader
        title="Cài đặt tài khoản"
        description="Quản lý thông tin cá nhân, mật khẩu đăng nhập và giao diện hiển thị của bạn."
      />

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div>
              <CardTitle>Thông tin cá nhân</CardTitle>
              <CardDescription>Cập nhật tên hiển thị trên hệ thống</CardDescription>
            </div>
            {user && (
              <Badge tone={user.role === 'super' ? 'primary' : user.role === 'admin' ? 'info' : 'slate'}>
                Quyền: {user.role.toUpperCase()}
              </Badge>
            )}
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveProfile} className="space-y-4">
            <Field label="Email đăng nhập">
              <Input value={user?.email || ''} disabled />
            </Field>
            <Field label="Tên hiển thị" required>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nhập tên của bạn"
                required
              />
            </Field>
            <Button type="submit" loading={savingProfile}>
              Lưu thông tin
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-3">
            <div>
              <CardTitle>Đổi mật khẩu</CardTitle>
              <CardDescription>Bảo vệ tài khoản bằng mật khẩu từ 6 ký tự trở lên</CardDescription>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="gap-1.5"
              onClick={() => setShowPasswords((v) => !v)}
            >
              {showPasswords ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              <span>{showPasswords ? 'Ẩn' : 'Hiện'}</span>
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleChangePassword} className="space-y-4">
            <Field label="Mật khẩu hiện tại" required>
              <Input
                type={showPasswords ? 'text' : 'password'}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
              />
            </Field>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Mật khẩu mới" required>
                <Input
                  type={showPasswords ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                />
              </Field>
              <Field label="Xác nhận mật khẩu mới" required>
                <Input
                  type={showPasswords ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
              </Field>
            </div>
            <Button type="submit" loading={savingPassword}>
              Cập nhật mật khẩu
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Giao diện hiển thị</CardTitle>
          <CardDescription>Chuyển đổi chế độ Sáng / Tối theo sở thích cá nhân</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between">
            <span className="text-sm">Chế độ màu (Light / Dark)</span>
            <ThemeToggle />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
