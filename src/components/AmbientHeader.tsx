import { useState } from 'react';
import type { NetworkMode, ResolvedTone, ViewMode } from '@/types/bootly';
import { useClock } from '@/hooks/useClock';
import { BrandMark } from './BrandMark';
import {
  ApertureIcon,
  NetworkRadarIcon,
  ThemeDialIcon,
  ViewModeIcon,
} from './ChromeIcons';

interface AmbientHeaderProps {
  brand: string;
  subtitle?: string;
  clockShow: boolean;
  clockShowSeconds: boolean;
  clockFormat24h: boolean;
  viewMode: ViewMode;
  networkMode: NetworkMode;
  resolvedTone: ResolvedTone;
  activePresetName: string;
  settingsOpen: boolean;
  showNetworkToggle: boolean;
  reducedMotion: boolean;
  omnibarSlot?: React.ReactNode;
  onBrandClick: () => void;
  onToggleClockSeconds: () => void;
  onToggleViewMode: () => void;
  onToggleThemeTone: () => void;
  onToggleNetworkMode: () => void;
  onOpenCommandPalette: () => void;
  onOpenSettings: () => void;
}

export function AmbientHeader({
  brand,
  clockShow,
  clockShowSeconds,
  clockFormat24h,
  viewMode,
  networkMode,
  resolvedTone,
  activePresetName,
  settingsOpen,
  showNetworkToggle,
  reducedMotion,
  omnibarSlot,
  onBrandClick,
  onToggleClockSeconds,
  onToggleViewMode,
  onToggleThemeTone,
  onToggleNetworkMode,
  onOpenCommandPalette,
  onOpenSettings,
}: AmbientHeaderProps) {
  const clock = useClock(clockShow, clockShowSeconds, clockFormat24h);
  const [themeHovered, setThemeHovered] = useState(false);
  const [settingsHovered, setSettingsHovered] = useState(false);
  const isLan = networkMode === 'lan';

  // Extract a clean short Chinese brand label without repeating "Bootly"
  const shortBrand = brand
    .replace(/\s*[·•\-|]\s*bootly/gi, '')
    .replace(/bootly\s*[·•\-|]\s*/gi, '')
    .trim();

  return (
    <header
      className="relative w-full max-w-[1060px] xl:max-w-[1240px] mx-auto px-3.5 sm:px-5 lg:px-7 xl:px-9 pt-3.5 sm:pt-5 lg:pt-6 select-none"
      style={{ zIndex: 'var(--z-drag)' }}
    >
      {/* Row 1: Telemetry Identity + Desktop Omnibar + Precision Utility Cluster */}
      <div className="flex items-center justify-between gap-2.5 lg:gap-4 min-h-[40px] lg:min-h-[44px]">
        {/* Left: Matrix Reticle B + BOOTLY Wordmark + Live Mono Clock */}
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 shrink-0">
          <button
            type="button"
            onClick={onBrandClick}
            className="group flex items-center gap-2.5 bg-transparent border-0 p-0 cursor-pointer text-left"
            title="返回全部站点并回到顶部"
          >
            <BrandMark size={28} reducedMotion={reducedMotion} />
            <div className="flex flex-col leading-none">
              <span
                className="text-[13px] sm:text-[14px] font-semibold tracking-[0.08em] uppercase"
                style={{ color: 'var(--text-primary)' }}
              >
                BOOTLY
              </span>
              {shortBrand && (
                <span
                  className="hidden sm:block mt-1 text-[10.5px] tracking-[0.04em] truncate max-w-[92px]"
                  style={{ color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}
                >
                  {shortBrand}
                </span>
              )}
            </div>
          </button>

          {clockShow && (
            <>
              <span
                className="w-px h-5 shrink-0"
                style={{ background: 'var(--divider-hairline)' }}
                aria-hidden="true"
              />
              <button
                type="button"
                onClick={onToggleClockSeconds}
                className="flex flex-col items-start text-left bg-transparent border-0 p-0 cursor-pointer group"
                title="点击切换秒数显示"
              >
                <div
                  className="flex items-baseline text-[14px] sm:text-[15px] lg:text-[16px] font-medium tracking-[-0.01em] leading-none tabular-nums"
                  style={{
                    fontFamily: 'var(--font-mono)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <span>{clock.hours}</span>
                  <span className="lm-clock-colon mx-[1px]">:</span>
                  <span>{clock.minutes}</span>
                  {clockShowSeconds && (
                    <span className="hidden sm:inline opacity-55">
                      <span className="mx-[1px]">:</span>
                      <span>{clock.seconds}</span>
                    </span>
                  )}
                  {clock.period && (
                    <span className="ml-1 text-[10px] opacity-55 uppercase">{clock.period}</span>
                  )}
                </div>
                <span
                  className="hidden sm:block mt-1 text-[11px] tracking-[0.04em] leading-none tabular-nums"
                  style={{
                    fontFamily: 'var(--font-mono)',
                    color: 'var(--text-muted)',
                  }}
                >
                  {clock.dateLabel}
                </span>
              </button>
            </>
          )}
        </div>

        {/* Center (Desktop >= 1024px): Recessed Instrument Omnibar */}
        {omnibarSlot && (
          <div className="hidden lg:block flex-1 max-w-[480px] min-w-[260px]">
            {omnibarSlot}
          </div>
        )}

        {/* Right: Precision Utility Cluster (strict 2px corners) */}
        <div className="flex items-center gap-1.5 shrink-0">
          {/* WAN / LAN Network Radar Switch */}
          {showNetworkToggle && (
            <button
              type="button"
              onClick={onToggleNetworkMode}
              className="lm-control h-[34px] sm:h-9 px-2 sm:px-2.5 flex items-center gap-1.5 text-[11px] font-medium tracking-[0.05em] uppercase cursor-pointer"
              style={
                isLan
                  ? {
                      fontFamily: 'var(--font-mono)',
                      background: 'var(--lan-bg)',
                      borderColor: 'var(--lan-border)',
                      color: 'var(--lan-text)',
                    }
                  : {
                      fontFamily: 'var(--font-mono)',
                      color: 'var(--text-secondary)',
                    }
              }
              aria-pressed={isLan}
              title={`当前${isLan ? '内网 (LAN)' : '外网 (WAN)'}模式，按 L 或点击切换`}
            >
              <NetworkRadarIcon mode={networkMode} size={14} reducedMotion={reducedMotion} />
              <span className="hidden sm:inline">{isLan ? 'LAN' : 'WAN'}</span>
            </button>
          )}

          {/* Single-SVG Grid <-> Card Morph Toggle */}
          <button
            type="button"
            onClick={onToggleViewMode}
            className="lm-control w-[34px] h-[34px] sm:w-9 sm:h-9 flex items-center justify-center cursor-pointer"
            style={{ color: 'var(--icon-primary)' }}
            aria-label={viewMode === 'grid' ? '切换到详情卡片视图' : '切换到应用图标视图'}
            title={`当前：${viewMode === 'grid' ? '图标网格' : '详情卡片'} — 点击或按 V 切换`}
          >
            <ViewModeIcon mode={viewMode} size={16} reducedMotion={reducedMotion} />
          </button>

          {/* Direct 1-Click Dark / Light Rotary Eclipse Toggle */}
          <button
            type="button"
            onClick={onToggleThemeTone}
            onPointerEnter={() => setThemeHovered(true)}
            onPointerLeave={() => setThemeHovered(false)}
            className="lm-control w-[34px] h-[34px] sm:w-9 sm:h-9 flex items-center justify-center cursor-pointer"
            style={{ color: 'var(--icon-primary)' }}
            aria-label={resolvedTone === 'dark' ? '切换至博朗素瓷浅色主题' : '切换至深色仪器主题'}
            title={`当前：${activePresetName} — 点击一键切换明暗主题`}
          >
            <ThemeDialIcon
              tone={resolvedTone}
              hovered={themeHovered}
              size={16}
              reducedMotion={reducedMotion}
            />
          </button>

          {/* ⌘K Command Palette Keycap (Tablet & Desktop) */}
          <button
            type="button"
            onClick={onOpenCommandPalette}
            className="hidden sm:inline-flex lm-control h-9 px-2.5 items-center justify-center text-[11px] font-medium tracking-[0.04em] cursor-pointer whitespace-nowrap"
            style={{
              fontFamily: 'var(--font-mono)',
              color: 'var(--text-secondary)',
            }}
            title="打开快速命令面板 (⌘K / Ctrl+K)"
            aria-label="打开命令面板"
          >
            ⌘K
          </button>

          {/* 6-Blade Aperture Shutter Settings Trigger */}
          <button
            type="button"
            onClick={onOpenSettings}
            onPointerEnter={() => setSettingsHovered(true)}
            onPointerLeave={() => setSettingsHovered(false)}
            className="lm-control w-[34px] h-[34px] sm:w-9 sm:h-9 flex items-center justify-center cursor-pointer"
            style={{
              color: settingsOpen ? 'var(--accent-primary)' : 'var(--icon-primary)',
              borderColor: settingsOpen ? 'var(--accent-primary)' : undefined,
            }}
            title="仪器表面与偏好设置"
            aria-label="仪器表面与偏好设置"
            aria-expanded={settingsOpen}
          >
            <ApertureIcon
              open={settingsOpen}
              hovered={settingsHovered}
              size={16}
              reducedMotion={reducedMotion}
            />
          </button>
        </div>
      </div>

      {/* Row 2 (Mobile & Tablet < 1024px): Full-Width Recessed Omnibar */}
      {omnibarSlot && <div className="lg:hidden mt-2.5">{omnibarSlot}</div>}
    </header>
  );
}
