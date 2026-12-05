import { describe, expect, it } from 'vitest';
import type { BootlyItem } from '@/types/bootly';
import {
  extractHostname,
  getAlternateUrl,
  isSafeHttpUrl,
  normalizeImageSrc,
  resolveSiteUrl,
  shouldShowLanBadge,
} from '../url';

const dualSite: BootlyItem = {
  id: 'siyuan',
  groupId: 'quick-links',
  title: '思源笔记',
  url: 'https://siyuan.tsio.top',
  lanUrl: 'http://192.168.1.100:6806',
  lanOnly: false,
  icon: { type: 'image', value: '/uploads/a.png' },
  order: 0,
};

const lanOnlySite: BootlyItem = {
  id: 'esphome',
  groupId: 'quick-links',
  title: 'ESPHome(内网)',
  url: 'http://server:6052',
  lanUrl: 'http://server:6052',
  lanOnly: true,
  icon: { type: 'text', value: 'ESP' },
  order: 1,
};

const wanOnlySite: BootlyItem = {
  id: 'blog',
  groupId: 'quick-links',
  title: '博客',
  url: 'https://blog.tsio.top',
  lanUrl: null,
  lanOnly: false,
  icon: { type: 'image', value: '/uploads/blog.png' },
  order: 2,
};

describe('url helpers', () => {
  it('allows only http and https protocols', () => {
    expect(isSafeHttpUrl('https://nav.tsio.top')).toBe(true);
    expect(isSafeHttpUrl('http://192.168.1.100:6806')).toBe(true);
    expect(isSafeHttpUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeHttpUrl('data:text/html,hi')).toBe(false);
    expect(isSafeHttpUrl('file:///etc/passwd')).toBe(false);
    expect(isSafeHttpUrl('')).toBe(false);
  });

  it('resolves WAN vs LAN URLs accurately', () => {
    expect(resolveSiteUrl(dualSite, 'wan')).toBe('https://siyuan.tsio.top');
    expect(resolveSiteUrl(dualSite, 'lan')).toBe('http://192.168.1.100:6806');
    expect(resolveSiteUrl(wanOnlySite, 'lan')).toBe('https://blog.tsio.top');
    expect(resolveSiteUrl(lanOnlySite, 'wan')).toBe('http://server:6052');
  });

  it('exposes alternate URL only when WAN and LAN differ', () => {
    expect(getAlternateUrl(dualSite, 'wan')?.url).toBe('http://192.168.1.100:6806');
    expect(getAlternateUrl(dualSite, 'lan')?.url).toBe('https://siyuan.tsio.top');
    expect(getAlternateUrl(lanOnlySite, 'wan')).toBeNull();
    expect(getAlternateUrl(wanOnlySite, 'wan')).toBeNull();
  });

  it('computes LAN badge visibility cleanly', () => {
    expect(shouldShowLanBadge(lanOnlySite, 'wan')).toBe(true);
    expect(shouldShowLanBadge(dualSite, 'wan')).toBe(false);
    expect(shouldShowLanBadge(dualSite, 'lan')).toBe(true);
    expect(shouldShowLanBadge(wanOnlySite, 'lan')).toBe(false);
  });

  it('extracts clean hostnames and sanitizes image URLs strictly', () => {
    expect(extractHostname('https://www.bing.com/search?q=1')).toBe('bing.com');
    expect(extractHostname('http://192.168.1.100:6806/stage')).toBe('192.168.1.100:6806');

    expect(normalizeImageSrc('/uploads//2024//2/icon.ico')).toBe('/uploads/2024/2/icon.ico');
    expect(normalizeImageSrc('https://cdn.example.com/a.png')).toBe('https://cdn.example.com/a.png');

    // Reject path traversal, non-http schemes, and unpermitted data URIs
    expect(normalizeImageSrc('/uploads/../etc/passwd')).toBe('');
    expect(normalizeImageSrc('/uploads/2024\\evil.png')).toBe('');
    expect(normalizeImageSrc('javascript:alert(1)')).toBe('');
    expect(normalizeImageSrc('data:text/html,<script>alert(1)</script>')).toBe('');
    expect(normalizeImageSrc('data:image/svg+xml;base64,PHN2Zz4=')).toBe('');
    expect(normalizeImageSrc('data:image/png;base64,iVBORw0KGgo=')).toBe('');

    // Allow safe raster data URIs only when explicitly opted in
    expect(
      normalizeImageSrc('data:image/png;base64,iVBORw0KGgo=', { allowDataImage: true }),
    ).toBe('data:image/png;base64,iVBORw0KGgo=');
    expect(
      normalizeImageSrc('data:image/svg+xml;base64,PHN2Zz4=', { allowDataImage: true }),
    ).toBe('');
  });
});
