import type {
  BootlyData,
  BootlyGroup,
  BootlyItem,
  EffectivePreferences,
  UserPreferences,
} from '@/types/bootly';
import { DEFAULT_APPEARANCE, FALLBACK_SEARCH_ENGINES } from './validation';

export const PREFS_STORAGE_KEY = 'bootly:prefs:v1';

export const DEFAULT_USER_PREFERENCES: UserPreferences = {
  viewMode: null,
  density: null,
  networkMode: 'wan',
  activeGroupId: null,
  groupOrder: null,
  dockIds: null,
  wallpaper: null,
  themeTone: null,
  clockShow: null,
  clockShowSeconds: null,
  showDock: null,
  defaultEngineId: null,
  openInNewTab: null,
  reducedMotion: null,
};

/**
 * Merges browser-local overrides with canonical site defaults from bootly.json.
 */
export function resolveEffectivePreferences(
  prefs: UserPreferences,
  data: BootlyData | null,
): EffectivePreferences {
  const app = data?.appearance ?? DEFAULT_APPEARANCE;
  const search = data?.search;
  const engines = search?.engines ?? FALLBACK_SEARCH_ENGINES;

  const preferredEngineValid =
    prefs.defaultEngineId !== null && engines.some((e) => e.id === prefs.defaultEngineId);

  return {
    viewMode: prefs.viewMode ?? app.defaultViewMode,
    density: prefs.density ?? app.defaultDensity,
    networkMode: prefs.networkMode,
    wallpaper: prefs.wallpaper ?? app.wallpaper,
    themeTone: prefs.themeTone ?? app.themeTone,
    clockShow: prefs.clockShow ?? app.clock.show,
    clockShowSeconds: prefs.clockShowSeconds ?? app.clock.showSeconds,
    clockFormat24h: app.clock.format24h ?? true,
    showDock: prefs.showDock ?? app.showDock ?? true,
    showNetworkToggle: app.showNetworkToggle,
    defaultEngineId: preferredEngineValid
      ? prefs.defaultEngineId!
      : search?.defaultEngineId ?? engines[0]!.id,
    openInNewTab: prefs.openInNewTab ?? app.openInNewTab,
    reducedMotion: prefs.reducedMotion,
  };
}

/**
 * Applies a locally drag-reordered group order while gracefully appending newly added
 * server groups and dropping deleted ones.
 */
export function mergeGroupOrder(
  serverGroups: readonly BootlyGroup[],
  groupOrderOverride: readonly string[] | null,
): BootlyGroup[] {
  const canonical = [...serverGroups].sort((a, b) => a.order - b.order);
  if (!groupOrderOverride || groupOrderOverride.length === 0) {
    return canonical;
  }

  const byId = new Map<string, BootlyGroup>();
  for (const g of canonical) {
    byId.set(g.id, g);
  }

  const ordered: BootlyGroup[] = [];
  const seen = new Set<string>();

  for (const id of groupOrderOverride) {
    const group = byId.get(id);
    if (group && !seen.has(id)) {
      ordered.push(group);
      seen.add(id);
    }
  }

  for (const group of canonical) {
    if (!seen.has(group.id)) {
      ordered.push(group);
    }
  }

  return ordered;
}

/**
 * Resolves pinned Dock items using local overrides if present, gracefully dropping removed items.
 */
export function resolveDockItems(
  items: readonly BootlyItem[],
  serverDockIds: readonly string[],
  dockIdsOverride: readonly string[] | null,
): BootlyItem[] {
  const byId = new Map<string, BootlyItem>();
  for (const item of items) {
    byId.set(item.id, item);
  }

  const sourceIds = dockIdsOverride ?? serverDockIds;
  const resolved: BootlyItem[] = [];
  const seen = new Set<string>();

  for (const id of sourceIds) {
    const item = byId.get(id);
    if (item && !seen.has(id)) {
      seen.add(id);
      resolved.push(item);
    }
  }

  return resolved;
}

/**
 * Resolves the active group ID cleanly: keeps `'all'` or any valid existing group,
 * otherwise falls back to the first ordered group.
 */
export function resolveActiveGroupId(
  preferredGroupId: string | null,
  orderedGroups: readonly BootlyGroup[],
): string {
  if (preferredGroupId === 'all') return 'all';
  if (preferredGroupId && orderedGroups.some((g) => g.id === preferredGroupId)) {
    return preferredGroupId;
  }
  return orderedGroups[0]?.id ?? 'all';
}
