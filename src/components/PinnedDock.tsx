import { useCallback, useState, type CSSProperties } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { BootlyItem, NetworkMode } from '@/types/bootly';
import { resolveSiteUrl } from '@/lib/url';
import { REDUCED_TRANSITION } from '@/lib/motion';
import { useLongPress } from '@/hooks/useLongPress';
import { useMediaQuery } from '@/hooks/useReducedMotion';
import { SiteIcon } from './SiteIcon';
import { SearchViewfinderIcon } from './ChromeIcons';

interface PinnedDockProps {
  items: BootlyItem[];
  networkMode: NetworkMode;
  openInNewTab: boolean;
  reducedMotion: boolean;
  hiddenOnMobileFocus: boolean;
  onOpenCommandPalette: () => void;
  onOpenContextMenu: (item: BootlyItem, coords: { x: number; y: number }) => void;
}

interface DockSlotProps {
  item: BootlyItem;
  glyphSize: number;
  networkMode: NetworkMode;
  openInNewTab: boolean;
  reducedMotion: boolean;
  isFinePointer: boolean;
  onOpenContextMenu: (item: BootlyItem, coords: { x: number; y: number }) => void;
}

function DockSlot({
  item,
  glyphSize,
  networkMode,
  openInNewTab,
  reducedMotion,
  isFinePointer,
  onOpenContextMenu,
}: DockSlotProps) {
  const [hovered, setHovered] = useState(false);
  const href = resolveSiteUrl(item, networkMode);
  const useNewTab = item.openInNewTab ?? openInNewTab;

  const handleLongPress = useCallback(
    (coords: { x: number; y: number }) => {
      onOpenContextMenu(item, coords);
    },
    [item, onOpenContextMenu],
  );
  const longPress = useLongPress({ onLongPress: handleLongPress });

  return (
    <div className="relative flex flex-col items-center shrink-0">
      {/* Unclipped 2px-corner mono tooltip floating 8px above the Dock */}
      <AnimatePresence>
        {hovered && isFinePointer && (
          <motion.div
            initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 4 }}
            animate={reducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 4 }}
            transition={reducedMotion ? REDUCED_TRANSITION : { duration: 0.12 }}
            className="lm-panel pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2 px-2 py-1 rounded-[2px] text-[11px] font-medium whitespace-nowrap"
            style={{
              color: 'var(--text-primary)',
              fontFamily: 'var(--font-mono)',
              zIndex: 'var(--z-drag)',
            }}
          >
            {item.title}
          </motion.div>
        )}
      </AnimatePresence>

      <a
        href={href}
        target={useNewTab ? '_blank' : undefined}
        rel={useNewTab ? 'noopener noreferrer' : undefined}
        draggable={false}
        onPointerEnter={() => setHovered(true)}
        onPointerLeave={() => setHovered(false)}
        onContextMenu={(e) => {
          e.preventDefault();
          onOpenContextMenu(item, { x: e.clientX, y: e.clientY });
        }}
        onClick={(e) => {
          if (longPress.consumeTriggered()) {
            e.preventDefault();
          }
        }}
        {...longPress.handlers}
        className="lm-surface relative w-[38px] h-[38px] sm:w-10 sm:h-10 rounded-[2px] flex items-center justify-center no-underline cursor-pointer transition-all duration-150 hover:bg-[var(--surface-active-fill)] active:scale-[0.95]"
        style={
          {
            '--tile-brand':
              item.icon.color && /^#[0-9a-fA-F]{6}$/.test(item.icon.color)
                ? item.icon.color
                : 'var(--accent-primary)',
            transform:
              hovered && isFinePointer && !reducedMotion ? 'translateY(-2px)' : undefined,
          } as CSSProperties
        }
        aria-label={item.title}
      >
        <span className="lm-brackets lm-brackets-sm" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
        </span>

        <SiteIcon
          itemId={item.id}
          title={item.title}
          icon={item.icon}
          sizePx={glyphSize}
        />
      </a>
    </div>
  );
}

/**
 * Lumen Matrix 01 — Machined Floating Pinned Dock
 * - Centered mathematically via `inset-x-0 flex justify-center` (0px offset across all viewports)
 * - 4px outer shell, 2px inner slots, direct 24x24px (22px mobile) open-canvas glyphs
 */
export function PinnedDock({
  items,
  networkMode,
  openInNewTab,
  reducedMotion,
  hiddenOnMobileFocus,
  onOpenCommandPalette,
  onOpenContextMenu,
}: PinnedDockProps) {
  const [cmdHovered, setCmdHovered] = useState(false);
  const isMobile = useMediaQuery('(max-width: 639px)');
  const isFinePointer = useMediaQuery('(hover: hover) and (pointer: fine)');

  const visibleItems = isMobile ? items.slice(0, 5) : items;
  const glyphSize = isMobile ? 22 : 24;
  const shouldTuck = isMobile && hiddenOnMobileFocus;

  return (
    <div
      className="fixed inset-x-0 px-3 flex justify-center pointer-events-none transition-all duration-150"
      style={{
        bottom: 'max(16px, env(safe-area-inset-bottom))',
        zIndex: 'var(--z-chrome)',
        transform: shouldTuck ? 'translateY(115%)' : 'translateY(0)',
        opacity: shouldTuck ? 0 : 1,
      }}
    >
      <nav
        aria-label="常用固定快捷栏"
        className="lm-dock-shell pointer-events-auto p-1.5 flex items-center gap-1 max-w-full overflow-visible"
      >
        {visibleItems.map((item) => (
          <DockSlot
            key={item.id}
            item={item}
            glyphSize={glyphSize}
            networkMode={networkMode}
            openInNewTab={openInNewTab}
            reducedMotion={reducedMotion}
            isFinePointer={isFinePointer}
            onOpenContextMenu={onOpenContextMenu}
          />
        ))}

        {visibleItems.length > 0 && (
          <span
            className="w-px h-5 mx-1 shrink-0"
            style={{ background: 'var(--divider-hairline)' }}
            aria-hidden="true"
          />
        )}

        {/* Quick Command Palette Slot (single-line ⌘K + SearchViewfinderIcon) */}
        <button
          type="button"
          onClick={onOpenCommandPalette}
          onPointerEnter={() => setCmdHovered(true)}
          onPointerLeave={() => setCmdHovered(false)}
          className="lm-surface relative h-[38px] sm:h-10 px-2.5 rounded-[2px] shrink-0 flex items-center justify-center gap-1.5 cursor-pointer transition-colors hover:bg-[var(--surface-active-fill)] active:scale-[0.95]"
          style={{
            color: 'var(--text-primary)',
          }}
          title="命令面板 (⌘K / Ctrl+K)"
          aria-label="打开快速命令面板"
        >
          <span className="lm-brackets lm-brackets-sm" aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
          </span>
          <SearchViewfinderIcon
            active={cmdHovered}
            size={15}
            reducedMotion={reducedMotion}
          />
          <span
            className="text-[10.5px] font-medium leading-none tracking-[0.04em] whitespace-nowrap"
            style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-secondary)' }}
          >
            ⌘K
          </span>
        </button>
      </nav>
    </div>
  );
}
