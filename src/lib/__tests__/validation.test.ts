import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { validateAndNormalizeBootlyData } from '../validation';

describe('validateAndNormalizeBootlyData', () => {
  it('rejects null, non-v1, or structurally broken payloads', () => {
    expect(validateAndNormalizeBootlyData(null)).toBeNull();
    expect(validateAndNormalizeBootlyData({ version: 2, groups: [], items: [] })).toBeNull();
    expect(validateAndNormalizeBootlyData({ version: 1 })).toBeNull();
  });

  it('normalizes partial v1 documents with Lumen Matrix defaults, svg icon type, and drops orphaned references', () => {
    const normalized = validateAndNormalizeBootlyData({
      version: 1,
      groups: [
        { id: 'all', title: 'Illegal Reserved', order: 0 },
        { id: 'dev', title: '开发', order: 1 },
      ],
      items: [
        {
          id: 'gh',
          groupId: 'dev',
          title: 'GitHub',
          url: 'https://github.com',
          icon: { type: 'svg', value: '/uploads/glyphs/github.svg', color: '#a78bfa', bg: null },
          order: 0,
        },
        {
          id: 'orphan',
          groupId: 'nonexistent',
          title: 'Orphan',
          url: 'https://example.com',
          icon: { type: 'text', value: 'O' },
          order: 1,
        },
      ],
      dock: ['gh', 'orphan', 'gh'],
      search: {
        show: true,
        defaultEngineId: 'evil',
        openInNewTab: true,
        engines: [
          { id: 'evil', title: 'Evil', urlTemplate: 'javascript:alert(%s)' },
          { id: 'good', title: 'Good', urlTemplate: 'https://example.com/search?q=%s' },
        ],
      },
    });

    expect(normalized).not.toBeNull();
    expect(normalized!.groups.map((g) => g.id)).toEqual(['dev']);
    expect(normalized!.items.map((i) => i.id)).toEqual(['gh']);
    expect(normalized!.items[0]!.icon.type).toBe('svg');
    expect(normalized!.items[0]!.icon.value).toBe('/uploads/glyphs/github.svg');
    expect(normalized!.items[0]!.icon.color).toBe('#a78bfa');
    expect(normalized!.dock).toEqual(['gh']);
    expect(normalized!.appearance.wallpaper.value).toBe('observatory-slate');
    expect(normalized!.search.engines.map((e) => e.id)).toEqual(['good']);
    expect(normalized!.search.defaultEngineId).toBe('good');
  });

  it('silently migrates legacy preset IDs in bootly.json to canonical Lumen Matrix presets', () => {
    const normalized = validateAndNormalizeBootlyData({
      version: 1,
      appearance: {
        wallpaper: { type: 'preset', value: 'porcelain-daylight', blur: 0, scrim: 0.08 },
      },
      groups: [],
      items: [],
    });

    expect(normalized).not.toBeNull();
    expect(normalized!.appearance.wallpaper.value).toBe('braun-ceramic');
  });

  it('validates the repository data/bootly.json starter dataset cleanly', () => {
    const dataPath = path.resolve(process.cwd(), 'data/bootly.json');
    expect(fs.existsSync(dataPath)).toBe(true);

    const raw = JSON.parse(fs.readFileSync(dataPath, 'utf-8'));
    const data = validateAndNormalizeBootlyData(raw);

    expect(data).not.toBeNull();
    expect(data!.groups.length).toBeGreaterThanOrEqual(4);
    expect(data!.items.length).toBeGreaterThanOrEqual(20);
    expect(data!.dock.length).toBeGreaterThanOrEqual(4);
    expect(data!.search.defaultEngineId).toBe('bing');
    expect(data!.appearance.wallpaper.value).toBe('observatory-slate');

    const lanItems = data!.items.filter((i) => i.lanUrl || i.lanOnly);
    expect(lanItems.length).toBeGreaterThanOrEqual(2);
    expect(lanItems.some((i) => i.lanOnly === true)).toBe(true);
  });
});
