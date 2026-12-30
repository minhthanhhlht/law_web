export function isAdminSubdomain(): boolean {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname.toLowerCase();
  const configuredAdminHost = (import.meta.env.VITE_ADMIN_HOST as string | undefined)?.toLowerCase();
  if (configuredAdminHost && host === configuredAdminHost) {
    return true;
  }
  return host.startsWith('admin.');
}

export function getMainDomainOrigin(): string {
  if (typeof window === 'undefined') return '/';
  const { protocol, hostname, port } = window.location;
  const mainHost = hostname.toLowerCase().startsWith('admin.')
    ? hostname.slice(6)
    : hostname;
  return `${protocol}//${mainHost}${port ? `:${port}` : ''}`;
}

export function getAdminDomainOrigin(): string {
  if (typeof window === 'undefined') return '/';
  const { protocol, hostname, port } = window.location;
  const configuredAdminHost = (import.meta.env.VITE_ADMIN_HOST as string | undefined)?.toLowerCase();
  const adminHost = configuredAdminHost
    ? configuredAdminHost
    : hostname.toLowerCase().startsWith('admin.')
    ? hostname
    : `admin.${hostname}`;
  return `${protocol}//${adminHost}${port ? `:${port}` : ''}`;
}
