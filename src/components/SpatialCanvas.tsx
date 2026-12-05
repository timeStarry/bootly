import { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CornerDownLeft, X } from 'lucide-react';
import type {
  BootlyGroup,
  BootlyItem,
  GridDensity,
  NetworkMode,
  SearchEngine,
  ViewMode,
} from '@/types/bootly';
import type { SearchMatch } from '@/lib/search';
import { EASE_INSTRUMENT, REDUCED_TRANSITION, SPRING_PAGE } from '@/lib/motion';
import { useMediaQuery } from '@/hooks/useReducedMotion';
import { AppTile } from './AppTile';
import { DetailCard } from './DetailCard';
import { GroupIcon } from './GroupIcon';
import { SearchViewfinderIcon } from './ChromeIcons';

interface SpatialCanvasProps {
  groups: BootlyGroup[];
  itemsByGroup: Record<string, BootlyItem[]>;
  activeGroupId: string;
  direction: number;
  viewMode: ViewMode;
  density: GridDensity;
  networkMode: NetworkMode;
  openInNewTab: boolean;
  reducedMotion: boolean;
  searchQuery: string;
  searchMatches: SearchMatch[];
  highlightedResultIndex: number;
  activeEngine: SearchEngine;
  onSwipeStep: (delta: -1 | 1) => void;
  onClearSearch: () => void;
  onWebSearch: () => void;
  onOpenContextMenu: (item: BootlyItem, coords: { x: number; y: number }) => void;
}

const pageVariants = {
  enter: (ctx: { dir: number; reduced: boolean }) =>
    ctx.reduced ? { opacity: 0 } : { x: ctx.dir * 32, opacity: 0 },
  center: { x: 0, opacity: 1 },
  exit: (ctx: { dir: number; reduced: boolean }) =>
    ctx.reduced
      ? { opacity: 0 }
      : {
          x: -ctx.dir * 28,
          opacity: 0,
          transition: { duration: 0.16, ease: EASE_INSTRUMENT },
        },
};

export function SpatialCanvas({
  groups,
  itemsByGroup,
  activeGroupId,
  direction,
  viewMode,
  density,
  networkMode,
  openInNewTab,
  reducedMotion,
  searchQuery,
  searchMatches,
  highlightedResultIndex,
  activeEngine,
  onSwipeStep,
  onClearSearch,
  onWebSearch,
  onOpenContextMenu,
}: SpatialCanvasProps) {
  const isDesktop = useMediaQuery('(min-width: 1024px)');
  const isTablet = useMediaQuery('(min-width: 640px)');

  const gridGlyphSize = isDesktop ? 32 : isTablet ? 30 : 28;
  const cardGlyphSize = isDesktop ? 28 : isTablet ? 26 : 24;

  // Touch horizontal swipe state for spatial category flipping
  const [swipeOffset, setSwipeOffset] = useState(0);
  const swipeRef = useRef<{
    startX: number;
    startY: number;
    startTime: number;
    locked: 'x' | 'y' | null;
    lastX: number;
  } | null>(null);

  const isSearching = searchQuery.trim().length > 0;
  const tabSequence = ['all', ...groups.map((g) => g.id)];
  const currentTabIndex = tabSequence.indexOf(activeGroupId);

  const handleTouchStart = (e: React.TouchEvent<HTMLElement>) => {
    if (isSearching || e.touches.length !== 1) return;
    const t = e.touches[0]!;
    swipeRef.current = {
      startX: t.clientX,
      startY: t.clientY,
      startTime: performance.now(),
      locked: null,
      lastX: t.clientX,
    };
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLElement>) => {
    const state = swipeRef.current;
    if (!state || e.touches.length !== 1) return;
    const t = e.touches[0]!;
    const dx = t.clientX - state.startX;
    const dy = t.clientY - state.startY;
    state.lastX = t.clientX;

    if (!state.locked) {
      if (Math.abs(dx) > 10 && Math.abs(dx) > 1.3 * Math.abs(dy)) {
        state.locked = 'x';
      } else if (Math.abs(dy) > 10) {
        state.locked = 'y';
      }
    }

    if (state.locked === 'x') {
      const atStart = currentTabIndex <= 0 && dx > 0;
      const atEnd = currentTabIndex >= tabSequence.length - 1 && dx < 0;
      const dampened = atStart || atEnd ? dx * 0.24 : dx * 0.72;
      setSwipeOffset(reducedMotion ? 0 : dampened);
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLElement>) => {
    const state = swipeRef.current;
    swipeRef.current = null;
    setSwipeOffset(0);

    if (!state || state.locked !== 'x') return;
    const dx = state.lastX - state.startX;
    const elapsed = Math.max(1, performance.now() - state.startTime);
    const vx = (dx / elapsed) * 1000;
    const width = e.currentTarget.clientWidth || 360;

    if (Math.abs(dx) > width * 0.2 || Math.abs(vx) > 420) {
      if (dx < 0 && currentTabIndex < tabSequence.length - 1) {
        onSwipeStep(1);
      } else if (dx > 0 && currentTabIndex > 0) {
        onSwipeStep(-1);
      }
    }
  };

  const gridClass = viewMode === 'grid' ? 'bootly-grid-app' : 'bootly-grid-card';

  const renderItems = (
    items: BootlyItem[],
    options?: {
      highlightIndex?: number;
      groupTitleMap?: Map<string, string>;
    },
  ) => (
    <div className={gridClass} data-density={density}>
      {items.map((item, idx) =>
        viewMode === 'grid' ? (
          <AppTile
            key={item.id}
            item={item}
            slotIndex={idx + 1}
            glyphSize={gridGlyphSize}
            networkMode={networkMode}
            openInNewTab={openInNewTab}
            isHighlighted={options?.highlightIndex === idx}
            onOpenContextMenu={onOpenContextMenu}
          />
        ) : (
          <DetailCard
            key={item.id}
            item={item}
            slotIndex={idx + 1}
            glyphSize={cardGlyphSize}
            networkMode={networkMode}
            openInNewTab={openInNewTab}
            groupLabel={options?.groupTitleMap?.get(item.groupId)}
            isHighlighted={options?.highlightIndex === idx}
            onOpenContextMenu={onOpenContextMenu}
          />
        ),
      )}
    </div>
  );

  // 1. Instant Cross-Category Search Results Mode
  if (isSearching) {
    const groupTitleMap = new Map(groups.map((g) => [g.id, g.title]));

    return (
      <main
        className="w-full max-w-[1060px] xl:max-w-[1240px] mx-auto px-3.5 sm:px-5 lg:px-7 xl:px-9 pt-12 sm:pt-11 flex-1"
        style={{ zIndex: 'var(--z-stage)' }}
      >
        {searchMatches.length === 0 ? (
          <motion.div
            initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
            animate={reducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
            transition={reducedMotion ? REDUCED_TRANSITION : { duration: 0.2, ease: EASE_INSTRUMENT }}
            className="lm-panel max-w-[440px] mx-auto mt-10 p-7 flex flex-col items-center text-center gap-4"
          >
            <SearchViewfinderIcon
              active={false}
              size={32}
              reducedMotion={reducedMotion}
              className="opacity-55"
            />
            <div>
              <p
                className="m-0 text-[11px] font-semibold tracking-[0.08em] uppercase"
                style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-muted)' }}
              >
                NO MATCHING NODES
              </p>
              <p className="mt-1.5 mb-0 text-[13px]" style={{ color: 'var(--text-secondary)' }}>
                没有与 “{searchQuery.trim()}” 匹配的本地书签
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 mt-1">
              <button
                type="button"
                onClick={onWebSearch}
                className="lm-control px-3.5 py-2 inline-flex items-center gap-2 text-[12.5px] font-medium cursor-pointer"
                style={{
                  color: 'var(--text-primary)',
                  borderColor: 'var(--accent-primary)',
                }}
              >
                <span>按 Enter 使用 {activeEngine.title} 搜索</span>
                <CornerDownLeft size={12} className="opacity-70" />
              </button>
              <button
                type="button"
                onClick={onClearSearch}
                className="lm-control px-3 py-2 inline-flex items-center gap-1.5 text-[12.5px] cursor-pointer"
                style={{ color: 'var(--text-secondary)' }}
              >
                <X size={12} />
                <span>清除筛选</span>
              </button>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key={`search-${viewMode}`}
            initial={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.99 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={reducedMotion ? REDUCED_TRANSITION : { duration: 0.18, ease: EASE_INSTRUMENT }}
          >
            {renderItems(
              searchMatches.map((m) => m.item),
              { highlightIndex: highlightedResultIndex, groupTitleMap },
            )}
          </motion.div>
        )}
      </main>
    );
  }

  const activeGroup = groups.find((g) => g.id === activeGroupId);
  const activeGroupIndex = groups.findIndex((g) => g.id === activeGroupId);
  const activeItems = activeGroup ? itemsByGroup[activeGroup.id] ?? [] : [];

  return (
    <main
      className="w-full max-w-[1060px] xl:max-w-[1240px] mx-auto px-3.5 sm:px-5 lg:px-7 xl:px-9 pt-4 sm:pt-5 flex-1 overflow-x-clip"
      style={{ zIndex: 'var(--z-stage)' }}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      <div
        style={{
          transform: swipeOffset !== 0 ? `translate3d(${swipeOffset}px, 0, 0)` : undefined,
          transition: swipeOffset === 0 ? 'transform 200ms var(--ease-instrument)' : 'none',
        }}
      >
        <AnimatePresence
          mode="popLayout"
          initial={false}
          custom={{ dir: direction, reduced: reducedMotion }}
        >
          <motion.section
            key={`${activeGroupId}-${viewMode}`}
            custom={{ dir: direction, reduced: reducedMotion }}
            variants={pageVariants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={reducedMotion ? REDUCED_TRANSITION : SPRING_PAGE}
            aria-label={activeGroupId === 'all' ? '全部站点' : activeGroup?.title ?? '站点列表'}
          >
            {activeGroupId === 'all' ? (
              /* 2. '00 全部' Virtual Grouped Matrix */
              <div className="flex flex-col gap-7 sm:gap-9">
                {groups.map((group, gIdx) => {
                  const groupItems = itemsByGroup[group.id] ?? [];
                  if (groupItems.length === 0) return null;
                  const sectorCode = String(gIdx + 1).padStart(2, '0');
                  return (
                    <div key={group.id} className="flex flex-col gap-2.5">
                      <div className="flex items-center gap-2 pb-1.5 border-b border-[var(--divider-hairline)]">
                        <span
                          className="text-[10.5px] font-medium tabular-nums"
                          style={{
                            fontFamily: 'var(--font-mono)',
                            color: 'var(--accent-primary)',
                          }}
                        >
                          {sectorCode}
                        </span>
                        <GroupIcon
                          name={group.icon}
                          size={13.5}
                          className="opacity-70"
                        />
                        <h2
                          className="m-0 text-[12.5px] font-semibold tracking-[0.02em]"
                          style={{ color: 'var(--text-primary)' }}
                        >
                          {group.title}
                        </h2>
                        <span
                          className="ml-auto text-[10.5px] tabular-nums"
                          style={{
                            color: 'var(--text-muted)',
                            fontFamily: 'var(--font-mono)',
                          }}
                        >
                          {String(groupItems.length).padStart(2, '0')} ITEMS
                        </span>
                      </div>
                      {renderItems(groupItems)}
                    </div>
                  );
                })}
              </div>
            ) : activeItems.length === 0 ? (
              /* Empty Category Diagnostic Panel */
              <div className="lm-panel max-w-[380px] mx-auto mt-10 p-7 flex flex-col items-center text-center gap-3">
                <span
                  className="text-[11px] font-semibold tracking-[0.08em] uppercase"
                  style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-muted)' }}
                >
                  EMPTY SECTOR // 00 ITEMS
                </span>
                <p className="m-0 text-[13.5px] font-medium" style={{ color: 'var(--text-primary)' }}>
                  该分类暂无站点
                </p>
                <p
                  className="m-0 text-[11.5px]"
                  style={{ color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}
                >
                  bootly site add --group {activeGroupId} ...
                </p>
              </div>
            ) : (
              /* 3. Single Category Precision Sector */
              <div>
                <div className="flex items-center justify-between gap-2 pb-2 mb-3 border-b border-[var(--divider-hairline)]">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="text-[11px] font-semibold tabular-nums"
                      style={{
                        fontFamily: 'var(--font-mono)',
                        color: 'var(--accent-primary)',
                      }}
                    >
                      {String(activeGroupIndex + 1).padStart(2, '0')}
                    </span>
                    <span
                      className="text-[13px] font-semibold tracking-[0.02em] truncate"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {activeGroup?.title}
                    </span>
                    <span
                      className="text-[10.5px] tabular-nums"
                      style={{
                        color: 'var(--text-muted)',
                        fontFamily: 'var(--font-mono)',
                      }}
                    >
                      / {String(activeItems.length).padStart(2, '0')}
                    </span>
                  </div>
                  <span
                    className="hidden sm:inline text-[10.5px] tracking-[0.02em] select-none"
                    style={{
                      color: 'var(--text-muted)',
                      fontFamily: 'var(--font-mono)',
                    }}
                  >
                    [ ] 切换分类 · V 切换视图 · 右键更多
                  </span>
                </div>

                {renderItems(activeItems)}
              </div>
            )}
          </motion.section>
        </AnimatePresence>
      </div>
    </main>
  );
}
