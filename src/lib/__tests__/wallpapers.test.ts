import { describe, expect, it } from 'vitest';
import {
  DEFAULT_WALLPAPER_PRESET_ID,
  WALLPAPER_PRESETS,
  getWallpaperPreset,
  isPresetId,
  resolveActivePresetId,
  resolveGlassTone,
  resolvePresetId,
} from '../wallpapers';

describe('Lumen Matrix 01 presets & legacy alias resolution', () => {
  it('exposes the 4 canonical Lumen Matrix 01 surface presets', () => {
    expect(WALLPAPER_PRESETS.map((p) => p.id)).toEqual([
      'observatory-slate',
      'braun-ceramic',
      'blueprint-cobalt',
      'phosphor-obsidian',
    ]);
    expect(DEFAULT_WALLPAPER_PRESET_ID).toBe('observatory-slate');
    expect(isPresetId('observatory-slate')).toBe(true);
    expect(isPresetId('nocturne-aurora')).toBe(false);
  });

  it('maps every legacy Optic Lens 02 preset ID without breakage', () => {
    expect(resolvePresetId('nocturne-aurora')).toBe('observatory-slate');
    expect(resolvePresetId('obsidian-quiet')).toBe('observatory-slate');
    expect(resolvePresetId('porcelain-daylight')).toBe('braun-ceramic');
    expect(resolvePresetId('solstice-sand')).toBe('braun-ceramic');
    expect(resolvePresetId('fjord-mist')).toBe('blueprint-cobalt');
    expect(resolvePresetId('alpine-dusk')).toBe('phosphor-obsidian');
    expect(resolvePresetId('unknown-id')).toBe('observatory-slate');
    expect(resolvePresetId(null)).toBe('observatory-slate');
  });

  it('resolves recommended tone and active data-preset coherently', () => {
    const braun = getWallpaperPreset('porcelain-daylight');
    expect(braun.id).toBe('braun-ceramic');
    expect(braun.recommendedTone).toBe('light');

    expect(
      resolveGlassTone('auto', { type: 'preset', value: 'braun-ceramic', blur: 0, scrim: 0 }, true),
    ).toBe('light');

    expect(
      resolveActivePresetId(
        'auto',
        { type: 'preset', value: 'blueprint-cobalt', blur: 0, scrim: 0 },
        false,
      ),
    ).toBe('blueprint-cobalt');

    // Explicit light override over a dark preset flips surface tokens cleanly to braun-ceramic
    expect(
      resolveActivePresetId(
        'light',
        { type: 'preset', value: 'blueprint-cobalt', blur: 0, scrim: 0 },
        true,
      ),
    ).toBe('braun-ceramic');

    // Custom wallpaper uses tone-matched canonical surface preset
    expect(
      resolveActivePresetId(
        'auto',
        { type: 'url', value: 'https://example.com/bg.jpg', blur: 8, scrim: 0.45 },
        false,
      ),
    ).toBe('braun-ceramic');
  });
});
