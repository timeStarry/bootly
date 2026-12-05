import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Icon } from '@iconify/react';
import { ChevronDown, CornerDownLeft, Globe, X } from 'lucide-react';
import type { SearchEngine } from '@/types/bootly';
import { REDUCED_TRANSITION, SPRING_OVERLAY } from '@/lib/motion';
import { normalizeImageSrc } from '@/lib/url';
import { useMediaQuery } from '@/hooks/useReducedMotion';
import { SearchViewfinderIcon } from './ChromeIcons';

interface OmnibarProps {
  query: string;
  onQueryChange: (query: string) => void;
  engines: SearchEngine[];
  activeEngine: SearchEngine;
  onSelectEngine: (engineId: string) => void;
  matchCount: number;
  totalSiteCount: number;
  reducedMotion: boolean;
  inputRef: React.RefObject<HTMLInputElement | null>;
  onNavigateResults: (delta: number) => void;
  onSubmitLocalOrWeb: (forceWeb: boolean) => void;
  onOpenCommandPalette: () => void;
  onFocusChange?: (focused: boolean) => void;
}

function EngineGlyph({ engine, size = 14 }: { engine: SearchEngine; size?: number }) {
  if (engine.icon?.type === 'iconify' && engine.icon.value) {
    return <Icon icon={engine.icon.value} width={size} height={size} aria-hidden="true" />;
  }
  if (engine.icon?.type === 'image' && engine.icon.value) {
    const safeSrc = normalizeImageSrc(engine.icon.value);
    if (safeSrc) {
      return (
        <img
          src={safeSrc}
          alt=""
          width={size}
          height={size}
          referrerPolicy="no-referrer"
          className="rounded-[2px] object-contain"
          aria-hidden="true"
        />
      );
    }
  }
  return <Globe size={size} strokeWidth={1.65} aria-hidden="true" />;
}

export function Omnibar({
  query,
  onQueryChange,
  engines,
  activeEngine,
  onSelectEngine,
  matchCount,
  totalSiteCount,
  reducedMotion,
  inputRef,
  onNavigateResults,
  onSubmitLocalOrWeb,
  onOpenCommandPalette,
  onFocusChange,
}: OmnibarProps) {
  const [focused, setFocused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [engineMenuOpen, setEngineMenuOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const isMobile = useMediaQuery('(max-width: 639px)');

  useEffect(() => {
    if (!engineMenuOpen) return;
    const handleOutside = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setEngineMenuOpen(false);
      }
    };
    window.addEventListener('pointerdown', handleOutside);
    return () => window.removeEventListener('pointerdown', handleOutside);
  }, [engineMenuOpen]);

  const cycleEngine = () => {
    if (engines.length <= 1) return;
    const idx = engines.findIndex((e) => e.id === activeEngine.id);
    const next = engines[(idx + 1) % engines.length];
    if (next) onSelectEngine(next.id);
  };

  const hasQuery = query.trim().length > 0;
  const paddedMatches = String(matchCount).padStart(3, '0');
  const paddedTotal = String(totalSiteCount).padStart(3, '0');

  return (
    <div
      ref={containerRef}
      className="relative w-full"
      style={{ zIndex: engineMenuOpen || hasQuery ? 'var(--z-overlay)' : 'var(--z-drag)' }}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
    >
      {/* Recessed 2px-Corner Telemetry Aperture */}
      <div
        data-focused={focused ? 'true' : 'false'}
        className="lm-input-shell h-[40px] lg:h-[38px] flex items-center pl-1 pr-1.5 gap-1.5"
      >
        {/* Left: Search Engine Selector (2px micro-corner) */}
        <button
          type="button"
          onClick={() => setEngineMenuOpen((prev) => !prev)}
          className="h-7 px-2 rounded-[2px] flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors hover:bg-[var(--surface-active-fill)]"
          style={{ color: 'var(--text-primary)' }}
          aria-haspopup="listbox"
          aria-expanded={engineMenuOpen}
          title={`当前搜索引擎: ${activeEngine.title} (按 Tab 切换)`}
        >
          <span className="flex items-center justify-center w-3.5 h-3.5 shrink-0 opacity-85">
            <EngineGlyph engine={activeEngine} size={14} />
          </span>
          <span className="hidden sm:inline text-[12px] font-medium max-w-[70px] truncate">
            {activeEngine.title}
          </span>
          <ChevronDown
            size={12}
            strokeWidth={1.8}
            className={`opacity-55 transition-transform duration-150 ${
              engineMenuOpen ? 'rotate-180' : ''
            }`}
          />
        </button>

        {/* Hairline Divider */}
        <span
          className="w-px h-4 shrink-0"
          style={{ background: 'var(--divider-hairline)' }}
          aria-hidden="true"
        />

        {/* Center: Viewfinder Lens + Live Input */}
        <div className="flex items-center flex-1 min-w-0 gap-2 pl-0.5">
          <SearchViewfinderIcon
            active={focused || hovered || hasQuery}
            size={15}
            reducedMotion={reducedMotion}
            className="shrink-0"
          />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            onFocus={() => {
              setFocused(true);
              onFocusChange?.(true);
            }}
            onBlur={() => {
              setFocused(false);
              onFocusChange?.(false);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Tab' && !e.shiftKey && !hasQuery) {
                e.preventDefault();
                cycleEngine();
              } else if (e.key === 'ArrowDown' && hasQuery) {
                e.preventDefault();
                onNavigateResults(1);
              } else if (e.key === 'ArrowUp' && hasQuery) {
                e.preventDefault();
                onNavigateResults(-1);
              } else if (e.key === 'Enter' && hasQuery) {
                e.preventDefault();
                onSubmitLocalOrWeb(e.shiftKey);
              } else if (e.key === 'Escape') {
                e.preventDefault();
                if (hasQuery) {
                  onQueryChange('');
                } else {
                  e.currentTarget.blur();
                }
              }
            }}
            placeholder={
              isMobile
                ? '搜索站点或网页...'
                : `搜索 ${totalSiteCount} 个站点或按 Enter 用 ${activeEngine.title} 搜索...`
            }
            aria-label="搜索本地站点或网页"
            autoComplete="off"
            spellCheck={false}
            className="w-full bg-transparent border-0 outline-none text-[16px] sm:text-[13.5px] leading-snug placeholder:text-[var(--text-muted)]"
            style={{ color: 'var(--text-primary)' }}
          />
        </div>

        {/* Right: Live Tabular Match Readout (010 / 125) + Clear OR `/` Keycap */}
        {hasQuery ? (
          <div className="flex items-center gap-1 shrink-0">
            <span
              className="px-1.5 py-0.5 text-[10px] font-medium tracking-[0.04em] tabular-nums whitespace-nowrap"
              style={{
                fontFamily: 'var(--font-mono)',
                color: matchCount > 0 ? 'var(--accent-primary)' : 'var(--text-muted)',
              }}
              aria-live="polite"
            >
              {paddedMatches} / {paddedTotal}
            </span>
            <button
              type="button"
              onClick={() => {
                onQueryChange('');
                inputRef.current?.focus();
              }}
              className="w-6 h-6 rounded-[2px] flex items-center justify-center shrink-0 cursor-pointer transition-colors hover:bg-[var(--surface-active-fill)]"
              style={{ color: 'var(--text-secondary)' }}
              aria-label="清除搜索"
            >
              <X size={13} strokeWidth={2} />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onOpenCommandPalette}
            className="hidden sm:inline-flex lm-keycap h-6 min-w-6 px-1.5 items-center justify-center text-[10.5px] font-medium shrink-0 cursor-pointer transition-colors hover:text-[var(--text-primary)] hover:border-[var(--border-hover)]"
            title="按 / 聚焦搜索，或点击打开 ⌘K 命令面板"
          >
            /
          </button>
        )}
      </div>

      {/* Inline Web Search Telemetry Strip when Typing */}
      <AnimatePresence>
        {hasQuery && (
          <motion.div
            initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
            animate={reducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
            transition={reducedMotion ? REDUCED_TRANSITION : { duration: 0.14 }}
            className="lm-panel absolute inset-x-0 top-[calc(100%+6px)] px-2.5 py-1.5 flex items-center justify-between gap-2 text-[11.5px]"
            style={{ zIndex: 'var(--z-overlay)', color: 'var(--text-secondary)' }}
          >
            <span className="truncate" style={{ fontFamily: 'var(--font-mono)' }}>
              {matchCount > 0 ? (
                <>
                  MATCH <strong style={{ color: 'var(--text-primary)' }}>{paddedMatches}</strong>
                  <span className="hidden sm:inline opacity-65"> · ↑↓ 选择 · ↵ 打开</span>
                </>
              ) : (
                'NO LOCAL MATCH'
              )}
            </span>

            <button
              type="button"
              onClick={() => onSubmitLocalOrWeb(true)}
              className="lm-control px-2 py-1 inline-flex items-center gap-1.5 text-[11px] font-medium cursor-pointer shrink-0"
              style={{ color: 'var(--text-primary)' }}
            >
              <EngineGlyph engine={activeEngine} size={11} />
              <span>{activeEngine.title} 搜索</span>
              <CornerDownLeft size={10} className="opacity-65" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Search Engine Selector Popover (4px outer / 2px rows) */}
      <AnimatePresence>
        {engineMenuOpen && (
          <motion.div
            initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.98 }}
            animate={reducedMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.98 }}
            transition={reducedMotion ? REDUCED_TRANSITION : SPRING_OVERLAY}
            role="listbox"
            aria-label="选择搜索引擎"
            className="lm-panel absolute left-0 top-[calc(100%+6px)] w-[212px] p-1.5 flex flex-col gap-0.5"
            style={{ zIndex: 'var(--z-overlay)' }}
          >
            <div
              className="px-2 py-1 text-[10px] font-medium uppercase tracking-[0.06em]"
              style={{ color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}
            >
              SEARCH ENGINE
            </div>
            {engines.map((engine) => {
              const selected = engine.id === activeEngine.id;
              return (
                <button
                  key={engine.id}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => {
                    onSelectEngine(engine.id);
                    setEngineMenuOpen(false);
                    inputRef.current?.focus();
                  }}
                  className="w-full px-2 py-1.5 rounded-[2px] flex items-center justify-between gap-2 text-[12.5px] cursor-pointer transition-colors text-left hover:bg-[var(--surface-active-fill)]"
                  style={{
                    background: selected ? 'var(--surface-active-fill)' : 'transparent',
                    color: selected ? 'var(--text-primary)' : 'var(--text-secondary)',
                    fontWeight: selected ? 600 : 400,
                    borderLeft: selected
                      ? '2px solid var(--accent-primary)'
                      : '2px solid transparent',
                  }}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <EngineGlyph engine={engine} size={14} />
                    <span className="truncate">{engine.title}</span>
                  </span>
                  {engine.shortcut && (
                    <span
                      className="lm-keycap px-1 py-0.5 text-[9.5px] uppercase"
                    >
                      {engine.shortcut}
                    </span>
                  )}
                </button>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
