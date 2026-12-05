import { describe, expect, it } from 'vitest';
import type { BootlyGroup, BootlyItem, SearchEngine } from '@/types/bootly';
import { buildSearchUrl, searchSites } from '../search';

const GROUPS: BootlyGroup[] = [
  { id: 'quick-links', title: '快速链接', icon: 'zap', order: 0 },
  { id: 'online-tools', title: '在线工具', icon: 'wrench', order: 1 },
  { id: 'learning', title: '课程与练习', icon: 'graduation-cap', order: 2 },
];

const ITEMS: BootlyItem[] = [
  {
    id: 'siyuan',
    groupId: 'quick-links',
    title: '思源笔记',
    url: 'https://siyuan.tsio.top',
    lanUrl: 'http://192.168.1.100:6806',
    description: '自部署思源笔记知识库',
    icon: { type: 'image', value: '/uploads/siyuan.png' },
    tags: ['notes', 'self-hosted'],
    order: 0,
  },
  {
    id: 'uptime-kuma',
    groupId: 'quick-links',
    title: 'Uptime Kuma',
    url: 'https://uptime.tsio.top',
    description: '服务可用性监控面板',
    icon: { type: 'image', value: '/uploads/uptime.png' },
    tags: ['monitor', 'status'],
    order: 1,
  },
  {
    id: 'esphome',
    groupId: 'quick-links',
    title: 'ESPHome(内网)',
    url: 'http://server:6052',
    lanUrl: 'http://server:6052',
    lanOnly: true,
    description: '智能家居固件编译',
    icon: { type: 'text', value: 'ESP' },
    tags: ['iot', 'lan'],
    order: 2,
  },
  {
    id: 'iconify',
    groupId: 'online-tools',
    title: 'Iconify',
    url: 'https://icon-sets.iconify.design',
    description: '开源矢量图标集合检索',
    icon: { type: 'iconify', value: 'line-md:iconify1' },
    tags: ['icons', 'svg'],
    order: 0,
  },
  {
    id: 'leetcode',
    groupId: 'learning',
    title: '力扣 LeetCode',
    url: 'https://leetcode.cn',
    description: '算法面试刷题平台',
    icon: { type: 'image', value: '/uploads/lc.ico' },
    tags: ['algorithm', 'oj'],
    order: 0,
  },
];

describe('searchSites', () => {
  it('returns empty array for blank query', () => {
    expect(searchSites(ITEMS, GROUPS, '   ')).toEqual([]);
  });

  it('ranks title matches above description and group matches', () => {
    const matches = searchSites(ITEMS, GROUPS, '思源');
    expect(matches.length).toBe(1);
    expect(matches[0]?.item.id).toBe('siyuan');
    expect(matches[0]?.groupTitle).toBe('快速链接');
  });

  it('matches tags, LAN URLs, hostnames, and group titles', () => {
    expect(searchSites(ITEMS, GROUPS, '192.168.1.100')[0]?.item.id).toBe('siyuan');
    expect(searchSites(ITEMS, GROUPS, 'svg')[0]?.item.id).toBe('iconify');
    expect(searchSites(ITEMS, GROUPS, 'leetcode.cn')[0]?.item.id).toBe('leetcode');
    expect(searchSites(ITEMS, GROUPS, '课程与练习')[0]?.item.id).toBe('leetcode');
  });

  it('supports multi-token queries across fields', () => {
    const matches = searchSites(ITEMS, GROUPS, '快速 监控');
    expect(matches).toHaveLength(1);
    expect(matches[0]?.item.id).toBe('uptime-kuma');
  });

  it('supports fuzzy latin subsequence queries', () => {
    const matches = searchSites(ITEMS, GROUPS, 'upkm');
    expect(matches.some((m) => m.item.id === 'uptime-kuma')).toBe(true);
  });

  it('respects the optional limit argument', () => {
    const matches = searchSites(ITEMS, GROUPS, 'tsio', 1);
    expect(matches).toHaveLength(1);
  });
});

describe('buildSearchUrl', () => {
  const bing: SearchEngine = {
    id: 'bing',
    title: 'Bing',
    urlTemplate: 'https://www.bing.com/search?q=%s',
  };

  it('encodes queries safely into %s placeholder', () => {
    expect(buildSearchUrl(bing, 'optic lens 02 光溯')).toBe(
      'https://www.bing.com/search?q=optic%20lens%2002%20%E5%85%89%E6%BA%AF',
    );
  });

  it('returns null for empty queries or unsafe/invalid templates', () => {
    expect(buildSearchUrl(bing, '   ')).toBeNull();
    expect(
      buildSearchUrl({ id: 'bad', title: 'Bad', urlTemplate: 'javascript:alert(%s)' }, 'x'),
    ).toBeNull();
    expect(
      buildSearchUrl({ id: 'bad2', title: 'Bad2', urlTemplate: 'https://example.com/' }, 'x'),
    ).toBeNull();
  });
});
