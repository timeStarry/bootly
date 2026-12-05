import { describe, expect, it } from 'vitest';
import { generateMonogram, getDeterministicHue, TINTED_HUE_PALETTE } from '../monogram';
import {
  WALLPAPER_PRESETS,
  getWallpaperPreset,
  resolveGlassTone,
} from '../wallpapers';

describe('monogram & deterministic hues', () => {
  it('generates clean CJK and Latin monograms', () => {
    expect(generateMonogram('思源笔记')).toBe('思');
    expect(generateMonogram('Uptime Kuma')).toBe('UK');
    expect(generateMonogram('GitHub')).toBe('GI');
    expect(generateMonogram('ESP')).toBe('ESP');
    expect(generateMonogram('   ')).toBe('B');
  });

  it('maps IDs deterministically onto the curated 8-hue palette', () => {
    const hueA = getDeterministicHue('siyuan-tsio');
    const hueB = getDeterministicHue('siyuan-tsio');
    expect(hueA).toBe(hueB);
    expect(TINTED_HUE_PALETTE).toContain(hueA);
  });
});

describe('wallpapers registry', () => {
  it('exposes all 4 canonical Lumen Matrix 01 presets and resolves unknown/legacy IDs', () => {
    expect(WALLPAPER_PRESETS.map((p) => p.id)).toEqual([
      'observatory-slate',
      'braun-ceramic',
      'blueprint-cobalt',
      'phosphor-obsidian',
    ]);
    expect(getWallpaperPreset('unknown-id').id).toBe('observatory-slate');
    expect(getWallpaperPreset('nocturne-aurora').id).toBe('observatory-slate');
    expect(getWallpaperPreset('porcelain-daylight').id).toBe('braun-ceramic');
  });

  it('resolves tone from explicit override, preset metadata, or system preference', () => {
    expect(
      resolveGlassTone('light', { type: 'preset', value: 'observatory-slate', blur: 0, scrim: 0 }, true),
    ).toBe('light');
    expect(
      resolveGlassTone('auto', { type: 'preset', value: 'porcelain-daylight', blur: 0, scrim: 0 }, true),
    ).toBe('light');
    expect(
      resolveGlassTone('auto', { type: 'preset', value: 'fjord-mist', blur: 0, scrim: 0 }, false),
    ).toBe('dark');
    expect(
      resolveGlassTone('auto', { type: 'url', value: 'https://example.com/w.jpg', blur: 10, scrim: 0.45 }, false),
    ).toBe('light');
  });
});
