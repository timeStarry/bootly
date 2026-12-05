import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  Copy,
  ExternalLink,
  Info,
  Network,
  Pin,
  PinOff,
  Tag,
  X,
} from 'lucide-react';
import type { BootlyItem, NetworkMode } from '@/types/bootly';
import { extractHostname, getAlternateUrl, resolveSiteUrl } from '@/lib/url';
import { REDUCED_TRANSITION, SPRING_OVERLAY } from '@/lib/motion';
import { useMediaQuery } from '@/hooks/useReducedMotion';
import { SiteIcon } from './SiteIcon';

export interface ContextMenuState {
  item: BootlyItem;
  coords: { x: number; y: number };
}

interface ContextMenuProps {
  state: ContextMenuState | null;
  groupTitle: string;
  networkMode: NetworkMode;
  openInNewTab: boolean;
  isPinned: boolean;
  reducedMotion: boolean;
  onClose: () => void;
  onCopyUrl: (url: string) => void;
  onTogglePin: (item: BootlyItem) => void;
}

export function ContextMenu({
  state,
  groupTitle,
  networkMode,
  openInNewTab,
  isPinned,
  reducedMotion,
  onClose,
  onCopyUrl,
  onTogglePin,
}: ContextMenuProps) {
  const isMobile = useMediaQuery('(max-width: 639px)');
  const [showDetails, setShowDetails] = useState(false);
  const [copiedInline, setCopiedInline] = useState(false);

  useEffect(() => {
    setShowDetails(false);
    setCopiedInline(false);
  }, [state?.item.id]);

  useEffect(() => {
    if (!state) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [state, onClose]);

  const item = state?.item ?? null;
  const primaryUrl = item ? resolveSiteUrl(item, networkMode) : '#';
  const altUrl = item ? getAlternateUrl(item, networkMode) : null;

  const menuWidth = showDetails ? 276 : 240;
  const approxHeight = showDetails ? 380 : 280;
  const margin = 12;

  let left = state?.coords.x ?? 0;
  let top = state?.coords.y ?? 0;
  if (typeof window !== 'undefined' && state) {
    left = Math.min(Math.max(margin, state.coords.x), window.innerWidth - menuWidth - margin);
    top = Math.min(Math.max(margin, state.coords.y), window.innerHeight - approxHeight - margin);
  }

  const openUrl = (url: string, newTab: boolean) => {
    if (url === '#') return;
    if (newTab) {
      window.open(url, '_blank', 'noopener,noreferrer');
    } else {
      window.location.assign(url);
    }
    onClose();
  };

  const handleCopy = () => {
    if (!item || primaryUrl === '#') return;
    onCopyUrl(primaryUrl);
    setCopiedInline(true);
    window.setTimeout(() => {
      onClose();
    }, 480);
  };

  const renderContent = (activeItem: BootlyItem) => (
    <>
      {/* Header Preview (Direct 20x20px Open-Canvas Glyph) */}
      <div className="flex items-start gap-2.5 px-2.5 py-2">
        <div className="mt-0.5 shrink-0">
          <SiteIcon
            itemId={activeItem.id}
            title={activeItem.title}
            icon={activeItem.icon}
            sizePx={20}
          />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <p
              className="m-0 text-[13px] font-semibold leading-tight truncate"
              style={{ color: 'var(--text-primary)' }}
            >
              {activeItem.title}
            </p>
            {isMobile && (
              <button
                type="button"
                onClick={onClose}
                className="w-6 h-6 rounded-[2px] flex items-center justify-center cursor-pointer hover:bg-[var(--surface-active-fill)]"
                style={{ color: 'var(--text-muted)' }}
                aria-label="关闭菜单"
              >
                <X size={14} />
              </button>
            )}
          </div>
          {activeItem.description && (
            <p
              className="mt-1 mb-0 text-[11.5px] leading-snug line-clamp-3"
              style={{ color: 'var(--text-secondary)' }}
            >
              {activeItem.description}
            </p>
          )}
          <p
            className="mt-1 mb-0 text-[10.5px] truncate"
            style={{ color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}
          >
            {extractHostname(primaryUrl)}
          </p>
        </div>
      </div>

      <div className="h-px my-1" style={{ background: 'var(--divider-hairline)' }} />

      {/* Action List (2px micro-corner rows) */}
      <div className="flex flex-col gap-0.5">
        <button
          type="button"
          onClick={() => openUrl(primaryUrl, true)}
          className="w-full px-2.5 py-2 rounded-[2px] flex items-center gap-2.5 text-[12.5px] cursor-pointer transition-colors hover:bg-[var(--surface-active-fill)] text-left"
          style={{ color: 'var(--text-primary)' }}
        >
          <ExternalLink size={13.5} strokeWidth={1.7} className="opacity-75 shrink-0" />
          <span>{openInNewTab ? '在新标签页打开' : '打开链接'}</span>
        </button>

        {openInNewTab && (
          <button
            type="button"
            onClick={() => openUrl(primaryUrl, false)}
            className="w-full px-2.5 py-2 rounded-[2px] flex items-center gap-2.5 text-[12.5px] cursor-pointer transition-colors hover:bg-[var(--surface-active-fill)] text-left"
            style={{ color: 'var(--text-secondary)' }}
          >
            <ExternalLink size={13.5} strokeWidth={1.65} className="opacity-60 shrink-0" />
            <span>在当前标签页打开</span>
          </button>
        )}

        {altUrl && (
          <button
            type="button"
            onClick={() => openUrl(altUrl.url, true)}
            className="w-full px-2.5 py-2 rounded-[2px] flex items-center gap-2.5 text-[12.5px] cursor-pointer transition-colors hover:bg-[var(--surface-active-fill)] text-left"
            style={{ color: 'var(--lan-text)' }}
          >
            <Network size={13.5} strokeWidth={1.7} className="shrink-0" />
            <span>{altUrl.label}</span>
          </button>
        )}

        <button
          type="button"
          onClick={handleCopy}
          className="w-full px-2.5 py-2 rounded-[2px] flex items-center gap-2.5 text-[12.5px] cursor-pointer transition-colors hover:bg-[var(--surface-active-fill)] text-left"
          style={{ color: copiedInline ? 'var(--accent-primary)' : 'var(--text-primary)' }}
        >
          {copiedInline ? (
            <Check size={13.5} strokeWidth={2.2} className="shrink-0" />
          ) : (
            <Copy size={13.5} strokeWidth={1.7} className="opacity-75 shrink-0" />
          )}
          <span>{copiedInline ? '已复制链接' : '复制链接地址'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onTogglePin(activeItem);
            onClose();
          }}
          className="w-full px-2.5 py-2 rounded-[2px] flex items-center gap-2.5 text-[12.5px] cursor-pointer transition-colors hover:bg-[var(--surface-active-fill)] text-left"
          style={{ color: 'var(--text-primary)' }}
        >
          {isPinned ? (
            <PinOff size={13.5} strokeWidth={1.7} className="opacity-75 shrink-0" />
          ) : (
            <Pin size={13.5} strokeWidth={1.7} className="opacity-75 shrink-0" />
          )}
          <span>{isPinned ? '从底部 Dock 取消固定' : '固定到底部 Dock'}</span>
        </button>

        <button
          type="button"
          onClick={() => setShowDetails((prev) => !prev)}
          className="w-full px-2.5 py-2 rounded-[2px] flex items-center gap-2.5 text-[12.5px] cursor-pointer transition-colors hover:bg-[var(--surface-active-fill)] text-left"
          style={{ color: 'var(--text-secondary)' }}
        >
          <Info size={13.5} strokeWidth={1.7} className="opacity-70 shrink-0" />
          <span>{showDetails ? '收起站点详情' : '查看站点详情'}</span>
        </button>
      </div>

      {/* Expandable Inspect Details Panel */}
      {showDetails && (
        <div
          className="mt-1.5 mx-1 p-2.5 rounded-[2px] text-[11px] flex flex-col gap-1.5"
          style={{
            background: 'var(--surface-subtle)',
            border: '1px solid var(--border-subtle)',
            color: 'var(--text-secondary)',
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="opacity-65">所属分类</span>
            <span style={{ color: 'var(--text-primary)' }}>{groupTitle}</span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="opacity-65">主地址</span>
            <span
              className="break-all text-[10.5px] select-text"
              style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-primary)' }}
            >
              {activeItem.url}
            </span>
          </div>
          {activeItem.lanUrl && (
            <div className="flex flex-col gap-0.5">
              <span className="opacity-65">内网地址</span>
              <span
                className="break-all text-[10.5px] select-text"
                style={{ fontFamily: 'var(--font-mono)', color: 'var(--lan-text)' }}
              >
                {activeItem.lanUrl}
              </span>
            </div>
          )}
          {activeItem.tags && activeItem.tags.length > 0 && (
            <div className="flex items-center flex-wrap gap-1 pt-0.5">
              <Tag size={10.5} className="opacity-60 mr-0.5" />
              {activeItem.tags.map((t) => (
                <span key={t} className="lm-keycap px-1.5 py-0.5 text-[10px]">
                  {t}
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </>
  );

  return (
    <AnimatePresence>
      {item && (
        <div
          className="fixed inset-0"
          style={{ zIndex: 'var(--z-modal)' }}
          onContextMenu={(e) => {
            e.preventDefault();
            onClose();
          }}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            onClick={onClose}
            className="absolute inset-0"
            style={{
              background: isMobile ? 'var(--backdrop-dim)' : 'transparent',
              backdropFilter: isMobile ? 'blur(6px)' : undefined,
            }}
          />

          {isMobile ? (
            /* Mobile Bottom Action Sheet (4px 4px 0 0 top corners) */
            <motion.div
              role="menu"
              aria-label={`${item.title} 快捷操作`}
              initial={reducedMotion ? { opacity: 0 } : { y: '100%' }}
              animate={reducedMotion ? { opacity: 1 } : { y: 0 }}
              exit={reducedMotion ? { opacity: 0 } : { y: '100%' }}
              transition={reducedMotion ? REDUCED_TRANSITION : SPRING_OVERLAY}
              className="lm-panel fixed inset-x-0 bottom-0 rounded-t-[4px] rounded-b-none p-3"
              style={{
                paddingBottom: 'max(18px, env(safe-area-inset-bottom))',
              }}
            >
              <div
                className="w-7 h-[3px] mx-auto mb-2.5 opacity-30"
                style={{ background: 'var(--text-primary)' }}
              />
              {renderContent(item)}
            </motion.div>
          ) : (
            /* Desktop & Tablet Floating Instrument Menu (4px outer) */
            <motion.div
              role="menu"
              aria-label={`${item.title} 快捷操作`}
              initial={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: -4 }}
              animate={reducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
              exit={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: -2 }}
              transition={reducedMotion ? REDUCED_TRANSITION : SPRING_OVERLAY}
              className="lm-panel fixed p-1.5"
              style={{
                left: `${left}px`,
                top: `${top}px`,
                width: `${menuWidth}px`,
              }}
            >
              {renderContent(item)}
            </motion.div>
          )}
        </div>
      )}
    </AnimatePresence>
  );
}
