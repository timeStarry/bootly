import { useCallback, type CSSProperties } from 'react';
import type { BootlyItem, NetworkMode } from '@/types/bootly';
import { extractHostname, resolveSiteUrl, shouldShowLanBadge } from '@/lib/url';
import { useLongPress } from '@/hooks/useLongPress';
import { SiteIcon } from './SiteIcon';
import { LaunchArrowIcon } from './ChromeIcons';

interface DetailCardProps {
  item: BootlyItem;
  slotIndex: number;
  glyphSize: number;
  networkMode: NetworkMode;
  openInNewTab: boolean;
  groupLabel?: string;
  isHighlighted?: boolean;
  onOpenContextMenu: (item: BootlyItem, coords: { x: number; y: number }) => void;
}

/**
 * Lumen Matrix 01 — Single-Surface Detail Card (ZERO box-in-box)
 * - Strict 2px architectural micro-corners
 * - Flush 6x6px 1.5px registration brackets (┌ ┐ └ ┘)
 * - Direct open-canvas 28x28 .lm-glyph left | Title + Description center | Index + ↗ right
 */
export function DetailCard({
  item,
  slotIndex,
  glyphSize,
  networkMode,
  openInNewTab,
  groupLabel,
  isHighlighted = false,
  onOpenContextMenu,
}: DetailCardProps) {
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
  const description = item.description?.trim() || extractHostname(href);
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
      className="lm-surface lm-card group flex items-center gap-3.5 px-3.5 py-3 no-underline select-none cursor-pointer"
      title={item.description ? `${item.title} — ${item.description}` : item.title}
    >
      {/* Flush 6x6px 1.5px Corner Registration Brackets */}
      <span className="lm-brackets" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
      </span>

      {/* Left: Direct Open-Canvas Glyph (ZERO inner box) */}
      <SiteIcon
        itemId={item.id}
        title={item.title}
        icon={item.icon}
        sizePx={glyphSize}
      />

      {/* Center: Title + Inline LAN Telemetry + 2-Line Description */}
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="text-[13.5px] font-medium leading-[1.3] tracking-[-0.005em] truncate"
            style={{ color: 'var(--text-primary)' }}
          >
            {item.title}
          </span>

          {showLan && (
            <span
              className="shrink-0 inline-flex items-center gap-1 text-[9.5px] font-medium tracking-[0.06em] uppercase leading-none"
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
          )}

          {groupLabel && (
            <span
              className="shrink-0 px-1.5 py-[2px] rounded-[2px] text-[10px] leading-none hidden sm:inline-block"
              style={{
                fontFamily: 'var(--font-mono)',
                background: 'var(--surface-subtle)',
                border: '1px solid var(--border-subtle)',
                color: 'var(--text-muted)',
              }}
            >
              {groupLabel}
            </span>
          )}
        </div>

        <p
          className="mt-1 mb-0 text-[11.5px] sm:text-[12px] leading-[1.45] line-clamp-2"
          style={{ color: 'var(--text-secondary)' }}
        >
          {description}
        </p>
      </div>

      {/* Right Telemetry Column: Top Index + Bottom Ballistic ↗ */}
      <div className="self-stretch flex flex-col justify-between items-end shrink-0 pl-1">
        <span className="lm-slot-index text-[9.5px] sm:text-[10px] font-medium tracking-[0.06em] leading-none">
          {indexLabel}
        </span>
        <LaunchArrowIcon size={12} />
      </div>
    </a>
  );
}
