import type {
  BootlyAppearance,
  BootlyData,
  BootlyGroup,
  BootlyItem,
  IconType,
  SearchConfig,
  SearchEngine,
} from '@/types/bootly';
import { DEFAULT_WALLPAPER_PRESET_ID, resolvePresetId } from './wallpapers';
import { isSafeHttpUrl } from './url';

export const FALLBACK_SEARCH_ENGINES: SearchEngine[] = [
  {
    id: 'bing',
    title: 'Bing',
    urlTemplate: 'https://www.bing.com/search?q=%s',
    shortcut: 'b',
    icon: { type: 'iconify', value: 'simple-icons:microsoftbing' },
  },
  {
    id: 'google',
    title: 'Google',
    urlTemplate: 'https://www.google.com/search?q=%s',
    shortcut: 'g',
    icon: { type: 'iconify', value: 'devicon:google' },
  },
  {
    id: 'github',
    title: 'GitHub',
    urlTemplate: 'https://github.com/search?q=%s',
    shortcut: 'gh',
    icon: { type: 'iconify', value: 'simple-icons:github' },
  },
  {
    id: 'duckduckgo',
    title: 'DuckDuckGo',
    urlTemplate: 'https://duckduckgo.com/?q=%s',
    shortcut: 'ddg',
    icon: { type: 'iconify', value: 'simple-icons:duckduckgo' },
  },
];

export const DEFAULT_APPEARANCE: BootlyAppearance = {
  defaultViewMode: 'grid',
  defaultDensity: 'comfortable',
  themeTone: 'auto',
  clock: {
    show: true,
    showSeconds: true,
    format24h: true,
  },
  wallpaper: {
    type: 'preset',
    value: DEFAULT_WALLPAPER_PRESET_ID,
    blur: 0,
    scrim: 0,
  },
  showDock: true,
  showNetworkToggle: true,
  openInNewTab: true,
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

const SAFE_HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;

function parseSafeHexColor(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  return SAFE_HEX_COLOR_REGEX.test(trimmed) ? trimmed : undefined;
}

function parseIconType(raw: unknown): IconType | null {
  if (raw === 'svg' || raw === 'image' || raw === 'iconify' || raw === 'text') {
    return raw;
  }
  return null;
}

/**
 * Validates and normalizes an untrusted JSON payload into a safe BootlyData v1 object.
 * Returns null if the payload is fundamentally invalid (not v1 or missing groups/items arrays).
 */
export function validateAndNormalizeBootlyData(raw: unknown): BootlyData | null {
  if (!isRecord(raw)) return null;
  if (raw.version !== 1) return null;
  if (!Array.isArray(raw.groups) || !Array.isArray(raw.items)) return null;

  const rawMeta = isRecord(raw.meta) ? raw.meta : {};
  const meta = {
    title:
      typeof rawMeta.title === 'string' && rawMeta.title.trim()
        ? rawMeta.title
        : 'Bootly · 光溯星河',
    brand:
      typeof rawMeta.brand === 'string' && rawMeta.brand.trim() ? rawMeta.brand : '光溯星河',
    subtitle: typeof rawMeta.subtitle === 'string' ? rawMeta.subtitle : 'Bootly',
    description: typeof rawMeta.description === 'string' ? rawMeta.description : '',
    footer:
      typeof rawMeta.footer === 'string' ? rawMeta.footer : '© 2026 光溯星河 · Bootly',
    favicon: typeof rawMeta.favicon === 'string' ? rawMeta.favicon : null,
  };

  const rawApp = isRecord(raw.appearance) ? raw.appearance : {};
  const rawClock = isRecord(rawApp.clock) ? rawApp.clock : {};
  const rawWall = isRecord(rawApp.wallpaper) ? rawApp.wallpaper : {};

  const wallType =
    rawWall.type === 'preset' || rawWall.type === 'url' || rawWall.type === 'upload'
      ? rawWall.type
      : 'preset';

  const rawWallValue =
    typeof rawWall.value === 'string' && rawWall.value.trim()
      ? rawWall.value.trim()
      : DEFAULT_WALLPAPER_PRESET_ID;

  const normalizedWallValue =
    wallType === 'preset' ? resolvePresetId(rawWallValue) : rawWallValue;

  const appearance: BootlyAppearance = {
    defaultViewMode: rawApp.defaultViewMode === 'card' ? 'card' : 'grid',
    defaultDensity:
      rawApp.defaultDensity === 'compact' || rawApp.defaultDensity === 'spacious'
        ? rawApp.defaultDensity
        : 'comfortable',
    themeTone:
      rawApp.themeTone === 'light' || rawApp.themeTone === 'dark' || rawApp.themeTone === 'auto'
        ? rawApp.themeTone
        : 'auto',
    clock: {
      show: typeof rawClock.show === 'boolean' ? rawClock.show : true,
      showSeconds: typeof rawClock.showSeconds === 'boolean' ? rawClock.showSeconds : true,
      format24h: typeof rawClock.format24h === 'boolean' ? rawClock.format24h : true,
    },
    wallpaper: {
      type: wallType,
      value: normalizedWallValue,
      blur:
        typeof rawWall.blur === 'number' && Number.isFinite(rawWall.blur)
          ? clamp(rawWall.blur, 0, 32)
          : 0,
      scrim:
        typeof rawWall.scrim === 'number' && Number.isFinite(rawWall.scrim)
          ? clamp(rawWall.scrim, 0, 0.85)
          : wallType === 'preset'
            ? 0
            : 0.45,
    },
    showDock: typeof rawApp.showDock === 'boolean' ? rawApp.showDock : true,
    showNetworkToggle:
      typeof rawApp.showNetworkToggle === 'boolean' ? rawApp.showNetworkToggle : true,
    openInNewTab: typeof rawApp.openInNewTab === 'boolean' ? rawApp.openInNewTab : true,
  };

  const rawSearch = isRecord(raw.search) ? raw.search : {};
  const rawEngines = Array.isArray(rawSearch.engines) ? rawSearch.engines : [];
  const engines: SearchEngine[] = rawEngines
    .filter((entry): entry is Record<string, unknown> => isRecord(entry))
    .map((entry): SearchEngine | null => {
      if (
        typeof entry.id !== 'string' ||
        typeof entry.title !== 'string' ||
        typeof entry.urlTemplate !== 'string' ||
        !entry.urlTemplate.includes('%s') ||
        !isSafeHttpUrl(entry.urlTemplate.replace('%s', 'q'))
      ) {
        return null;
      }
      const rawIcon = isRecord(entry.icon) ? entry.icon : null;
      const iconType = rawIcon ? parseIconType(rawIcon.type) : null;
      return {
        id: entry.id,
        title: entry.title,
        urlTemplate: entry.urlTemplate,
        shortcut: typeof entry.shortcut === 'string' ? entry.shortcut : undefined,
        icon:
          iconType && typeof rawIcon?.value === 'string'
            ? {
                type: iconType,
                value: rawIcon.value,
                color: parseSafeHexColor(rawIcon.color),
                bg: typeof rawIcon.bg === 'string' ? rawIcon.bg : null,
              }
            : null,
      };
    })
    .filter((e): e is SearchEngine => e !== null);

  const safeEngines = engines.length > 0 ? engines : FALLBACK_SEARCH_ENGINES;
  const defaultEngineId =
    typeof rawSearch.defaultEngineId === 'string' &&
    safeEngines.some((e) => e.id === rawSearch.defaultEngineId)
      ? rawSearch.defaultEngineId
      : safeEngines[0]!.id;

  const search: SearchConfig = {
    show: typeof rawSearch.show === 'boolean' ? rawSearch.show : true,
    defaultEngineId,
    openInNewTab: typeof rawSearch.openInNewTab === 'boolean' ? rawSearch.openInNewTab : true,
    engines: safeEngines,
  };

  const groups: BootlyGroup[] = raw.groups
    .filter((entry): entry is Record<string, unknown> => isRecord(entry))
    .map((entry, idx): BootlyGroup | null => {
      if (typeof entry.id !== 'string' || !entry.id || entry.id === 'all') return null;
      if (typeof entry.title !== 'string' || !entry.title.trim()) return null;
      return {
        id: entry.id,
        title: entry.title.trim(),
        icon: typeof entry.icon === 'string' ? entry.icon : null,
        description: typeof entry.description === 'string' ? entry.description : '',
        order:
          typeof entry.order === 'number' && Number.isFinite(entry.order) ? entry.order : idx,
      };
    })
    .filter((g): g is BootlyGroup => g !== null)
    .sort((a, b) => a.order - b.order);

  const validGroupIds = new Set(groups.map((g) => g.id));

  const items: BootlyItem[] = raw.items
    .filter((entry): entry is Record<string, unknown> => isRecord(entry))
    .map((entry, idx): BootlyItem | null => {
      if (
        typeof entry.id !== 'string' ||
        !entry.id ||
        typeof entry.groupId !== 'string' ||
        !validGroupIds.has(entry.groupId) ||
        typeof entry.title !== 'string' ||
        !entry.title.trim() ||
        typeof entry.url !== 'string'
      ) {
        return null;
      }

      const rawIcon = isRecord(entry.icon) ? entry.icon : {};
      const iconType = parseIconType(rawIcon.type) ?? 'text';
      const iconPlate =
        rawIcon.plate === 'pearl' ||
        rawIcon.plate === 'full' ||
        rawIcon.plate === 'tinted' ||
        rawIcon.plate === 'dark-glass'
          ? rawIcon.plate
          : null;

      return {
        id: entry.id,
        groupId: entry.groupId,
        title: entry.title.trim(),
        url: entry.url.trim(),
        lanUrl:
          typeof entry.lanUrl === 'string' && entry.lanUrl.trim() ? entry.lanUrl.trim() : null,
        lanOnly: typeof entry.lanOnly === 'boolean' ? entry.lanOnly : false,
        description: typeof entry.description === 'string' ? entry.description : '',
        icon: {
          type: iconType,
          value: typeof rawIcon.value === 'string' ? rawIcon.value : '',
          color: parseSafeHexColor(rawIcon.color),
          bg: typeof rawIcon.bg === 'string' && rawIcon.bg.trim() ? rawIcon.bg.trim() : null,
          plate: iconPlate,
        },
        openInNewTab:
          typeof entry.openInNewTab === 'boolean'
            ? entry.openInNewTab
            : appearance.openInNewTab,
        tags: Array.isArray(entry.tags)
          ? entry.tags.filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
          : [],
        order:
          typeof entry.order === 'number' && Number.isFinite(entry.order) ? entry.order : idx,
      };
    })
    .filter((item): item is BootlyItem => item !== null)
    .sort((a, b) => a.order - b.order);

  const validItemIds = new Set(items.map((item) => item.id));
  const rawDock = Array.isArray(raw.dock) ? raw.dock : [];
  const seenDock = new Set<string>();
  const dock: string[] = [];
  for (const id of rawDock) {
    if (typeof id === 'string' && validItemIds.has(id) && !seenDock.has(id)) {
      seenDock.add(id);
      dock.push(id);
    }
  }

  return {
    version: 1,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : undefined,
    meta,
    appearance,
    search,
    dock,
    groups,
    items,
  };
}
