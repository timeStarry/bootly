import { describe, expect, it } from 'vitest';
import type { BootlyData, BootlyGroup, BootlyItem, UserPreferences } from '@/types/bootly';
import {
  DEFAULT_USER_PREFERENCES,
  mergeGroupOrder,
  resolveActiveGroupId,
  resolveDockItems,
  resolveEffectivePreferences,
} from '../preferences';
import { usePreferencesStore } from '@/store/usePreferencesStore';

const mockGroups: BootlyGroup[] = [
  { id: 'quick-links', title: '快速链接', order: 0 },
  { id: 'cloud', title: '网络/云服务', order: 1 },
  { id: 'tools', title: '在线工具', order: 2 },
];

const mockItems: BootlyItem[] = [
  { id: 'a', groupId: 'quick-links', title: 'A', url: 'https://a.example.com', icon: { type: 'svg', value: '/uploads/glyphs/a.svg' }, order: 0 },
  { id: 'b', groupId: 'quick-links', title: 'B', url: 'https://b.example.com', icon: { type: 'text', value: 'B' }, order: 1 },
  { id: 'c', groupId: 'cloud', title: 'C', url: 'https://c.example.com', icon: { type: 'text', value: 'C' }, order: 0 },
];

const mockData: BootlyData = {
  version: 1,
  meta: { title: 'Bootly', brand: '光溯星河' },
  appearance: {
    defaultViewMode: 'grid',
    defaultDensity: 'comfortable',
    themeTone: 'dark',
    clock: { show: true, showSeconds: true, format24h: true },
    wallpaper: { type: 'preset', value: 'observatory-slate', blur: 0, scrim: 0 },
    showDock: true,
    showNetworkToggle: true,
    openInNewTab: true,
  },
  search: {
    show: true,
    defaultEngineId: 'bing',
    openInNewTab: true,
    engines: [
      { id: 'bing', title: 'Bing', urlTemplate: 'https://www.bing.com/search?q=%s' },
      { id: 'google', title: 'Google', urlTemplate: 'https://www.google.com/search?q=%s' },
    ],
  },
  dock: ['a', 'b'],
  groups: mockGroups,
  items: mockItems,
};

describe('preferences merge & reset', () => {
  it('falls back to site defaults when user preferences are null', () => {
    const eff = resolveEffectivePreferences(DEFAULT_USER_PREFERENCES, mockData);
    expect(eff.viewMode).toBe('grid');
    expect(eff.density).toBe('comfortable');
    expect(eff.themeTone).toBe('dark');
    expect(eff.clockShowSeconds).toBe(true);
    expect(eff.defaultEngineId).toBe('bing');
    expect(eff.wallpaper.value).toBe('observatory-slate');
  });

  it('applies user overrides and guards against removed search engine IDs', () => {
    const custom: UserPreferences = {
      ...DEFAULT_USER_PREFERENCES,
      viewMode: 'card',
      density: 'compact',
      networkMode: 'lan',
      defaultEngineId: 'deleted-engine',
      clockShowSeconds: false,
    };
    const eff = resolveEffectivePreferences(custom, mockData);
    expect(eff.viewMode).toBe('card');
    expect(eff.density).toBe('compact');
    expect(eff.networkMode).toBe('lan');
    expect(eff.clockShowSeconds).toBe(false);
    expect(eff.defaultEngineId).toBe('bing');
  });

  it('merges locally reordered groups cleanly when server adds or removes groups', () => {
    const merged = mergeGroupOrder(mockGroups, ['tools', 'removed-group', 'quick-links']);
    expect(merged.map((g) => g.id)).toEqual(['tools', 'quick-links', 'cloud']);
  });

  it('resolves dock items from override or server default while dropping deleted items', () => {
    expect(resolveDockItems(mockItems, ['a', 'missing', 'b'], null).map((i) => i.id)).toEqual([
      'a',
      'b',
    ]);
    expect(resolveDockItems(mockItems, ['a', 'b'], ['c', 'a', 'c']).map((i) => i.id)).toEqual([
      'c',
      'a',
    ]);
  });

  it('resolves activeGroupId preserving "all" and falling back to first group', () => {
    expect(resolveActiveGroupId('all', mockGroups)).toBe('all');
    expect(resolveActiveGroupId('cloud', mockGroups)).toBe('cloud');
    expect(resolveActiveGroupId('deleted', mockGroups)).toBe('quick-links');
  });

  it('resets Zustand preferences store back to defaults cleanly', () => {
    const store = usePreferencesStore.getState();
    store.setViewMode('card');
    store.setDensity('spacious');
    store.setNetworkMode('lan');
    store.setGroupOrder(['tools', 'cloud', 'quick-links']);
    expect(usePreferencesStore.getState().viewMode).toBe('card');

    usePreferencesStore.getState().resetToDefaults();
    const after = usePreferencesStore.getState();
    expect(after.viewMode).toBeNull();
    expect(after.density).toBeNull();
    expect(after.networkMode).toBe('wan');
    expect(after.groupOrder).toBeNull();
  });
});
