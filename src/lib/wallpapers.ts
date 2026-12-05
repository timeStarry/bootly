import type {
  ResolvedTone,
  ThemeTone,
  WallpaperConfig,
  WallpaperPresetId,
} from '@/types/bootly';

export interface WallpaperPreset {
  id: WallpaperPresetId;
  name: string;
  enName: string;
  recommendedTone: ResolvedTone;
  themeColor: string;
  canvasColor: string;
  tileColor: string;
  borderColor: string;
  accentColor: string;
  telemetryColor: string;
  dotColor: string;
  defaultScrim: number;
}

export const WALLPAPER_PRESETS: readonly WallpaperPreset[] = [
  {
    id: 'observatory-slate',
    name: '天文曜岩',
    enName: 'Observatory Slate',
    recommendedTone: 'dark',
    themeColor: '#0A0B0E',
    canvasColor: '#0A0B0E',
    tileColor: '#101217',
    borderColor: 'rgba(255, 255, 255, 0.14)',
    accentColor: '#FF4D2E',
    telemetryColor: '#93A3FF',
    dotColor: 'rgba(220, 226, 240, 0.28)',
    defaultScrim: 0,
  },
  {
    id: 'braun-ceramic',
    name: '博朗素瓷',
    enName: 'Braun Ceramic',
    recommendedTone: 'light',
    themeColor: '#F2F1EC',
    canvasColor: '#F2F1EC',
    tileColor: '#FAF9F5',
    borderColor: 'rgba(20, 22, 26, 0.16)',
    accentColor: '#E63E21',
    telemetryColor: '#4F62D8',
    dotColor: 'rgba(28, 30, 36, 0.24)',
    defaultScrim: 0,
  },
  {
    id: 'blueprint-cobalt',
    name: '蓝图钴石',
    enName: 'Blueprint Cobalt',
    recommendedTone: 'dark',
    themeColor: '#090D16',
    canvasColor: '#090D16',
    tileColor: '#0F1523',
    borderColor: 'rgba(148, 188, 255, 0.20)',
    accentColor: '#66B3FF',
    telemetryColor: '#A5C8FF',
    dotColor: 'rgba(148, 192, 255, 0.28)',
    defaultScrim: 0,
  },
  {
    id: 'phosphor-obsidian',
    name: '琥珀碳曜',
    enName: 'Phosphor Obsidian',
    recommendedTone: 'dark',
    themeColor: '#0B0A08',
    canvasColor: '#0B0A08',
    tileColor: '#13120F',
    borderColor: 'rgba(240, 224, 192, 0.18)',
    accentColor: '#E5A93C',
    telemetryColor: '#F2C97D',
    dotColor: 'rgba(235, 214, 176, 0.26)',
    defaultScrim: 0,
  },
] as const;

export const DEFAULT_WALLPAPER_PRESET_ID: WallpaperPresetId = 'observatory-slate';
export const LIGHT_WALLPAPER_PRESET_ID: WallpaperPresetId = 'braun-ceramic';

/**
 * Zero-breakage migration aliases from Optic Lens 02 preset IDs
 * stored in existing browsers' localStorage or legacy bootly.json backups.
 */
export const LEGACY_PRESET_ALIASES: Readonly<Record<string, WallpaperPresetId>> = {
  'nocturne-aurora': 'observatory-slate',
  'obsidian-quiet': 'observatory-slate',
  'porcelain-daylight': 'braun-ceramic',
  'solstice-sand': 'braun-ceramic',
  'fjord-mist': 'blueprint-cobalt',
  'alpine-dusk': 'phosphor-obsidian',
};

export function isPresetId(id: string): id is WallpaperPresetId {
  return WALLPAPER_PRESETS.some((preset) => preset.id === id);
}

/**
 * Resolves any canonical or legacy preset ID to a canonical Lumen Matrix 01 preset ID.
 */
export function resolvePresetId(id: string | null | undefined): WallpaperPresetId {
  if (!id) return DEFAULT_WALLPAPER_PRESET_ID;
  const trimmed = id.trim();
  if (isPresetId(trimmed)) {
    return trimmed;
  }
  return LEGACY_PRESET_ALIASES[trimmed] ?? DEFAULT_WALLPAPER_PRESET_ID;
}

export function getWallpaperPreset(id: string | null | undefined): WallpaperPreset {
  const canonicalId = resolvePresetId(id);
  const found = WALLPAPER_PRESETS.find((preset) => preset.id === canonicalId);
  return found ?? WALLPAPER_PRESETS[0]!;
}

export function resolveGlassTone(
  themeTone: ThemeTone,
  wallpaper: WallpaperConfig,
  systemPrefersDark: boolean,
): ResolvedTone {
  if (themeTone === 'dark' || themeTone === 'light') {
    return themeTone;
  }
  if (wallpaper.type === 'preset') {
    return getWallpaperPreset(wallpaper.value).recommendedTone;
  }
  return systemPrefersDark ? 'dark' : 'light';
}

/**
 * Resolves the active CSS `data-preset` ID applied to `<html>` so all surface tokens
 * (canvas, tile, border, accent, dot-matrix RGB) stay coherent with both preset choice
 * and explicit light/dark tone overrides.
 */
export function resolveActivePresetId(
  themeTone: ThemeTone,
  wallpaper: WallpaperConfig,
  systemPrefersDark: boolean,
): WallpaperPresetId {
  const resolvedTone = resolveGlassTone(themeTone, wallpaper, systemPrefersDark);

  if (wallpaper.type === 'preset') {
    const chosen = getWallpaperPreset(wallpaper.value);
    if (resolvedTone === chosen.recommendedTone) {
      return chosen.id;
    }
    return resolvedTone === 'light' ? LIGHT_WALLPAPER_PRESET_ID : DEFAULT_WALLPAPER_PRESET_ID;
  }

  return resolvedTone === 'light' ? LIGHT_WALLPAPER_PRESET_ID : DEFAULT_WALLPAPER_PRESET_ID;
}
