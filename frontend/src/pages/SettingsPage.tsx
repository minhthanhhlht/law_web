import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Avatar,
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
  Textarea,
  ThemeToggle,
  useToast,
} from '@mtdd/ui';
import { Camera, Eye, EyeOff } from 'lucide-react';
import { updateMeApi, uploadAvatarApi } from '../api/authApi';
import { useAuth } from '../contexts/AuthContext';

export function SettingsPage() {
  const { user, updateUser } = useAuth();
  const toast = useToast();

  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [company, setCompany] = useState(user?.company || '');
  const [position, setPosition] = useState(user?.position || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (user) {
      setName(user.name || '');
      setPhone(user.phone || '');
      setCompany(user.company || '');
      setPosition(user.position || '');
      setBio(user.bio || '');
    }
  }, [user]);

  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (trimmed.length < 2) {
      toast.error('Tên không hợp lệ', 'Tên hiển thị phải có ít nhất 2 ký tự.');
      return;
    }
    setSavingProfile(true);
    try {
      const res = await updateMeApi({
        name: trimmed,
        phone: phone.trim(),
        company: company.trim(),
        position: position.trim(),
        bio: bio.trim(),
      });
      updateUser(res.user);
      toast.success('Đã cập nhật hồ sơ', 'Thông tin cá nhân của bạn đã được lưu.');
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

  async function handleAvatarChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Ảnh quá lớn', 'Vui lòng chọn ảnh có dung lượng tối đa 5 MB.');
      return;
    }
    setUploadingAvatar(true);
    try {
      const res = await uploadAvatarApi(file);
      updateUser(res.user);
      toast.success('Đã cập nhật ảnh đại diện', 'Ảnh cá nhân mới đã được lưu.');
    } catch (err) {
      toast.error('Lỗi tải ảnh', err instanceof Error ? err.message : 'Thất bại');
    } finally {
      setUploadingAvatar(false);
    }
  }

  const joinedDate = user?.created_at
    ? new Date(user.created_at).toLocaleDateString('vi-VN')
    : '—';

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader
        title="Hồ sơ & Cài đặt tài khoản"
        description="Xem thông tin chi tiết tài khoản, cập nhật hồ sơ cá nhân, mật khẩu và giao diện."
      />

      {/* Tổng quan Profile */}
      <Card>
        <CardContent className="pt-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="flex flex-col items-center gap-2">
              <Avatar
                src={user?.avatar_url || undefined}
                name={user?.name || user?.email || 'U'}
                size="lg"
              />
              <input
                ref={avatarInputRef}
                type="file"
                accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={handleAvatarChange}
              />
              <Button
                type="button"
                size="sm"
                variant="soft"
                className="h-7 px-2.5 text-xs gap-1"
                loading={uploadingAvatar}
                onClick={() => avatarInputRef.current?.click()}
              >
                <Camera className="h-3.5 w-3.5" />
                <span>Đổi ảnh</span>
              </Button>
            </div>
            <div className="space-y-1">
              <div className="text-lg font-semibold">{user?.name}</div>
              <div className="text-sm opacity-75">{user?.email}</div>
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                {user && (
                  <Badge tone={user.role === 'super' ? 'primary' : user.role === 'admin' ? 'info' : 'slate'}>
                    Quyền: {user.role.toUpperCase()}
                  </Badge>
                )}
                <Badge tone={user?.is_active ? 'success' : 'danger'}>
                  {user?.is_active ? 'Đang hoạt động' : 'Đã khóa'}
                </Badge>
                {user?.is_premium && <Badge tone="warning">Premium</Badge>}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 text-xs border-l pl-4 border-zinc-200 dark:border-zinc-800">
            <div>
              <div className="opacity-60">Ngày tham gia</div>
              <div className="font-semibold text-sm mt-0.5">{joinedDate}</div>
            </div>
            <div>
              <div className="opacity-60">Đơn vị / Chức vụ</div>
              <div className="font-semibold text-sm mt-0.5">
                {[user?.position, user?.company].filter(Boolean).join(' · ') || 'Chưa cập nhật'}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Form Hồ sơ chi tiết */}
      <Card>
        <CardHeader>
          <CardTitle>Thông tin cá nhân chi tiết</CardTitle>
          <CardDescription>Cập nhật thông tin liên hệ và công tác của bạn</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Email đăng nhập">
                <Input value={user?.email || ''} disabled />
              </Field>
              <Field label="Tên hiển thị" required>
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Nhập họ và tên"
                  required
                />
              </Field>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Field label="Số điện thoại">
                <Input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="vd: 0912 345 678"
                />
              </Field>
              <Field label="Công ty / Tổ chức">
                <Input
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder="vd: Công ty Luật Alpha"
                />
              </Field>
              <Field label="Chức vụ">
                <Input
                  value={position}
                  onChange={(e) => setPosition(e.target.value)}
                  placeholder="vd: Chuyên viên pháp chế"
                />
              </Field>
            </div>
            <Field label="Giới thiệu / Ghi chú cá nhân">
              <Textarea
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Lĩnh vực phụ trách hoặc ghi chú ngắn..."
              />
            </Field>
            <Button
              type="submit"
              loading={savingProfile}
              className="!bg-blue-600 hover:!bg-blue-700 !text-white !border-blue-600"
            >
              Lưu hồ sơ
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Đổi mật khẩu */}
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

      {/* Giao diện */}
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
