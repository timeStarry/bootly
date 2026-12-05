import type { BootlyItem, NetworkMode } from '@/types/bootly';

const SAFE_PROTOCOLS = new Set(['http:', 'https:']);

/**
 * Validates that a URL uses an allowed http/https protocol (blocks javascript:, data:, file:).
 */
export function isSafeHttpUrl(rawUrl: string | null | undefined): boolean {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return SAFE_PROTOCOLS.has(parsed.protocol) && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

/**
 * Resolves the effective URL for a site based on current network mode (WAN vs LAN).
 */
export function resolveSiteUrl(item: BootlyItem, networkMode: NetworkMode): string {
  if (networkMode === 'lan' && item.lanUrl && isSafeHttpUrl(item.lanUrl)) {
    return item.lanUrl;
  }
  if (isSafeHttpUrl(item.url)) {
    return item.url;
  }
  if (item.lanUrl && isSafeHttpUrl(item.lanUrl)) {
    return item.lanUrl;
  }
  return '#';
}

/**
 * Returns the alternate URL (LAN when in WAN mode, WAN when in LAN mode) if distinct & valid.
 */
export function getAlternateUrl(
  item: BootlyItem,
  networkMode: NetworkMode,
): { label: string; url: string; mode: NetworkMode } | null {
  const hasWan = isSafeHttpUrl(item.url);
  const hasLan = Boolean(item.lanUrl && isSafeHttpUrl(item.lanUrl));
  if (!hasWan || !hasLan || item.url === item.lanUrl) {
    return null;
  }
  if (networkMode === 'wan') {
    return { label: '使用内网地址打开', url: item.lanUrl!, mode: 'lan' };
  }
  return { label: '使用外网地址打开', url: item.url, mode: 'wan' };
}

/**
 * Determines whether a subtle LAN micro-badge should be surfaced on the tile/card.
 */
export function shouldShowLanBadge(item: BootlyItem, networkMode: NetworkMode): boolean {
  if (item.lanOnly) return true;
  if (networkMode === 'lan' && Boolean(item.lanUrl && isSafeHttpUrl(item.lanUrl))) {
    return true;
  }
  return false;
}

/**
 * Extracts a clean display hostname from a URL (without www. prefix).
 */
export function extractHostname(rawUrl: string | null | undefined): string {
  if (!rawUrl) return '';
  try {
    const parsed = new URL(rawUrl);
    return parsed.host.replace(/^www\./i, '');
  } catch {
    return rawUrl;
  }
}

const SAFE_DATA_IMAGE_REGEX =
  /^data:image\/(png|jpeg|jpg|webp|gif|avif);base64,[A-Za-z0-9+/=]+$/i;

/**
 * Sanitizes and normalizes an image source URL.
 * Returns `''` unless `src` is:
 *  - a safe local `/uploads/...` path (no `..` traversal or backslashes),
 *  - a valid `http(s)://` URL, or
 *  - (only when `allowDataImage` is true) a safe raster `data:image/...;base64,...` URI.
 */
export function normalizeImageSrc(
  src: string | null | undefined,
  options?: { allowDataImage?: boolean },
): string {
  if (!src || typeof src !== 'string') return '';
  const trimmed = src.trim();
  if (!trimmed) return '';

  if (trimmed.startsWith('/uploads/')) {
    if (trimmed.includes('\\') || /[\x00-\x1f\x7f]/.test(trimmed)) return '';
    const collapsed = trimmed.replace(/\/{2,}/g, '/');
    const segments = collapsed.split('/').slice(2);
    if (
      segments.length === 0 ||
      segments.some((seg) => !seg || seg === '.' || seg === '..')
    ) {
      return '';
    }
    return collapsed;
  }

  if (options?.allowDataImage && SAFE_DATA_IMAGE_REGEX.test(trimmed)) {
    return trimmed;
  }

  if (isSafeHttpUrl(trimmed)) {
    return trimmed;
  }

  return '';
}
