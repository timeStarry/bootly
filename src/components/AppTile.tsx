import { useCallback, type CSSProperties } from 'react';
import type { BootlyItem, NetworkMode } from '@/types/bootly';
import { resolveSiteUrl, shouldShowLanBadge } from '@/lib/url';
import { useLongPress } from '@/hooks/useLongPress';
import { SiteIcon } from './SiteIcon';
import { LaunchArrowIcon } from './ChromeIcons';

interface AppTileProps {
  item: BootlyItem;
  slotIndex: number;
  glyphSize: number;
  networkMode: NetworkMode;
  openInNewTab: boolean;
  isHighlighted?: boolean;
  onOpenContextMenu: (item: BootlyItem, coords: { x: number; y: number }) => void;
}

/**
 * Lumen Matrix 01 — Single-Surface Tactile App Tile (ZERO box-in-box)
 * - Strict 2px architectural micro-corners
 * - Flush 6x6px 1.5px registration brackets (┌ ┐ └ ┘) snapping inward on hover/focus
 * - Direct open-canvas .lm-glyph sitting cleanly on --surface-tile
 */
export function AppTile({
  item,
  slotIndex,
  glyphSize,
  networkMode,
  openInNewTab,
  isHighlighted = false,
  onOpenContextMenu,
}: AppTileProps) {
  const href = resolveSiteUrl(item, networkMode);
  const showLan = shouldShowLanBadge(item, networkMode);
  const useNewTab = item.openInNewTab ?? openInNewTab;
  const indexLabel = String(slotIndex).padStart(2, '0');

  const handleLongPress = useCallback(
    (coords: { x: number; y: number }) => {
      onOpenContextMenu(item, coords);
    },
    [item, onOpenContextMenu],
  );

  const longPress = useLongPress({ onLongPress: handleLongPress });
  const tileBrandColor =
    item.icon.color && /^#[0-9a-fA-F]{6}$/.test(item.icon.color)
      ? item.icon.color
      : 'var(--accent-primary)';
  const brandStyle = { '--tile-brand': tileBrandColor } as CSSProperties;

  return (
    <a
      href={href}
      target={useNewTab ? '_blank' : undefined}
      rel={useNewTab ? 'noopener noreferrer' : undefined}
      draggable={false}
      data-highlighted={isHighlighted ? 'true' : undefined}
      style={brandStyle}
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
      className="lm-surface lm-tile group flex flex-col justify-between p-2.5 pb-3 no-underline select-none cursor-pointer"
      title={item.description ? `${item.title} — ${item.description}` : item.title}
    >
      {/* Flush 6x6px 1.5px Corner Registration Brackets */}
      <span className="lm-brackets" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
      </span>

      {/* Top Micro-Telemetry Row: Index Left | ● LAN or ↗ Right */}
      <div className="h-[15px] flex items-center justify-between gap-1">
        <span className="lm-slot-index text-[9.5px] sm:text-[10px] font-medium tracking-[0.06em] leading-none">
          {indexLabel}
        </span>

        {showLan ? (
          <span
            className="inline-flex items-center gap-1 text-[9.5px] font-medium tracking-[0.06em] uppercase leading-none"
            style={{
              fontFamily: 'var(--font-mono)',
              color: 'var(--lan-text)',
            }}
            title={item.lanOnly ? '仅内网可访问' : '当前使用内网地址'}
          >
            <span
              className="w-1 h-1 rounded-full shrink-0"
              style={{ background: 'var(--lan-dot)' }}
              aria-hidden="true"
            />
            <span>LAN</span>
          </span>
        ) : (
          <LaunchArrowIcon size={11} />
        )}
      </div>

      {/* Center Open-Canvas Glyph Zone (ZERO inner square box) */}
      <div className="flex-1 flex items-center justify-center py-2">
        <SiteIcon
          itemId={item.id}
          title={item.title}
          icon={item.icon}
          sizePx={glyphSize}
        />
      </div>

      {/* Bottom Centered Label (max 2 lines) */}
      <span
        className="w-full text-center text-[11.5px] sm:text-[12px] lg:text-[12.5px] font-medium leading-[1.3] line-clamp-2 break-words"
        style={{ color: 'var(--text-primary)' }}
      >
        {item.title}
      </span>
    </a>
  );
}
