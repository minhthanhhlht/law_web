import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ChevronDown, LogOut, PanelLeftClose, PanelLeftOpen, Settings, Shield, User } from 'lucide-react';
import { AppShell, Avatar, Badge, Button, Dropdown, StatusPill, ThemeToggle, type DropdownItem, type NavItem } from '@mtdd/ui';
import { useAuth } from '../contexts/AuthContext';
import { isAdminRole } from '../types/auth';
import {
  getAdminDomainOrigin,
  getMainDomainOrigin,
  isAdminSubdomain,
} from '../utils/subdomain';

export function MainLayout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [aiStatus, setAiStatus] = useState<{
    provider: string;
    configured: boolean;
  } | null>(null);
  const adminMode = isAdminSubdomain();

  useEffect(() => {
    const refreshStatus = () => {
      fetch('/api/health')
        .then((r) => r.json())
        .then((data) => {
          setAiStatus(data?.ai ?? null);
        })
        .catch(() => {});
    };

    refreshStatus();
    window.addEventListener('law-web-ai-status-changed', refreshStatus);
    window.addEventListener('focus', refreshStatus);
    const timer = window.setInterval(refreshStatus, 15000);

    return () => {
      window.removeEventListener('law-web-ai-status-changed', refreshStatus);
      window.removeEventListener('focus', refreshStatus);
      window.clearInterval(timer);
    };
  }, [location.pathname]);

  const navItems: NavItem[] = adminMode
    ? [
        {
          id: 'open-user-app',
          label: 'Trang chủ',
          onClick: () => {
            window.open(getMainDomainOrigin(), '_blank', 'noopener,noreferrer');
          },
        },
        {
          id: 'admin',
          label: 'Admin Dashboard',
          badge: <Badge tone="primary">Admin</Badge>,
          active: location.pathname === '/' || location.pathname.startsWith('/admin'),
          onClick: () => navigate('/'),
        },
        {
          id: 'laws',
          label: 'Kho Luật',
          active: location.pathname.startsWith('/tra-cuu-van-ban'),
          onClick: () => navigate('/tra-cuu-van-ban'),
        },
        {
          id: 'token-usage',
          label: 'Phân tích Token',
          active: location.pathname.startsWith('/token-usage'),
          onClick: () => navigate('/token-usage'),
        },
      ]
    : [
        {
          id: 'chat',
          label: 'Hỏi đáp pháp lý',
          active: location.pathname === '/',
          onClick: () => navigate('/'),
        },
        {
          id: 'review',
          label: 'Rà soát hợp đồng',
          active:
            location.pathname.startsWith('/phan-tich-hop-dong') ||
            location.pathname.startsWith('/review'),
          onClick: () => navigate('/phan-tich-hop-dong'),
        },
        {
          id: 'laws',
          label: 'Tra cứu văn bản',
          active: location.pathname.startsWith('/tra-cuu-van-ban'),
          onClick: () => navigate('/tra-cuu-van-ban'),
        },
      ];

  return (
    <AppShell
      wide
      collapsed={collapsed}
      brand={
        <div className="flex items-center gap-2 font-bold tracking-tight">
          <span>{collapsed ? 'LW' : 'LAW_WEB'}</span>
          {!collapsed && (
            <Badge tone={adminMode ? 'primary' : 'info'}>
              {adminMode ? 'ADMIN' : 'AI'}
            </Badge>
          )}
        </div>
      }
      navItems={navItems}
      sidebarFooter={
        <div className="space-y-1">
          <Button
            variant={location.pathname.startsWith('/cai-dat') ? 'soft' : 'ghost'}
            size="sm"
            className="w-full justify-start gap-2"
            onClick={() => navigate('/cai-dat')}
            title="Hồ sơ & Cài đặt"
          >
            <Settings className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Cài đặt</span>}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="w-full justify-start gap-2"
            onClick={() => setCollapsed((prev) => !prev)}
            title={collapsed ? 'Mở rộng sidebar' : 'Thu gọn sidebar'}
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4 shrink-0" />
            ) : (
              <PanelLeftClose className="h-4 w-4 shrink-0" />
            )}
            {!collapsed && <span>Thu gọn sidebar</span>}
          </Button>
        </div>
      }
      topbarLeft={
        <div className="text-sm font-medium opacity-80">
          {location.pathname.startsWith('/cai-dat')
            ? 'Cài đặt tài khoản'
            : location.pathname.startsWith('/token-usage')
            ? 'Lưu trữ & Phân tích Token AI'
            : location.pathname.startsWith('/tra-cuu-van-ban')
            ? 'Tra cứu Văn bản Pháp luật'
            : location.pathname.startsWith('/phan-tich-hop-dong')
            ? 'Phân tích & Rà soát Hợp đồng'
            : adminMode
            ? 'Bảng điều khiển Quản trị'
            : 'Trợ lý Hỏi đáp Pháp lý AI'}
        </div>
      }
      topbarRight={
        <div className="flex items-center gap-3">
          {aiStatus ? (
            <StatusPill
              tone={aiStatus.configured ? 'green' : 'amber'}
              pulse={aiStatus.configured}
            >
              AI: {aiStatus.provider.toUpperCase()} {aiStatus.configured ? '· Sẵn sàng' : '· Chưa có Key'}
            </StatusPill>
          ) : (
            <StatusPill tone="neutral">AI: Đã tắt</StatusPill>
          )}
          <ThemeToggle />
          {user && (
            <Dropdown
              align="right"
              trigger={(triggerProps) => (
                <button
                  type="button"
                  {...triggerProps}
                  className="flex items-center gap-2 rounded-lg px-2 py-1 text-sm font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800/70 transition-colors cursor-pointer"
                  title="Tài khoản"
                >
                  <Avatar src={user.avatar_url || undefined} name={user.name} size="sm" />
                  <span className="hidden sm:inline max-w-[140px] truncate">{user.name}</span>
                  <ChevronDown className="h-3.5 w-3.5 opacity-60 shrink-0" />
                </button>
              )}
              items={
                [
                  {
                    id: 'profile',
                    label: 'Hồ sơ & Cài đặt',
                    icon: <User className="h-4 w-4" />,
                    onSelect: () => navigate('/cai-dat'),
                  },
                  ...(!adminMode && isAdminRole(user.role)
                    ? [
                        {
                          id: 'admin-dashboard',
                          label: 'Admin Dashboard',
                          icon: <Shield className="h-4 w-4" />,
                          onSelect: () => {
                            window.open(getAdminDomainOrigin(), '_blank', 'noopener,noreferrer');
                          },
                        },
                      ]
                    : []),
                  {
                    id: 'logout',
                    label: 'Đăng xuất',
                    icon: <LogOut className="h-4 w-4" />,
                    danger: true,
                    onSelect: () => {
                      logout();
                      navigate('/login', { replace: true });
                    },
                  },
                ] satisfies DropdownItem[]
              }
            />
          )}
        </div>
      }
    >
      {children}
    </AppShell>
  );
}
