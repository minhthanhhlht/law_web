import { useEffect, useState, type FormEvent } from 'react';
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Dialog,
  Field,
  FileUpload,
  Input,
  PageHeader,
  Pagination,
  Progress,
  Select,
  StatCard,
  StatusPill,
  Switch,
  Table,
  TableBody,
  TableEmpty,
  TableHead,
  TableRow,
  TableTd,
  TableTh,
  Tabs,
  Textarea,
  usePagination,
  useToast,
} from '@mtdd/ui';
import {
  createAdminUserApi,
  fetchAiModelsApi,
  getAdminLawsApi,
  getAdminUsersApi,
  getAiSettingsApi,
  resetAdminUserPasswordApi,
  syncAdminLawsApi,
  testAiSettingApi,
  updateAdminUserApi,
  updateAiSettingApi,
  uploadAdminLawApi,
  type AiModelOption,
  type AiProviderConfig,
  type AiProviderName,
  type LawDocumentItem,
  type LawSyncProgress,
  type LawUploadProgress,
} from '../api/adminApi';
import { useAuth } from '../contexts/AuthContext';
import type { AuthUser, UserRole } from '../types/auth';

const PROVIDER_LABELS: Record<AiProviderName, string> = {
  gemini: 'Google Gemini',
  claude: 'Anthropic Claude',
  openai: 'OpenAI GPT',
};

export function AdminDashboardPage() {
  const { user: currentUser } = useAuth();
  const toast = useToast();
  const [tab, setTab] = useState('ai');

  const [aiItems, setAiItems] = useState<AiProviderConfig[]>([]);
  const [apiKeys, setApiKeys] = useState<Record<string, string>>({});
  const [providerModels, setProviderModels] = useState<Record<string, AiModelOption[]>>({});
  const [connStatus, setConnStatus] = useState<
    Record<string, { state: 'idle' | 'checking' | 'connected' | 'error'; detail?: string }>
  >({});
  const [savingProvider, setSavingProvider] = useState<string | null>(null);
  const [testingProvider, setTestingProvider] = useState<string | null>(null);

  const [users, setUsers] = useState<AuthUser[]>([]);
  const [createUserOpen, setCreateUserOpen] = useState(false);
  const [viewProfileUser, setViewProfileUser] = useState<AuthUser | null>(null);
  const [resetPasswordUser, setResetPasswordUser] = useState<AuthUser | null>(null);
  const [resetPasswordValue, setResetPasswordValue] = useState('');
  const [resettingPassword, setResettingPassword] = useState(false);
  const [newUserName, setNewUserName] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserPassword, setNewUserPassword] = useState('');
  const [newUserRole, setNewUserRole] = useState<UserRole>('user');
  const [creatingUser, setCreatingUser] = useState(false);

  const [laws, setLaws] = useState<LawDocumentItem[]>([]);
  const lawPagination = usePagination(laws, 10);

  const [lawRef, setLawRef] = useState('');
  const [lawNumber, setLawNumber] = useState('');
  const [lawTitle, setLawTitle] = useState('');
  const [lawType, setLawType] = useState('');
  const [lawAgency, setLawAgency] = useState('');
  const [lawStatus, setLawStatus] = useState('1');
  const [lawIssuedOn, setLawIssuedOn] = useState('');
  const [lawEffectiveFrom, setLawEffectiveFrom] = useState('');
  const [lawReplacesNumber, setLawReplacesNumber] = useState('');
  const [lawFiles, setLawFiles] = useState<File[]>([]);
  const [lawContent, setLawContent] = useState('');
  const [uploadingLaw, setUploadingLaw] = useState(false);
  const [lawProgress, setLawProgress] = useState<LawUploadProgress | null>(null);

  const [syncSource, setSyncSource] = useState<'chinhphu' | 'congbao' | 'vbpl'>('chinhphu');
  const [syncMode, setSyncMode] = useState<'latest' | 'url'>('latest');
  const [syncUrl, setSyncUrl] = useState('');
  const [syncKeyword, setSyncKeyword] = useState('');
  const [syncDocType, setSyncDocType] = useState('all');
  const [syncLimit, setSyncLimit] = useState('5');
  const [syncingLaws, setSyncingLaws] = useState(false);
  const [syncProgress, setSyncProgress] = useState<LawSyncProgress | null>(null);

  async function loadAll() {
    try {
      const [aiRes, usersRes, lawsRes] = await Promise.all([
        getAiSettingsApi(),
        getAdminUsersApi(),
        getAdminLawsApi(),
      ]);
      setAiItems(aiRes.items);
      setUsers(usersRes.items);
      setLaws(lawsRes.items);

      for (const item of aiRes.items) {
        if (item.has_api_key) {
          setConnStatus((prev) => ({
            ...prev,
            [item.provider]: { state: 'checking', detail: 'Đang kiểm tra kết nối...' },
          }));
          fetchAiModelsApi(item.provider)
            .then((mRes) => {
              if (mRes.items?.length) {
                setProviderModels((prev) => ({ ...prev, [item.provider]: mRes.items }));
              }
              setConnStatus((prev) => ({
                ...prev,
                [item.provider]: {
                  state: 'connected',
                  detail: `Đã kết nối (${mRes.items?.length || 0} model khả dụng)`,
                },
              }));
            })
            .catch((err) => {
              setConnStatus((prev) => ({
                ...prev,
                [item.provider]: {
                  state: 'error',
                  detail: err instanceof Error ? err.message : 'Lỗi kết nối API',
                },
              }));
            });
        } else {
          setConnStatus((prev) => ({
            ...prev,
            [item.provider]: { state: 'idle', detail: 'Chưa cấu hình API Key' },
          }));
        }
      }
    } catch (err) {
      toast.error('Lỗi tải dữ liệu Admin', err instanceof Error ? err.message : 'Thất bại');
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  function updateLocalAi(provider: AiProviderName, patch: Partial<AiProviderConfig>) {
    setAiItems((prev) =>
      prev.map((item) => {
        if (item.provider === provider) return { ...item, ...patch };
        if (patch.is_default) return { ...item, is_default: false };
        return item;
      })
    );
  }

  async function handleSaveProvider(item: AiProviderConfig) {
    setSavingProvider(item.provider);
    try {
      const res = await updateAiSettingApi(item.provider, {
        is_default: item.is_default,
        is_enabled: item.is_enabled,
        model_basic: item.model_basic,
        model_advanced: item.model_advanced,
        temperature: item.temperature,
        max_tokens: item.max_tokens,
        ...(apiKeys[item.provider]?.trim() ? { api_key: apiKeys[item.provider].trim() } : {}),
      });
      setAiItems((prev) => prev.map((p) => (p.provider === item.provider ? res.item : p)));
      setApiKeys((prev) => ({ ...prev, [item.provider]: '' }));
      window.dispatchEvent(new Event('law-web-ai-status-changed'));
      toast.success('Đã lưu cấu hình AI', `${PROVIDER_LABELS[item.provider]} đã được cập nhật.`);
    } catch (err) {
      toast.error('Lỗi lưu cấu hình', err instanceof Error ? err.message : 'Thất bại');
    } finally {
      setSavingProvider(null);
    }
  }

  async function handleTestProvider(provider: AiProviderName) {
    setTestingProvider(provider);
    setConnStatus((prev) => ({
      ...prev,
      [provider]: { state: 'checking', detail: 'Đang kiểm tra kết nối...' },
    }));
    try {
      const res = await testAiSettingApi(provider, apiKeys[provider]);
      if (res.models && res.models.length > 0) {
        setProviderModels((prev) => ({ ...prev, [provider]: res.models! }));
      }
      setConnStatus((prev) => ({
        ...prev,
        [provider]: {
          state: 'connected',
          detail: `Đã kết nối (${res.models?.length || 0} model khả dụng)`,
        },
      }));
      toast.success(
        'Kết nối thành công',
        `${PROVIDER_LABELS[provider]}: ${res.sample || 'OK'}${
          res.models?.length ? ` · Đã tải ${res.models.length} model` : ''
        }`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Kiểm tra lại API Key';
      setConnStatus((prev) => ({
        ...prev,
        [provider]: { state: 'error', detail: msg },
      }));
      toast.error('Kết nối thất bại', msg);
    } finally {
      setTestingProvider(null);
    }
  }

  async function handleChangeUserRole(u: AuthUser, nextRole: UserRole) {
    if (u.role === nextRole) return;
    try {
      const res = await updateAdminUserApi(u.id, { role: nextRole });
      setUsers((prev) => prev.map((x) => (x.id === u.id ? res.user : x)));
      toast.success('Đã cập nhật quyền', `${u.email} → ${nextRole.toUpperCase()}`);
    } catch (err) {
      toast.error('Lỗi cập nhật', err instanceof Error ? err.message : 'Thất bại');
    }
  }

  async function handleCreateUser(e: FormEvent) {
    e.preventDefault();
    setCreatingUser(true);
    try {
      const res = await createAdminUserApi({
        name: newUserName,
        email: newUserEmail,
        password: newUserPassword,
        role: newUserRole,
      });
      setUsers((prev) => [res.user, ...prev]);
      setCreateUserOpen(false);
      setNewUserName('');
      setNewUserEmail('');
      setNewUserPassword('');
      setNewUserRole('user');
      toast.success('Đã tạo tài khoản', `${res.user.email} (${res.user.role.toUpperCase()})`);
    } catch (err) {
      toast.error('Lỗi tạo tài khoản', err instanceof Error ? err.message : 'Thất bại');
    } finally {
      setCreatingUser(false);
    }
  }

  async function handleToggleUserActive(u: AuthUser) {
    try {
      const res = await updateAdminUserApi(u.id, { is_active: !u.is_active });
      setUsers((prev) => prev.map((x) => (x.id === u.id ? res.user : x)));
      toast.success('Đã cập nhật trạng thái', `${u.email}: ${res.user.is_active ? 'Hoạt động' : 'Đã khóa'}`);
    } catch (err) {
      toast.error('Lỗi cập nhật', err instanceof Error ? err.message : 'Thất bại');
    }
  }

  async function handleResetUserPassword(e: FormEvent) {
    e.preventDefault();
    if (!resetPasswordUser) return;
    setResettingPassword(true);
    try {
      await resetAdminUserPasswordApi(resetPasswordUser.id, resetPasswordValue);
      toast.success('Đã đặt lại mật khẩu', `Tài khoản ${resetPasswordUser.email} đã được cập nhật mật khẩu mới.`);
      setResetPasswordUser(null);
      setResetPasswordValue('');
    } catch (err) {
      toast.error('Lỗi đặt lại mật khẩu', err instanceof Error ? err.message : 'Thất bại');
    } finally {
      setResettingPassword(false);
    }
  }

  async function handleLawSubmit(e: FormEvent) {
    e.preventDefault();
    if (lawFiles.length === 0 && lawContent.trim().length < 10) {
      toast.error('Thiếu nội dung', 'Vui lòng tải lên file luật hoặc dán nội dung văn bản.');
      return;
    }
    setUploadingLaw(true);
    setLawProgress({ stage: 'uploading', percent: 5, message: 'Đang chuẩn bị dữ liệu nạp luật...' });
    try {
      const res = await uploadAdminLawApi(
        {
          ref: lawRef,
          number: lawNumber,
          title: lawTitle,
          type: lawType,
          agency: lawAgency,
          eff_status: Number(lawStatus),
          issued_on: lawIssuedOn || undefined,
          effective_from: lawEffectiveFrom || undefined,
          replaces_number: lawReplacesNumber || undefined,
          content_text: lawContent,
          file: lawFiles[0] || null,
        },
        (progress) => setLawProgress(progress)
      );
      setLawRef('');
      setLawNumber('');
      setLawTitle('');
      setLawType('');
      setLawAgency('');
      setLawIssuedOn('');
      setLawEffectiveFrom('');
      setLawReplacesNumber('');
      setLawFiles([]);
      setLawContent('');
      const lawsRes = await getAdminLawsApi();
      setLaws(lawsRes.items);
      toast.success(
        'Đã nạp văn bản luật',
        `${res.item.number ? `${res.item.number} — ` : ''}${res.item.title}`
      );
    } catch (err) {
      toast.error('Lỗi nạp luật', err instanceof Error ? err.message : 'Thất bại');
    } finally {
      setUploadingLaw(false);
      setTimeout(() => setLawProgress(null), 1200);
    }
  }

  async function handleSyncLaws(e: FormEvent) {
    e.preventDefault();
    setSyncingLaws(true);
    setSyncProgress({ stage: 'fetching', percent: 5, message: 'Đang kết nối tới cổng văn bản pháp luật...' });
    try {
      const res = await syncAdminLawsApi(
        {
          source: syncSource,
          mode: syncMode,
          url: syncUrl,
          keyword: syncKeyword,
          docType: syncDocType,
          limit: Number(syncLimit) || 5,
        },
        (p) => setSyncProgress(p)
      );
      const lawsRes = await getAdminLawsApi();
      setLaws(lawsRes.items);
      toast.success(
        'Đồng bộ Kho Luật hoàn tất',
        `Đã nạp/cập nhật ${res.syncedCount} văn bản${res.errorCount ? ` (${res.errorCount} lỗi)` : ''}.`
      );
    } catch (err) {
      toast.error('Lỗi đồng bộ Kho Luật', err instanceof Error ? err.message : 'Thất bại');
    } finally {
      setSyncingLaws(false);
      setTimeout(() => setSyncProgress(null), 1500);
    }
  }

  const enabledCount = aiItems.filter((i) => i.is_enabled).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admin Dashboard"
        description="Cấu hình Multi-AI Provider (Gemini, Claude, OpenAI), Kho văn bản pháp luật và Tài khoản người dùng."
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <StatCard
          label="AI Providers đang bật"
          value={`${enabledCount} / ${aiItems.length}`}
          delta="Gemini / Claude / OpenAI"
          deltaTone="positive"
        />
        <StatCard label="Văn bản trong Kho Luật" value={String(laws.length)} delta="Full-text RAG" deltaTone="neutral" />
        <StatCard label="Tổng tài khoản" value={String(users.length)} delta="RBAC Admin & User" deltaTone="neutral" />
      </div>

      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { value: 'ai', label: 'Cấu hình AI (Gemini / Claude / OpenAI)' },
          { value: 'laws', label: 'Kho Luật' },
          { value: 'users', label: 'Người dùng' },
        ]}
      />

      {tab === 'ai' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {aiItems.map((item) => (
            <Card key={item.provider}>
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <CardTitle>{PROVIDER_LABELS[item.provider]}</CardTitle>
                  <div className="flex items-center gap-1.5">
                    {item.is_default && <Badge tone="primary">Mặc định</Badge>}
                    {(() => {
                      if (!item.is_enabled) {
                        return <StatusPill tone="neutral">Đã tắt</StatusPill>;
                      }
                      const st = connStatus[item.provider];
                      if (st?.state === 'connected') {
                        return (
                          <StatusPill tone="green" pulse>
                            Đang kết nối
                          </StatusPill>
                        );
                      }
                      if (st?.state === 'checking') {
                        return (
                          <StatusPill tone="cyan" pulse>
                            Đang kiểm tra
                          </StatusPill>
                        );
                      }
                      if (st?.state === 'error') {
                        return <StatusPill tone="red">Lỗi kết nối</StatusPill>;
                      }
                      return (
                        <StatusPill tone={item.has_api_key ? 'amber' : 'neutral'}>
                          {item.has_api_key ? 'Chưa kiểm tra' : 'Chưa có Key'}
                        </StatusPill>
                      );
                    })()}
                  </div>
                </div>
                <CardDescription>
                  {connStatus[item.provider]?.detail || 'Mã hóa AES-256-GCM khi lưu DB'}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center justify-between">
                  <Switch
                    checked={item.is_enabled}
                    onChange={(checked) => updateLocalAi(item.provider, { is_enabled: checked })}
                    label="Kích hoạt"
                  />
                  <Switch
                    checked={item.is_default}
                    onChange={(checked) => updateLocalAi(item.provider, { is_default: checked })}
                    label="Mặc định"
                  />
                </div>

                <Field label="API Key (để trống nếu giữ nguyên)">
                  <Input
                    type="password"
                    placeholder={item.has_api_key ? '••••••••••••' : 'Nhập API Key mới'}
                    value={apiKeys[item.provider] || ''}
                    onChange={(e) =>
                      setApiKeys((prev) => ({ ...prev, [item.provider]: e.target.value }))
                    }
                  />
                </Field>

                <Field label="Model Cơ bản (Basic)">
                  {providerModels[item.provider]?.length ? (
                    <Select
                      searchable
                      searchPlaceholder="Tìm model..."
                      value={item.model_basic}
                      onChange={(val) => updateLocalAi(item.provider, { model_basic: val })}
                      options={
                        providerModels[item.provider].some((m) => m.value === item.model_basic)
                          ? providerModels[item.provider]
                          : [
                              { value: item.model_basic, label: item.model_basic },
                              ...providerModels[item.provider],
                            ]
                      }
                    />
                  ) : (
                    <Input
                      value={item.model_basic}
                      onChange={(e) => updateLocalAi(item.provider, { model_basic: e.target.value })}
                    />
                  )}
                </Field>

                <Field label="Model Nâng cao (Advanced)">
                  {providerModels[item.provider]?.length ? (
                    <Select
                      searchable
                      searchPlaceholder="Tìm model..."
                      value={item.model_advanced}
                      onChange={(val) => updateLocalAi(item.provider, { model_advanced: val })}
                      options={
                        providerModels[item.provider].some((m) => m.value === item.model_advanced)
                          ? providerModels[item.provider]
                          : [
                              { value: item.model_advanced, label: item.model_advanced },
                              ...providerModels[item.provider],
                            ]
                      }
                    />
                  ) : (
                    <Input
                      value={item.model_advanced}
                      onChange={(e) =>
                        updateLocalAi(item.provider, { model_advanced: e.target.value })
                      }
                    />
                  )}
                </Field>

                <div className="grid grid-cols-2 gap-2">
                  <Field label="Temperature">
                    <Input
                      type="number"
                      step="0.1"
                      min="0"
                      max="2"
                      value={String(item.temperature)}
                      onChange={(e) =>
                        updateLocalAi(item.provider, { temperature: Number(e.target.value) })
                      }
                    />
                  </Field>
                  <Field label="Max Tokens">
                    <Input
                      type="number"
                      step="512"
                      min="256"
                      value={String(item.max_tokens)}
                      onChange={(e) =>
                        updateLocalAi(item.provider, { max_tokens: Number(e.target.value) })
                      }
                    />
                  </Field>
                </div>

                <div className="flex items-center gap-2 pt-2">
                  <Button
                    className="flex-1"
                    loading={savingProvider === item.provider}
                    onClick={() => handleSaveProvider(item)}
                  >
                    Lưu cấu hình
                  </Button>
                  <Button
                    variant="secondary"
                    loading={testingProvider === item.provider}
                    onClick={() => handleTestProvider(item.provider)}
                  >
                    Test
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {tab === 'laws' && (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Đồng bộ tự động từ Cổng Pháp luật</CardTitle>
              <CardDescription>
                Tự động tải văn bản mới nhất hoặc theo link từ Cổng TTĐT Chính phủ (vanban.chinhphu.vn), Công báo (congbao.chinhphu.vn) và VBPL vào Kho Luật
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSyncLaws} className="space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <Field label="Nguồn văn bản">
                    <Select
                      value={syncSource}
                      onChange={(v) => setSyncSource(v as 'chinhphu' | 'congbao' | 'vbpl')}
                      options={[
                        { value: 'chinhphu', label: 'vanban.chinhphu.vn (Chính phủ)' },
                        { value: 'congbao', label: 'congbao.chinhphu.vn (Công báo)' },
                        { value: 'vbpl', label: 'vbpl.vn (Bộ Tư pháp)' },
                      ]}
                    />
                  </Field>
                  <Field label="Chế độ đồng bộ">
                    <Select
                      value={syncMode}
                      onChange={(v) => setSyncMode(v as 'latest' | 'url')}
                      options={[
                        { value: 'latest', label: 'Quét văn bản mới nhất / theo từ khóa' },
                        { value: 'url', label: 'Dán link văn bản trực tiếp' },
                      ]}
                    />
                  </Field>
                  <Field label="Số lượng tối đa">
                    <Select
                      value={syncLimit}
                      onChange={setSyncLimit}
                      disabled={syncMode === 'url'}
                      options={[
                        { value: '3', label: '3 văn bản' },
                        { value: '5', label: '5 văn bản' },
                        { value: '10', label: '10 văn bản' },
                        { value: '20', label: '20 văn bản' },
                      ]}
                    />
                  </Field>
                </div>

                {syncMode === 'url' ? (
                  <Field label="Link chi tiết văn bản (vanban.chinhphu.vn, congbao.chinhphu.vn hoặc vbpl.vn)">
                    <Input
                      required
                      placeholder="https://congbao.chinhphu.vn/van-ban/..."
                      value={syncUrl}
                      onChange={(e) => setSyncUrl(e.target.value)}
                    />
                  </Field>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <Field label="Từ khóa / Số hiệu lọc (tùy chọn)">
                      <Input
                        placeholder="vd: Luật, Nghị định, Thuế, Lao động..."
                        value={syncKeyword}
                        onChange={(e) => setSyncKeyword(e.target.value)}
                      />
                    </Field>
                    <Field label="Loại văn bản">
                      <Select
                        value={syncDocType}
                        onChange={setSyncDocType}
                        options={[
                          { value: 'all', label: 'Tất cả loại văn bản' },
                          { value: 'Luật', label: 'Luật / Bộ luật' },
                          { value: 'Nghị định', label: 'Nghị định' },
                          { value: 'Thông tư', label: 'Thông tư' },
                          { value: 'Quyết định', label: 'Quyết định' },
                          { value: 'Nghị quyết', label: 'Nghị quyết' },
                        ]}
                      />
                    </Field>
                  </div>
                )}

                {syncProgress && (
                  <div className="rounded-lg border border-blue-200 bg-blue-50/60 dark:border-blue-900/50 dark:bg-blue-950/30 p-3">
                    <Progress
                      value={syncProgress.percent}
                      max={100}
                      tone={syncProgress.stage === 'error' ? 'danger' : syncProgress.stage === 'done' ? 'success' : 'primary'}
                      size="sm"
                      label={syncProgress.message}
                      showValue
                    />
                  </div>
                )}

                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <span className="text-xs opacity-70">
                    vanban.chinhphu.vn &amp; congbao.chinhphu.vn hỗ trợ quét danh sách &amp; tải PDF/toàn văn tự động; vbpl.vn hiện có JS chống bot.
                  </span>
                  <Button type="submit" loading={syncingLaws} disabled={syncingLaws}>
                    {syncingLaws ? 'Đang đồng bộ...' : 'Bắt đầu đồng bộ'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Nạp văn bản pháp luật mới</CardTitle>
              <CardDescription>Kéo thả file (.doc, .docx, .pdf, .txt, .html) hoặc dán nội dung để tự động tách Điều/Khoản</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleLawSubmit} className="space-y-3">
                <FileUpload
                  files={lawFiles}
                  onChange={(nextFiles) => setLawFiles(nextFiles)}
                  accept=".doc,.docx,.pdf,.txt,.html,.htm"
                  maxSizeMb={100}
                  label="Kéo thả file văn bản luật tại đây"
                  hint="Hỗ trợ .docx, .pdf, .txt, .html (tối đa 100 MB) — bỏ trống các ô bên dưới để tự trích xuất"
                />
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Mã định danh (tự tạo nếu trống)">
                    <Input
                      placeholder="vd: 59-2020-qh14 (tùy chọn)"
                      value={lawRef}
                      onChange={(e) => setLawRef(e.target.value)}
                    />
                  </Field>
                  <Field label="Số hiệu văn bản (tự trích xuất nếu trống)">
                    <Input
                      placeholder="vd: 59/2020/QH14 (tùy chọn)"
                      value={lawNumber}
                      onChange={(e) => setLawNumber(e.target.value)}
                    />
                  </Field>
                </div>
                <Field label="Tên văn bản (tự trích xuất nếu trống)">
                  <Input
                    placeholder="Tự động trích xuất từ văn bản nếu bỏ trống"
                    value={lawTitle}
                    onChange={(e) => setLawTitle(e.target.value)}
                  />
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Loại văn bản">
                    <Select
                      value={lawType}
                      onChange={setLawType}
                      options={[
                        { value: '', label: 'Tự nhận diện từ văn bản' },
                        { value: 'Luật', label: 'Luật' },
                        { value: 'Bộ luật', label: 'Bộ luật' },
                        { value: 'Nghị định', label: 'Nghị định' },
                        { value: 'Thông tư', label: 'Thông tư' },
                        { value: 'Quyết định', label: 'Quyết định' },
                        { value: 'Nghị quyết', label: 'Nghị quyết' },
                      ]}
                    />
                  </Field>
                  <Field label="Cơ quan ban hành (tự trích xuất nếu trống)">
                    <Input
                      value={lawAgency}
                      onChange={(e) => setLawAgency(e.target.value)}
                      placeholder="Tự nhận diện nếu bỏ trống"
                    />
                  </Field>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-start">
                  <Field label="Trạng thái hiệu lực">
                    <Select
                      value={lawStatus}
                      onChange={setLawStatus}
                      options={[
                        { value: '1', label: 'Còn hiệu lực' },
                        { value: '0', label: 'Hết hiệu lực' },
                        { value: '2', label: 'Chưa có hiệu lực' },
                      ]}
                    />
                  </Field>
                  <Field label="Ngày ban hành" hint="Tự trích xuất nếu để trống">
                    <Input
                      type="date"
                      value={lawIssuedOn}
                      onChange={(e) => setLawIssuedOn(e.target.value)}
                    />
                  </Field>
                  <Field label="Ngày có hiệu lực" hint="Tự trích xuất nếu để trống">
                    <Input
                      type="date"
                      value={lawEffectiveFrom}
                      onChange={(e) => setLawEffectiveFrom(e.target.value)}
                    />
                  </Field>
                </div>
                <Field label="Thay thế văn bản số hiệu (tùy chọn)">
                  <Input
                    placeholder="vd: 68/2014/QH13"
                    value={lawReplacesNumber}
                    onChange={(e) => setLawReplacesNumber(e.target.value)}
                  />
                </Field>
                <Field label="Hoặc dán nội dung văn bản (tùy chọn nếu đã tải file)">
                  <Textarea
                    rows={4}
                    placeholder="Điều 1. Phạm vi điều chỉnh..."
                    value={lawContent}
                    onChange={(e) => setLawContent(e.target.value)}
                  />
                </Field>
                {lawProgress && (
                  <div className="rounded-lg border border-blue-200 bg-blue-50/60 dark:border-blue-900/50 dark:bg-blue-950/30 p-3 space-y-2">
                    <Progress
                      value={lawProgress.percent}
                      max={100}
                      tone={lawProgress.stage === 'error' ? 'danger' : lawProgress.stage === 'done' ? 'success' : 'primary'}
                      size="sm"
                      label={lawProgress.message}
                      showValue
                    />
                  </div>
                )}
                <Button type="submit" loading={uploadingLaw} disabled={uploadingLaw}>
                  {uploadingLaw ? 'Đang nạp vào Kho Luật...' : 'Nạp vào Kho Luật'}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="flex flex-col h-full">
            <CardHeader>
              <CardTitle>Danh sách văn bản ({laws.length})</CardTitle>
              <CardDescription>Kho dữ liệu pháp luật phục vụ tra cứu RAG</CardDescription>
            </CardHeader>
            <CardContent className="flex-1 flex flex-col gap-3 min-h-0">
              <div className="space-y-2 flex-1 min-h-[520px] max-h-[820px] overflow-y-auto pr-1">
                {lawPagination.pagedItems.map((law) => (
                  <div key={law.id} className="rounded-lg border p-3 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-medium text-sm truncate">{law.title}</div>
                      <div className="text-xs opacity-70">{law.number} · {law.agency}</div>
                    </div>
                    <Badge tone={law.eff_status === 1 ? 'success' : law.eff_status === 0 ? 'danger' : 'warning'}>
                      {law.eff_status === 1 ? 'Còn hiệu lực' : law.eff_status === 0 ? 'Hết hiệu lực' : 'Sắp hiệu lực'}
                    </Badge>
                  </div>
                ))}
              </div>
              {laws.length > 0 && (
                <Pagination
                  page={lawPagination.page}
                  totalPages={lawPagination.totalPages}
                  totalItems={lawPagination.totalItems}
                  pageSize={lawPagination.pageSize}
                  pageSizeOptions={[10, 20, 50]}
                  onPageSizeChange={lawPagination.setPageSize}
                  onChange={lawPagination.setPage}
                />
              )}
            </CardContent>
          </Card>
        </div>
        </div>
      )}

      {tab === 'users' && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div>
                <CardTitle>Quản lý tài khoản ({users.length})</CardTitle>
                <CardDescription>
                  Phân cấp: Super &gt; Admin &gt; User. Tài khoản dưới cấp Super không thể chỉnh sửa tài khoản Super và không thể tự hạ quyền chính mình.
                </CardDescription>
              </div>
              <Button onClick={() => setCreateUserOpen(true)}>+ Thêm tài khoản</Button>
            </div>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHead>
                <TableRow>
                  <TableTh>Tài khoản</TableTh>
                  <TableTh>Vai trò</TableTh>
                  <TableTh>Trạng thái</TableTh>
                  <TableTh className="text-right">Thao tác</TableTh>
                </TableRow>
              </TableHead>
              <TableBody>
                {users.length === 0 ? (
                  <TableEmpty colSpan={4} message="Chưa có tài khoản nào" />
                ) : (
                  users.map((u) => {
                    const isSelf = u.id === currentUser?.id;
                    const isProtectedSuper = u.role === 'super' && currentUser?.role !== 'super';
                    const canEdit = !isSelf && !isProtectedSuper;
                    const roleOptions =
                      currentUser?.role === 'super'
                        ? [
                            { value: 'super', label: 'SUPER' },
                            { value: 'admin', label: 'ADMIN' },
                            { value: 'user', label: 'USER' },
                          ]
                        : [
                            { value: 'admin', label: 'ADMIN' },
                            { value: 'user', label: 'USER' },
                          ];

                    return (
                      <TableRow key={u.id}>
                        <TableTd>
                          <div className="flex items-center gap-3 min-w-[220px]">
                            <Avatar src={u.avatar_url || undefined} name={u.name} size="sm" />
                            <div className="min-w-0">
                              <div className="font-medium text-sm truncate">{u.name}</div>
                              <div className="text-xs opacity-65 truncate">{u.email}</div>
                              {currentUser?.role === 'super' &&
                                (u.position || u.company || u.phone) && (
                                  <div className="text-[11px] opacity-55 truncate mt-0.5">
                                    {[u.position, u.company, u.phone].filter(Boolean).join(' · ')}
                                  </div>
                                )}
                            </div>
                          </div>
                        </TableTd>
                        <TableTd>
                          <Badge
                            tone={
                              u.role === 'super'
                                ? 'primary'
                                : u.role === 'admin'
                                ? 'info'
                                : 'slate'
                            }
                          >
                            {u.role.toUpperCase()}
                          </Badge>
                        </TableTd>
                        <TableTd>
                          <Badge tone={u.is_active ? 'success' : 'danger'}>
                            {u.is_active ? 'Đang hoạt động' : 'Đã khóa'}
                          </Badge>
                        </TableTd>
                        <TableTd>
                          <div className="flex items-center justify-end gap-2">
                            {currentUser?.role === 'super' && (
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => setViewProfileUser(u)}
                              >
                                Xem Profile
                              </Button>
                            )}
                            {isSelf ? (
                              <Badge tone="slate">Tài khoản hiện tại</Badge>
                            ) : isProtectedSuper ? (
                              <Badge tone="primary">Super được bảo vệ</Badge>
                            ) : (
                              <>
                                <div className="w-28">
                                  <Select
                                    value={u.role}
                                    disabled={!canEdit}
                                    onChange={(val) => handleChangeUserRole(u, val as UserRole)}
                                    options={roleOptions}
                                  />
                                </div>
                                <Button
                                  size="sm"
                                  variant="soft"
                                  disabled={!canEdit}
                                  onClick={() => {
                                    setResetPasswordUser(u);
                                    setResetPasswordValue('');
                                  }}
                                >
                                  Đặt lại MK
                                </Button>
                                <Button
                                  size="sm"
                                  variant={u.is_active ? 'danger' : 'soft'}
                                  disabled={!canEdit}
                                  onClick={() => handleToggleUserActive(u)}
                                >
                                  {u.is_active ? 'Khóa' : 'Mở khóa'}
                                </Button>
                              </>
                            )}
                          </div>
                        </TableTd>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <Dialog
        open={createUserOpen}
        onClose={() => setCreateUserOpen(false)}
        title="Thêm tài khoản mới"
        description="Tạo tài khoản User, Admin hoặc Super (tùy theo cấp quyền của bạn)"
        size="sm"
      >
        <form onSubmit={handleCreateUser} className="space-y-3">
          <Field label="Họ và tên" required>
            <Input
              placeholder="Nguyễn Văn A"
              value={newUserName}
              onChange={(e) => setNewUserName(e.target.value)}
              required
              minLength={2}
            />
          </Field>
          <Field label="Email" required>
            <Input
              type="email"
              placeholder="user@company.com"
              value={newUserEmail}
              onChange={(e) => setNewUserEmail(e.target.value)}
              required
            />
          </Field>
          <Field label="Mật khẩu" required>
            <Input
              type="password"
              placeholder="Tối thiểu 6 ký tự"
              value={newUserPassword}
              onChange={(e) => setNewUserPassword(e.target.value)}
              required
              minLength={6}
            />
          </Field>
          <Field label="Quyền tài khoản">
            <Select
              value={newUserRole}
              onChange={(val) => setNewUserRole(val as UserRole)}
              options={
                currentUser?.role === 'super'
                  ? [
                      { value: 'user', label: 'USER' },
                      { value: 'admin', label: 'ADMIN' },
                      { value: 'super', label: 'SUPER' },
                    ]
                  : [
                      { value: 'user', label: 'USER' },
                      { value: 'admin', label: 'ADMIN' },
                    ]
              }
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setCreateUserOpen(false)}>
              Hủy
            </Button>
            <Button type="submit" loading={creatingUser}>
              Tạo tài khoản
            </Button>
          </div>
        </form>
      </Dialog>

      <Dialog
        open={Boolean(viewProfileUser)}
        onClose={() => setViewProfileUser(null)}
        title="Hồ sơ chi tiết tài khoản"
        description={viewProfileUser ? `${viewProfileUser.name} (${viewProfileUser.email})` : ''}
        size="md"
      >
        {viewProfileUser && (
          <div className="space-y-4 text-sm">
            <div className="flex items-center gap-4 pb-3 border-b border-zinc-200 dark:border-zinc-800">
              <Avatar
                src={viewProfileUser.avatar_url || undefined}
                name={viewProfileUser.name}
                size="lg"
              />
              <div className="space-y-1">
                <div className="font-semibold text-base">{viewProfileUser.name}</div>
                <div className="text-xs opacity-75">{viewProfileUser.email}</div>
                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  <Badge
                    tone={
                      viewProfileUser.role === 'super'
                        ? 'primary'
                        : viewProfileUser.role === 'admin'
                        ? 'info'
                        : 'slate'
                    }
                  >
                    {viewProfileUser.role.toUpperCase()}
                  </Badge>
                  <Badge tone={viewProfileUser.is_active ? 'success' : 'danger'}>
                    {viewProfileUser.is_active ? 'Đang hoạt động' : 'Đã khóa'}
                  </Badge>
                  {viewProfileUser.is_premium && <Badge tone="warning">Premium</Badge>}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="rounded-lg border border-zinc-200/80 dark:border-zinc-800 p-2.5">
                <div className="opacity-60">Số điện thoại</div>
                <div className="font-medium text-sm mt-0.5">
                  {viewProfileUser.phone || 'Chưa cập nhật'}
                </div>
              </div>
              <div className="rounded-lg border border-zinc-200/80 dark:border-zinc-800 p-2.5">
                <div className="opacity-60">Ngày tham gia</div>
                <div className="font-medium text-sm mt-0.5">
                  {new Date(viewProfileUser.created_at).toLocaleString('vi-VN')}
                </div>
              </div>
              <div className="rounded-lg border border-zinc-200/80 dark:border-zinc-800 p-2.5">
                <div className="opacity-60">Công ty / Tổ chức</div>
                <div className="font-medium text-sm mt-0.5">
                  {viewProfileUser.company || 'Chưa cập nhật'}
                </div>
              </div>
              <div className="rounded-lg border border-zinc-200/80 dark:border-zinc-800 p-2.5">
                <div className="opacity-60">Chức vụ</div>
                <div className="font-medium text-sm mt-0.5">
                  {viewProfileUser.position || 'Chưa cập nhật'}
                </div>
              </div>
            </div>

            <div className="rounded-lg border border-zinc-200/80 dark:border-zinc-800 p-2.5 text-xs">
              <div className="opacity-60">Giới thiệu / Ghi chú</div>
              <div className="mt-1 whitespace-pre-wrap text-sm">
                {viewProfileUser.bio || 'Chưa cập nhật'}
              </div>
            </div>
          </div>
        )}
      </Dialog>

      <Dialog
        open={Boolean(resetPasswordUser)}
        onClose={() => {
          setResetPasswordUser(null);
          setResetPasswordValue('');
        }}
        title="Đặt lại mật khẩu tài khoản"
        description={
          resetPasswordUser ? `${resetPasswordUser.name} (${resetPasswordUser.email})` : ''
        }
        size="sm"
      >
        <form onSubmit={handleResetUserPassword} className="space-y-3">
          <Field label="Mật khẩu mới" required>
            <Input
              type="password"
              placeholder="Tối thiểu 6 ký tự"
              value={resetPasswordValue}
              onChange={(e) => setResetPasswordValue(e.target.value)}
              required
              minLength={6}
              maxLength={100}
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setResetPasswordUser(null);
                setResetPasswordValue('');
              }}
            >
              Hủy
            </Button>
            <Button type="submit" loading={resettingPassword}>
              Xác nhận đặt lại
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
