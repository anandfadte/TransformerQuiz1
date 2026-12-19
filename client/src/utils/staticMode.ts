export function isStaticPagesMode(): boolean {
  if (import.meta.env.VITE_STATIC_PAGES === 'true') {
    return true;
  }
  if (typeof window !== 'undefined' && window.location.hostname.endsWith('github.io')) {
    return true;
  }
  return false;
}
