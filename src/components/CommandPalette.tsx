import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CornerDownLeft, RotateCcw, X } from 'lucide-react';
import type {
  BootlyGroup,
  BootlyItem,
  NetworkMode,
  ResolvedTone,
  SearchEngine,
  ViewMode,
} from '@/types/bootly';
import { buildSearchUrl, searchSites } from '@/lib/search';
import { extractHostname, resolveSiteUrl, shouldShowLanBadge } from '@/lib/url';
import { REDUCED_TRANSITION, SPRING_DETENT, SPRING_OVERLAY } from '@/lib/motion';
import { SiteIcon } from './SiteIcon';
import {
  ApertureIcon,
  NetworkRadarIcon,
  SearchViewfinderIcon,
  ThemeDialIcon,
  ViewModeIcon,
} from './ChromeIcons';

interface CommandPaletteProps {
  open: boolean;
  items: BootlyItem[];
  groups: BootlyGroup[];
  activeEngine: SearchEngine;
  viewMode: ViewMode;
  networkMode: NetworkMode;
  resolvedTone: ResolvedTone;
  openInNewTab: boolean;
  reducedMotion: boolean;
  onClose: () => void;
  onToggleViewMode: () => void;
  onToggleNetworkMode: () => void;
  onOpenSettings: () => void;
  onCycleWallpaper: () => void;
  onResetDefaults: () => void;
}

type PaletteEntry =
  | { kind: 'site'; id: string; item: BootlyItem; groupTitle: string }
  | {
      kind: 'action';
      id: string;
      title: string;
      subtitle: string;
      shortcut?: string;
      icon: React.ReactNode;
      run: () => void;
    }
  | { kind: 'web'; id: string; query: string };

export function CommandPalette({
  open,
  items,
  groups,
  activeEngine,
  viewMode,
  networkMode,
  resolvedTone,
  openInNewTab,
  reducedMotion,
  onClose,
  onToggleViewMode,
  onToggleNetworkMode,
  onOpenSettings,
  onCycleWallpaper,
  onResetDefaults,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setSelectedIndex(0);
      const t = window.setTimeout(() => inputRef.current?.focus(), 20);
      return () => window.clearTimeout(t);
    }
    return undefined;
  }, [open]);

  const quickActions: Extract<PaletteEntry, { kind: 'action' }>[] = useMemo(
    () => [
      {
        kind: 'action',
        id: 'act-view-mode',
        title: viewMode === 'grid' ? '切换到卡片详情视图' : '切换到应用图标视图',
        subtitle: `当前模式：${viewMode === 'grid' ? '图标网格' : '详情卡片'}`,
        shortcut: 'V',
        icon: (
          <ViewModeIcon
            mode={viewMode === 'grid' ? 'card' : 'grid'}
            size={16}
            reducedMotion={reducedMotion}
          />
        ),
        run: () => {
          onToggleViewMode();
          onClose();
        },
      },
      {
        kind: 'action',
        id: 'act-network',
        title: networkMode === 'wan' ? '切换到内网 (LAN) 模式' : '切换到外网 (WAN) 模式',
        subtitle: `当前路由：${networkMode === 'lan' ? '内网优先' : '外网优先'}`,
        shortcut: 'L',
        icon: (
          <NetworkRadarIcon
            mode={networkMode === 'wan' ? 'lan' : 'wan'}
            size={15}
            reducedMotion={reducedMotion}
          />
        ),
        run: () => {
          onToggleNetworkMode();
          onClose();
        },
      },
      {
        kind: 'action',
        id: 'act-preset',
        title: '轮换下一个仪器表面预设',
        subtitle: '在 4 套 Lumen Matrix 01 预设间切换',
        icon: <ThemeDialIcon tone={resolvedTone} size={16} reducedMotion={reducedMotion} />,
        run: () => {
          onCycleWallpaper();
        },
      },
      {
        kind: 'action',
        id: 'act-settings',
        title: '打开仪器表面与偏好设置',
        subtitle: '调整表面预设、自定义壁纸、密度与遥测显示',
        icon: <ApertureIcon size={16} reducedMotion={reducedMotion} />,
        run: () => {
          onClose();
          onOpenSettings();
        },
      },
      {
        kind: 'action',
        id: 'act-reset',
        title: '恢复站点默认设置',
        subtitle: '清除本地浏览器偏好覆盖与自定义排序',
        icon: <RotateCcw size={15} strokeWidth={1.7} />,
        run: () => {
          onResetDefaults();
          onClose();
        },
      },
    ],
    [
      viewMode,
      networkMode,
      resolvedTone,
      reducedMotion,
      onToggleViewMode,
      onToggleNetworkMode,
      onOpenSettings,
      onCycleWallpaper,
      onResetDefaults,
      onClose,
    ],
  );

  const entries = useMemo<PaletteEntry[]>(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      const groupMap = new Map(groups.map((g) => [g.id, g.title]));
      const topSites: PaletteEntry[] = items.slice(0, 6).map((item) => ({
        kind: 'site',
        id: `site-${item.id}`,
        item,
        groupTitle: groupMap.get(item.groupId) ?? '',
      }));
      return [...topSites, ...quickActions];
    }

    const lower = trimmed.toLowerCase();
    const matchedSites: PaletteEntry[] = searchSites(items, groups, trimmed, 10).map((m) => ({
      kind: 'site',
      id: `site-${m.item.id}`,
      item: m.item,
      groupTitle: m.groupTitle,
    }));

    const matchedActions = quickActions.filter(
      (a) =>
        a.title.toLowerCase().includes(lower) || a.subtitle.toLowerCase().includes(lower),
    );

    return [
      ...matchedSites,
      ...matchedActions,
      { kind: 'web', id: 'web-search', query: trimmed },
    ];
  }, [query, items, groups, quickActions]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  useEffect(() => {
    const row = listRef.current?.querySelector<HTMLElement>(`[data-idx="${selectedIndex}"]`);
    row?.scrollIntoView({ block: 'nearest' });
  }, [selectedIndex]);

  const executeEntry = (entry: PaletteEntry | undefined) => {
    if (!entry) return;
    if (entry.kind === 'action') {
      entry.run();
      return;
    }
    if (entry.kind === 'web') {
      const url = buildSearchUrl(activeEngine, entry.query);
      if (url) {
        window.open(url, '_blank', 'noopener,noreferrer');
        onClose();
      }
      return;
    }
    const url = resolveSiteUrl(entry.item, networkMode);
    if (url !== '#') {
      const newTab = entry.item.openInNewTab ?? openInNewTab;
      if (newTab) {
        window.open(url, '_blank', 'noopener,noreferrer');
      } else {
        window.location.assign(url);
      }
      onClose();
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 flex items-start justify-center pt-[10vh] sm:pt-[13vh] px-4"
          style={{ zIndex: 'var(--z-modal)' }}
          role="dialog"
          aria-modal="true"
          aria-label="快速命令面板"
        >
          {/* Backdrop Dim */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="fixed inset-0"
            style={{
              background: 'var(--backdrop-dim)',
              backdropFilter: 'blur(6px)',
              WebkitBackdropFilter: 'blur(6px)',
            }}
          />

          {/* 4px-Corner Instrument Command Palette */}
          <motion.div
            initial={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: -10 }}
            animate={reducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.98, y: -6 }}
            transition={reducedMotion ? REDUCED_TRANSITION : SPRING_OVERLAY}
            className="lm-panel relative w-full max-w-[580px] overflow-hidden flex flex-col max-h-[72dvh]"
          >
            {/* Top Search Aperture */}
            <div
              className="flex items-center gap-3 px-4 h-[50px] shrink-0"
              style={{ borderBottom: '1px solid var(--divider-hairline)' }}
            >
              <SearchViewfinderIcon
                active={true}
                size={17}
                reducedMotion={reducedMotion}
                className="shrink-0"
              />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    e.preventDefault();
                    onClose();
                  } else if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setSelectedIndex((i) => (entries.length ? (i + 1) % entries.length : 0));
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setSelectedIndex((i) =>
                      entries.length ? (i - 1 + entries.length) % entries.length : 0,
                    );
                  } else if (e.key === 'Enter') {
                    e.preventDefault();
                    if (e.shiftKey && query.trim()) {
                      executeEntry({ kind: 'web', id: 'web-search', query: query.trim() });
                    } else {
                      executeEntry(entries[selectedIndex]);
                    }
                  }
                }}
                placeholder="快速跳转站点、执行命令或搜索网页..."
                aria-label="命令面板搜索"
                autoComplete="off"
                spellCheck={false}
                className="flex-1 bg-transparent border-0 outline-none text-[14.5px] placeholder:text-[var(--text-muted)]"
                style={{ color: 'var(--text-primary)' }}
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    inputRef.current?.focus();
                  }}
                  className="w-6 h-6 rounded-[2px] flex items-center justify-center cursor-pointer hover:bg-[var(--surface-active-fill)]"
                  style={{ color: 'var(--text-muted)' }}
                  aria-label="清空"
                >
                  <X size={13} />
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="lm-keycap px-1.5 py-0.5 text-[10px] font-medium cursor-pointer hover:text-[var(--text-primary)]"
              >
                ESC
              </button>
            </div>

            {/* Results & Quick Actions */}
            <div ref={listRef} className="overflow-y-auto p-1.5 flex flex-col gap-0.5">
              {entries.map((entry, idx) => {
                const isActive = idx === selectedIndex;
                return (
                  <button
                    key={entry.id}
                    data-idx={idx}
                    type="button"
                    onMouseEnter={() => setSelectedIndex(idx)}
                    onClick={() => executeEntry(entry)}
                    className="lm-surface relative w-full min-h-[44px] px-3 py-2 rounded-[2px] flex items-center gap-3 text-left cursor-pointer transition-colors"
                    style={{
                      background: isActive ? 'var(--surface-active-fill)' : 'transparent',
                    }}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="lm-cmd-bar"
                        transition={reducedMotion ? REDUCED_TRANSITION : SPRING_DETENT}
                        className="absolute left-0 top-1 bottom-1 w-[2px] rounded-none"
                        style={{ background: 'var(--accent-primary)' }}
                        aria-hidden="true"
                      />
                    )}

                    <div className="relative z-10 flex items-center gap-3 w-full min-w-0">
                      {entry.kind === 'site' ? (
                        <>
                          <SiteIcon
                            itemId={entry.item.id}
                            title={entry.item.title}
                            icon={entry.item.icon}
                            sizePx={20}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className="text-[13px] font-medium truncate"
                                style={{ color: 'var(--text-primary)' }}
                              >
                                {entry.item.title}
                              </span>
                              {shouldShowLanBadge(entry.item, networkMode) && (
                                <span
                                  className="inline-flex items-center gap-1 text-[9.5px] font-medium uppercase shrink-0"
                                  style={{
                                    fontFamily: 'var(--font-mono)',
                                    color: 'var(--lan-text)',
                                  }}
                                >
                                  <span
                                    className="w-1 h-1 rounded-full"
                                    style={{ background: 'var(--lan-dot)' }}
                                  />
                                  LAN
                                </span>
                              )}
                            </div>
                            <p
                              className="m-0 text-[11.5px] truncate"
                              style={{ color: 'var(--text-secondary)' }}
                            >
                              {entry.item.description || extractHostname(entry.item.url)}
                            </p>
                          </div>
                          <span
                            className="lm-keycap text-[10px] px-1.5 py-0.5 shrink-0"
                          >
                            {entry.groupTitle}
                          </span>
                        </>
                      ) : entry.kind === 'action' ? (
                        <>
                          <span
                            className="w-5 h-5 flex items-center justify-center shrink-0"
                            style={{
                              color: isActive ? 'var(--accent-primary)' : 'var(--icon-primary)',
                            }}
                          >
                            {entry.icon}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div
                              className="text-[13px] font-medium truncate"
                              style={{ color: 'var(--text-primary)' }}
                            >
                              {entry.title}
                            </div>
                            <div
                              className="text-[11.5px] truncate"
                              style={{ color: 'var(--text-secondary)' }}
                            >
                              {entry.subtitle}
                            </div>
                          </div>
                          {entry.shortcut && (
                            <span className="lm-keycap px-1.5 py-0.5 text-[10px] shrink-0">
                              {entry.shortcut}
                            </span>
                          )}
                        </>
                      ) : (
                        <>
                          <span
                            className="w-5 h-5 flex items-center justify-center shrink-0"
                            style={{ color: 'var(--accent-primary)' }}
                          >
                            <SearchViewfinderIcon active={true} size={16} reducedMotion={reducedMotion} />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div
                              className="text-[13px] font-medium truncate"
                              style={{ color: 'var(--text-primary)' }}
                            >
                              使用 {activeEngine.title} 搜索 “{entry.query}”
                            </div>
                            <div
                              className="text-[11.5px]"
                              style={{ color: 'var(--text-secondary)' }}
                            >
                              在新标签页打开外部网页搜索
                            </div>
                          </div>
                          <CornerDownLeft size={13} className="opacity-55 shrink-0" />
                        </>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Footer Keycap Legend */}
            <div
              className="px-4 py-2 flex items-center justify-between text-[10px] tracking-[0.04em] shrink-0"
              style={{
                borderTop: '1px solid var(--divider-hairline)',
                color: 'var(--text-muted)',
                fontFamily: 'var(--font-mono)',
              }}
            >
              <span>↑↓ 选择 · ↵ 打开 · ESC 关闭</span>
              <span>SHIFT+↵ 网页搜索</span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
