import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MotionConfig, motion } from 'motion/react';
import { RefreshCw } from 'lucide-react';
import type { BootlyItem, WallpaperPresetId } from '@/types/bootly';
import { useDataStore } from '@/store/useDataStore';
import { usePreferencesStore } from '@/store/usePreferencesStore';
import {
  mergeGroupOrder,
  resolveActiveGroupId,
  resolveDockItems,
  resolveEffectivePreferences,
} from '@/lib/preferences';
import {
  DEFAULT_WALLPAPER_PRESET_ID,
  LIGHT_WALLPAPER_PRESET_ID,
  WALLPAPER_PRESETS,
  getWallpaperPreset,
  resolveActivePresetId,
  resolveGlassTone,
  resolvePresetId,
} from '@/lib/wallpapers';
import { buildSearchUrl, searchSites } from '@/lib/search';
import { resolveSiteUrl } from '@/lib/url';
import { EASE_INSTRUMENT } from '@/lib/motion';
import { useEffectiveReducedMotion, useMediaQuery } from '@/hooks/useReducedMotion';
import { DotMatrixStage, type ScanPulse } from '@/components/DotMatrixStage';
import { AmbientHeader } from '@/components/AmbientHeader';
import { Omnibar } from '@/components/Omnibar';
import { CategoryRail } from '@/components/CategoryRail';
import { SpatialCanvas } from '@/components/SpatialCanvas';
import { PinnedDock } from '@/components/PinnedDock';
import { ContextMenu, type ContextMenuState } from '@/components/ContextMenu';
import { Toast } from '@/components/Toast';
import { Footer } from '@/components/Footer';

const CommandPalette = lazy(() =>
  import('@/components/CommandPalette').then((m) => ({ default: m.CommandPalette })),
);
const SettingsDrawer = lazy(() =>
  import('@/components/SettingsDrawer').then((m) => ({ default: m.SettingsDrawer })),
);

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable
  );
}

export function App() {
  const { data, isLoading, isRevalidating, error, lastFetchedAt, hydrateFromCache, fetchData } =
    useDataStore();
  const prefs = usePreferencesStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [highlightedResultIdx, setHighlightedResultIdx] = useState(0);
  const [omnibarFocused, setOmnibarFocused] = useState(false);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [scanPulse, setScanPulse] = useState<ScanPulse>({ tick: 0, direction: 1 });
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [hasOpenedPalette, setHasOpenedPalette] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [hasOpenedSettings, setHasOpenedSettings] = useState(false);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const lastDarkPresetRef = useRef<WallpaperPresetId>(DEFAULT_WALLPAPER_PRESET_ID);
  const omnibarInputRef = useRef<HTMLInputElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const openPalette = useCallback(() => {
    setHasOpenedPalette(true);
    setPaletteOpen(true);
  }, []);

  const togglePalette = useCallback(() => {
    setHasOpenedPalette(true);
    setPaletteOpen((prev) => !prev);
  }, []);

  const openSettings = useCallback(() => {
    setHasOpenedSettings(true);
    setSettingsOpen(true);
  }, []);

  const systemPrefersDark = useMediaQuery('(prefers-color-scheme: dark)');
  const effective = useMemo(() => resolveEffectivePreferences(prefs, data), [prefs, data]);
  const reducedMotion = useEffectiveReducedMotion(effective.reducedMotion);

  const resolvedTone = useMemo(
    () => resolveGlassTone(effective.themeTone, effective.wallpaper, systemPrefersDark),
    [effective.themeTone, effective.wallpaper, systemPrefersDark],
  );

  const activePresetId = useMemo(
    () => resolveActivePresetId(effective.themeTone, effective.wallpaper, systemPrefersDark),
    [effective.themeTone, effective.wallpaper, systemPrefersDark],
  );

  const activePreset = useMemo(() => getWallpaperPreset(activePresetId), [activePresetId]);

  // Remember the user's most recently active dark surface preset for seamless 1-click Light<->Dark toggle
  useEffect(() => {
    if (activePreset.recommendedTone === 'dark') {
      lastDarkPresetRef.current = activePreset.id;
    }
  }, [activePreset]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 2000);
  }, []);

  // Hydrate cache immediately + fetch fresh /data/bootly.json + visibility revalidation + dev HMR
  useEffect(() => {
    hydrateFromCache();
    void fetchData();

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        const last = useDataStore.getState().lastFetchedAt;
        if (!last || Date.now() - last > 60_000) {
          void fetchData({ silent: true });
        }
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    if (import.meta.hot) {
      import.meta.hot.on('bootly:data-updated', () => {
        void fetchData({ silent: true });
      });
    }

    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [hydrateFromCache, fetchData]);

  // Sync HTML attributes (`data-preset`, `data-tone`, `data-glass-tone`, `data-wallpaper-mode`, `data-reduced-motion`) & theme-color
  useEffect(() => {
    const html = document.documentElement;
    const isCustomWallpaper =
      effective.wallpaper.type === 'url' || effective.wallpaper.type === 'upload';

    html.setAttribute('data-preset', activePresetId);
    html.setAttribute('data-tone', resolvedTone);
    html.setAttribute('data-glass-tone', resolvedTone);
    html.setAttribute('data-wallpaper-mode', isCustomWallpaper ? 'custom' : 'preset');
    html.setAttribute('data-reduced-motion', String(reducedMotion));

    if (data?.meta.title) {
      document.title = data.meta.title;
    }

    const themeColorMeta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (themeColorMeta) {
      themeColorMeta.content = activePreset.themeColor;
    }
  }, [
    activePresetId,
    activePreset.themeColor,
    resolvedTone,
    reducedMotion,
    data?.meta.title,
    effective.wallpaper.type,
  ]);

  // Ordered groups & items grouped by category
  const orderedGroups = useMemo(
    () => mergeGroupOrder(data?.groups ?? [], prefs.groupOrder),
    [data?.groups, prefs.groupOrder],
  );

  const activeGroupId = useMemo(
    () => resolveActiveGroupId(prefs.activeGroupId, orderedGroups),
    [prefs.activeGroupId, orderedGroups],
  );

  const itemsByGroup = useMemo(() => {
    const map: Record<string, BootlyItem[]> = {};
    for (const group of orderedGroups) {
      map[group.id] = [];
    }
    for (const item of data?.items ?? []) {
      const bucket = map[item.groupId];
      if (bucket) {
        bucket.push(item);
      }
    }
    for (const id of Object.keys(map)) {
      map[id]!.sort((a, b) => a.order - b.order);
    }
    return map;
  }, [orderedGroups, data?.items]);

  const itemCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const g of orderedGroups) {
      counts[g.id] = itemsByGroup[g.id]?.length ?? 0;
    }
    return counts;
  }, [orderedGroups, itemsByGroup]);

  const dockItems = useMemo(
    () => resolveDockItems(data?.items ?? [], data?.dock ?? [], prefs.dockIds),
    [data?.items, data?.dock, prefs.dockIds],
  );

  const engines = data?.search.engines ?? [];
  const activeEngine = useMemo(() => {
    return (
      engines.find((e) => e.id === effective.defaultEngineId) ??
      engines[0] ?? {
        id: 'bing',
        title: 'Bing',
        urlTemplate: 'https://www.bing.com/search?q=%s',
      }
    );
  }, [engines, effective.defaultEngineId]);

  const searchMatches = useMemo(
    () => searchSites(data?.items ?? [], orderedGroups, searchQuery),
    [data?.items, orderedGroups, searchQuery],
  );

  useEffect(() => {
    setHighlightedResultIdx(0);
  }, [searchQuery]);

  // Tab switching with directional spatial physics + Dot-Matrix scanline coupling
  const tabSequence = useMemo(
    () => ['all', ...orderedGroups.map((g) => g.id)],
    [orderedGroups],
  );

  const handleSelectGroup = useCallback(
    (nextGroupId: string) => {
      if (nextGroupId === activeGroupId) return;
      const prevIdx = tabSequence.indexOf(activeGroupId);
      const nextIdx = tabSequence.indexOf(nextGroupId);
      const nextDir: 1 | -1 = nextIdx >= prevIdx ? 1 : -1;
      setDirection(nextDir);
      setScanPulse((prev) => ({ tick: prev.tick + 1, direction: nextDir }));
      prefs.setActiveGroupId(nextGroupId);
    },
    [activeGroupId, tabSequence, prefs],
  );

  const handleStepGroup = useCallback(
    (delta: -1 | 1) => {
      const idx = tabSequence.indexOf(activeGroupId);
      if (idx === -1) return;
      const nextIdx = idx + delta;
      if (nextIdx >= 0 && nextIdx < tabSequence.length) {
        const nextId = tabSequence[nextIdx]!;
        setDirection(delta);
        setScanPulse((prev) => ({ tick: prev.tick + 1, direction: delta }));
        prefs.setActiveGroupId(nextId);
      }
    },
    [activeGroupId, tabSequence, prefs],
  );

  const handleBrandClick = useCallback(() => {
    if (searchQuery) setSearchQuery('');
    if (activeGroupId !== 'all') {
      handleSelectGroup('all');
    }
    window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
  }, [searchQuery, activeGroupId, handleSelectGroup, reducedMotion]);

  // Preset selection & direct 1-click Light <-> Dark rotary toggle
  const handleSelectPreset = useCallback(
    (presetId: WallpaperPresetId) => {
      const target = getWallpaperPreset(presetId);
      prefs.setWallpaper({
        type: 'preset',
        value: target.id,
        blur: 0,
        scrim: target.defaultScrim,
      });
      prefs.setThemeTone(target.recommendedTone);
    },
    [prefs],
  );

  const handleToggleThemeTone = useCallback(() => {
    const isCustomWallpaper =
      effective.wallpaper.type === 'url' || effective.wallpaper.type === 'upload';

    if (resolvedTone === 'dark') {
      if (!isCustomWallpaper) {
        prefs.setWallpaper({
          type: 'preset',
          value: LIGHT_WALLPAPER_PRESET_ID,
          blur: 0,
          scrim: 0,
        });
      }
      prefs.setThemeTone('light');
      showToast('已切换至博朗素瓷（浅色）');
    } else {
      const darkTargetId = lastDarkPresetRef.current || DEFAULT_WALLPAPER_PRESET_ID;
      const darkTarget = getWallpaperPreset(darkTargetId);
      if (!isCustomWallpaper) {
        prefs.setWallpaper({
          type: 'preset',
          value: darkTarget.id,
          blur: 0,
          scrim: 0,
        });
      }
      prefs.setThemeTone('dark');
      showToast(`已切换至${darkTarget.name}（深色）`);
    }
  }, [effective.wallpaper.type, resolvedTone, prefs, showToast]);

  const handleCycleWallpaper = useCallback(() => {
    const currentId =
      effective.wallpaper.type === 'preset' ? resolvePresetId(effective.wallpaper.value) : null;
    const currentIdx = WALLPAPER_PRESETS.findIndex((p) => p.id === currentId);
    const next = WALLPAPER_PRESETS[(currentIdx + 1) % WALLPAPER_PRESETS.length]!;
    handleSelectPreset(next.id);
    showToast(`表面预设已切换为「${next.name}」`);
  }, [effective.wallpaper, handleSelectPreset, showToast]);

  // Omnibar submit handler (launch highlighted local site or web search)
  const launchWebSearch = useCallback(() => {
    const url = buildSearchUrl(activeEngine, searchQuery);
    if (!url) return;
    const newTab = data?.search.openInNewTab ?? effective.openInNewTab;
    if (newTab) {
      window.open(url, '_blank', 'noopener,noreferrer');
    } else {
      window.location.assign(url);
    }
  }, [activeEngine, searchQuery, data?.search.openInNewTab, effective.openInNewTab]);

  const handleOmnibarSubmit = useCallback(
    (forceWeb: boolean) => {
      if (forceWeb || searchMatches.length === 0) {
        launchWebSearch();
        return;
      }
      const selected = searchMatches[highlightedResultIdx]?.item ?? searchMatches[0]?.item;
      if (!selected) return;
      const url = resolveSiteUrl(selected, effective.networkMode);
      if (url === '#') return;
      const newTab = selected.openInNewTab ?? effective.openInNewTab;
      if (newTab) {
        window.open(url, '_blank', 'noopener,noreferrer');
      } else {
        window.location.assign(url);
      }
    },
    [
      searchMatches,
      highlightedResultIdx,
      effective.networkMode,
      effective.openInNewTab,
      launchWebSearch,
    ],
  );

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSettingsOpen(false);
        setContextMenu(null);
        togglePalette();
        return;
      }

      if (paletteOpen || settingsOpen || isEditableTarget(e.target)) {
        return;
      }

      if (e.key === '/') {
        e.preventDefault();
        omnibarInputRef.current?.focus();
      } else if (e.key === 'Escape' && searchQuery) {
        e.preventDefault();
        setSearchQuery('');
      } else if (e.key === '[' || (e.altKey && e.key === 'ArrowLeft')) {
        e.preventDefault();
        handleStepGroup(-1);
      } else if (e.key === ']' || (e.altKey && e.key === 'ArrowRight')) {
        e.preventDefault();
        handleStepGroup(1);
      } else if (e.key.toLowerCase() === 'v' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        const nextMode = effective.viewMode === 'grid' ? 'card' : 'grid';
        prefs.setViewMode(nextMode);
        showToast(nextMode === 'grid' ? '已切换至图标网格模式' : '已切换至详情卡片模式');
      } else if (
        e.key.toLowerCase() === 'l' &&
        effective.showNetworkToggle &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey
      ) {
        e.preventDefault();
        const nextNet = effective.networkMode === 'wan' ? 'lan' : 'wan';
        prefs.setNetworkMode(nextNet);
        showToast(nextNet === 'lan' ? '已切换至内网 (LAN) 模式' : '已切换至外网 (WAN) 模式');
      } else if (
        /^[1-9]$/.test(e.key) &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey
      ) {
        const idx = Number(e.key) - 1;
        const targetGroup = orderedGroups[idx];
        if (targetGroup) {
          e.preventDefault();
          handleSelectGroup(targetGroup.id);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    paletteOpen,
    settingsOpen,
    searchQuery,
    effective.viewMode,
    effective.networkMode,
    effective.showNetworkToggle,
    orderedGroups,
    handleStepGroup,
    handleSelectGroup,
    prefs,
    showToast,
    togglePalette,
  ]);

  const handleCopyUrl = useCallback(
    async (url: string) => {
      try {
        await navigator.clipboard.writeText(url);
        showToast('已复制链接地址');
      } catch {
        const textarea = document.createElement('textarea');
        textarea.value = url;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
        showToast('已复制链接地址');
      }
    },
    [showToast],
  );

  const handleToggleDockPin = useCallback(
    (item: BootlyItem) => {
      const currentIds = dockItems.map((d) => d.id);
      const pinned = prefs.toggleDockPin(item.id, currentIds);
      showToast(pinned ? `已将「${item.title}」固定到 Dock` : `已取消固定「${item.title}」`);
    },
    [dockItems, prefs, showToast],
  );

  const contextMenuGroupTitle = useMemo(() => {
    if (!contextMenu) return '';
    return orderedGroups.find((g) => g.id === contextMenu.item.groupId)?.title ?? '';
  }, [contextMenu, orderedGroups]);

  const omnibarElement =
    (data?.search.show ?? true) ? (
      <Omnibar
        query={searchQuery}
        onQueryChange={setSearchQuery}
        engines={engines}
        activeEngine={activeEngine}
        onSelectEngine={(id) => prefs.setDefaultEngineId(id)}
        matchCount={searchMatches.length}
        totalSiteCount={data?.items.length ?? 0}
        reducedMotion={reducedMotion}
        inputRef={omnibarInputRef}
        onNavigateResults={(delta) => {
          if (searchMatches.length === 0) return;
          setHighlightedResultIdx(
            (prev) => (prev + delta + searchMatches.length) % searchMatches.length,
          );
        }}
        onSubmitLocalOrWeb={handleOmnibarSubmit}
        onOpenCommandPalette={openPalette}
        onFocusChange={setOmnibarFocused}
      />
    ) : null;

  return (
    <MotionConfig reducedMotion={reducedMotion ? 'always' : 'user'}>
      {/* L0 + L1 Interactive 60fps Dot-Matrix Optical Stage */}
      <DotMatrixStage
        wallpaper={effective.wallpaper}
        presetId={activePresetId}
        reducedMotion={reducedMotion}
        scanPulse={scanPulse}
      />

      {/* Main Instrument Stage */}
      {error && !data ? (
        <div
          className="relative flex-1 flex items-center justify-center p-6"
          style={{ zIndex: 'var(--z-stage)' }}
        >
          <div className="lm-panel max-w-[400px] w-full p-7 flex flex-col items-center text-center gap-4">
            <span
              className="w-2.5 h-2.5 rotate-45 block"
              style={{ background: 'var(--accent-primary)' }}
              aria-hidden="true"
            />
            <div>
              <p
                className="m-0 text-[10.5px] font-semibold tracking-[0.08em] uppercase"
                style={{ fontFamily: 'var(--font-mono)', color: 'var(--accent-primary)' }}
              >
                TELEMETRY LINK FAILED
              </p>
              <h1 className="mt-1.5 mb-0 text-[15px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                无法加载导航数据
              </h1>
              <p className="mt-1.5 mb-0 text-[12.5px]" style={{ color: 'var(--text-secondary)' }}>
                {error}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void fetchData()}
              className="lm-control px-4 py-2 inline-flex items-center gap-2 text-[12.5px] font-medium cursor-pointer"
              style={{ color: 'var(--text-primary)', borderColor: 'var(--accent-primary)' }}
            >
              <RefreshCw size={13} />
              <span>重新加载</span>
            </button>
          </div>
        </div>
      ) : isLoading && !data ? (
        <div
          className="relative flex-1 flex flex-col items-center justify-center gap-3 p-6"
          style={{ zIndex: 'var(--z-stage)' }}
          aria-label="加载中"
        >
          <span
            className="w-3 h-3 rotate-45 animate-pulse"
            style={{ background: 'var(--accent-primary)' }}
          />
          <span
            className="text-[11px] tracking-[0.08em] uppercase"
            style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-muted)' }}
          >
            CALIBRATING MATRIX...
          </span>
        </div>
      ) : (
        <motion.div
          initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reducedMotion ? 0.1 : 0.28, ease: EASE_INSTRUMENT }}
          className="relative flex-1 flex flex-col min-h-dvh"
          style={{ zIndex: 'var(--z-stage)' }}
        >
          <AmbientHeader
            brand={data?.meta.brand ?? '光溯星河'}
            subtitle={data?.meta.subtitle ?? 'Bootly'}
            clockShow={effective.clockShow}
            clockShowSeconds={effective.clockShowSeconds}
            clockFormat24h={effective.clockFormat24h}
            viewMode={effective.viewMode}
            networkMode={effective.networkMode}
            resolvedTone={resolvedTone}
            activePresetName={activePreset.name}
            settingsOpen={settingsOpen}
            showNetworkToggle={effective.showNetworkToggle}
            reducedMotion={reducedMotion}
            omnibarSlot={omnibarElement}
            onBrandClick={handleBrandClick}
            onToggleClockSeconds={() => prefs.setClockShowSeconds(!effective.clockShowSeconds)}
            onToggleViewMode={() => {
              const next = effective.viewMode === 'grid' ? 'card' : 'grid';
              prefs.setViewMode(next);
            }}
            onToggleThemeTone={handleToggleThemeTone}
            onToggleNetworkMode={() => {
              const next = effective.networkMode === 'wan' ? 'lan' : 'wan';
              prefs.setNetworkMode(next);
              showToast(next === 'lan' ? '已切换至内网 (LAN) 模式' : '已切换至外网 (WAN) 模式');
            }}
            onOpenCommandPalette={openPalette}
            onOpenSettings={openSettings}
          />

          {!searchQuery.trim() && orderedGroups.length > 0 && (
            <CategoryRail
              groups={orderedGroups}
              activeGroupId={activeGroupId}
              itemCounts={itemCounts}
              totalCount={data?.items.length ?? 0}
              reducedMotion={reducedMotion}
              onSelectGroup={handleSelectGroup}
              onReorderGroups={(newOrder) => {
                prefs.setGroupOrder(newOrder);
                showToast('分类顺序已保存');
              }}
            />
          )}

          <SpatialCanvas
            groups={orderedGroups}
            itemsByGroup={itemsByGroup}
            activeGroupId={activeGroupId}
            direction={direction}
            viewMode={effective.viewMode}
            density={effective.density}
            networkMode={effective.networkMode}
            openInNewTab={effective.openInNewTab}
            reducedMotion={reducedMotion}
            searchQuery={searchQuery}
            searchMatches={searchMatches}
            highlightedResultIndex={highlightedResultIdx}
            activeEngine={activeEngine}
            onSwipeStep={handleStepGroup}
            onClearSearch={() => setSearchQuery('')}
            onWebSearch={launchWebSearch}
            onOpenContextMenu={(item, coords) => setContextMenu({ item, coords })}
          />

          <Footer
            footerText={data?.meta.footer}
            brand={data?.meta.brand}
            siteCount={data?.items.length ?? 0}
            groupCount={orderedGroups.length}
            showDock={effective.showDock}
            isRevalidating={isRevalidating}
            onRefresh={() => {
              void fetchData().then(() => {
                if (lastFetchedAt !== null || !useDataStore.getState().error) {
                  showToast('导航数据已同步');
                }
              });
            }}
          />

          {effective.showDock && (
            <PinnedDock
              items={dockItems}
              networkMode={effective.networkMode}
              openInNewTab={effective.openInNewTab}
              reducedMotion={reducedMotion}
              hiddenOnMobileFocus={omnibarFocused}
              onOpenCommandPalette={openPalette}
              onOpenContextMenu={(item, coords) => setContextMenu({ item, coords })}
            />
          )}
        </motion.div>
      )}

      {/* Quick Action Context Menu */}
      <ContextMenu
        state={contextMenu}
        groupTitle={contextMenuGroupTitle}
        networkMode={effective.networkMode}
        openInNewTab={effective.openInNewTab}
        isPinned={
          contextMenu ? dockItems.some((d) => d.id === contextMenu.item.id) : false
        }
        reducedMotion={reducedMotion}
        onClose={() => setContextMenu(null)}
        onCopyUrl={(url) => void handleCopyUrl(url)}
        onTogglePin={handleToggleDockPin}
      />

      {/* Lazy-Loaded Command Palette (⌘K) */}
      <Suspense fallback={null}>
        {hasOpenedPalette && (
          <CommandPalette
            open={paletteOpen}
            items={data?.items ?? []}
            groups={orderedGroups}
            activeEngine={activeEngine}
            viewMode={effective.viewMode}
            networkMode={effective.networkMode}
            resolvedTone={resolvedTone}
            openInNewTab={effective.openInNewTab}
            reducedMotion={reducedMotion}
            onClose={() => setPaletteOpen(false)}
            onToggleViewMode={() => {
              const next = effective.viewMode === 'grid' ? 'card' : 'grid';
              prefs.setViewMode(next);
              showToast(next === 'grid' ? '已切换至图标网格模式' : '已切换至详情卡片模式');
            }}
            onToggleNetworkMode={() => {
              const next = effective.networkMode === 'wan' ? 'lan' : 'wan';
              prefs.setNetworkMode(next);
              showToast(next === 'lan' ? '已切换至内网 (LAN) 模式' : '已切换至外网 (WAN) 模式');
            }}
            onOpenSettings={openSettings}
            onCycleWallpaper={handleCycleWallpaper}
            onResetDefaults={() => {
              prefs.resetToDefaults();
              showToast('已恢复站点默认设置');
            }}
          />
        )}
      </Suspense>

      {/* Lazy-Loaded Instrument Surface & Preferences Drawer */}
      <Suspense fallback={null}>
        {hasOpenedSettings && (
          <SettingsDrawer
            open={settingsOpen}
            effective={effective}
            activePresetId={activePresetId}
            hasCustomGroupOrder={prefs.groupOrder !== null}
            reducedMotion={reducedMotion}
            onClose={() => setSettingsOpen(false)}
            onSetViewMode={prefs.setViewMode}
            onSetDensity={prefs.setDensity}
            onSetNetworkMode={prefs.setNetworkMode}
            onSetThemeTone={prefs.setThemeTone}
            onSelectPreset={handleSelectPreset}
            onSetWallpaper={(w) => prefs.setWallpaper(w)}
            onUpdateWallpaperParams={(patch) =>
              prefs.updateWallpaperParams(patch, effective.wallpaper)
            }
            onSetClockShow={prefs.setClockShow}
            onSetClockShowSeconds={prefs.setClockShowSeconds}
            onSetShowDock={prefs.setShowDock}
            onSetOpenInNewTab={prefs.setOpenInNewTab}
            onSetReducedMotion={prefs.setReducedMotion}
            onResetGroupOrder={prefs.resetGroupOrder}
            onResetToDefaults={prefs.resetToDefaults}
            onNotify={showToast}
          />
        )}
      </Suspense>

      {/* Telemetry Feedback Toast */}
      <Toast message={toastMessage} reducedMotion={reducedMotion} />
    </MotionConfig>
  );
}

export default App;
