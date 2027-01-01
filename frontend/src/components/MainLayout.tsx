import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { PanelLeftClose, PanelLeftOpen, Settings, Shield } from 'lucide-react';
import { AppShell, Avatar, Badge, Button, StatusPill, ThemeToggle, type NavItem } from '@mtdd/ui';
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
          {!adminMode && isAdminRole(user?.role) && (
            <Button
              variant="soft"
              size="sm"
              className="w-full justify-start gap-2"
              onClick={() => {
                window.open(getAdminDomainOrigin(), '_blank', 'noopener,noreferrer');
              }}
              title="Admin Dashboard"
            >
              <Shield className="h-4 w-4 shrink-0" />
              {!collapsed && <span>Admin Dashboard</span>}
            </Button>
          )}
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
          {user && (
            <button
              type="button"
              onClick={() => navigate('/cai-dat')}
              className="hidden sm:flex items-center gap-2 text-sm font-medium hover:underline cursor-pointer"
              title="Xem hồ sơ cá nhân"
            >
              <Avatar src={user.avatar_url || undefined} name={user.name} size="sm" />
              <span>{user.name}</span>
            </button>
          )}
          <ThemeToggle />
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              logout();
              navigate('/login', { replace: true });
            }}
          >
            Đăng xuất
          </Button>
        </div>
      }
    >
      {children}
    </AppShell>
  );
}
