import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, type PanInfo } from 'motion/react';
import { ImagePlus, Link2, RotateCcw, X } from 'lucide-react';
import type {
  EffectivePreferences,
  GridDensity,
  NetworkMode,
  ThemeTone,
  ViewMode,
  WallpaperConfig,
  WallpaperPresetId,
} from '@/types/bootly';
import { WALLPAPER_PRESETS, resolvePresetId } from '@/lib/wallpapers';
import { isSafeHttpUrl } from '@/lib/url';
import { REDUCED_TRANSITION, SPRING_OVERLAY } from '@/lib/motion';
import { useMediaQuery } from '@/hooks/useReducedMotion';
import { DensityEqualizerIcon, ViewModeIcon } from './ChromeIcons';

interface SettingsDrawerProps {
  open: boolean;
  effective: EffectivePreferences;
  activePresetId: WallpaperPresetId;
  hasCustomGroupOrder: boolean;
  reducedMotion: boolean;
  onClose: () => void;
  onSetViewMode: (mode: ViewMode) => void;
  onSetDensity: (density: GridDensity) => void;
  onSetNetworkMode: (mode: NetworkMode) => void;
  onSetThemeTone: (tone: ThemeTone) => void;
  onSelectPreset: (presetId: WallpaperPresetId) => void;
  onSetWallpaper: (wallpaper: WallpaperConfig) => void;
  onUpdateWallpaperParams: (patch: Partial<WallpaperConfig>) => void;
  onSetClockShow: (show: boolean) => void;
  onSetClockShowSeconds: (showSeconds: boolean) => void;
  onSetShowDock: (show: boolean) => void;
  onSetOpenInNewTab: (openInNewTab: boolean) => void;
  onSetReducedMotion: (reduced: boolean | null) => void;
  onResetGroupOrder: () => void;
  onResetToDefaults: () => void;
  onNotify: (msg: string) => void;
}

/**
 * Architectural 2px-Corner Mechanical Rocker Switch (ZERO rounded-full pills)
 */
function ToggleRow({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="w-full py-2 flex items-center justify-between gap-3 text-left cursor-pointer bg-transparent border-0"
    >
      <div className="min-w-0">
        <div className="text-[12.5px] font-medium" style={{ color: 'var(--text-primary)' }}>
          {label}
        </div>
        {description && (
          <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
            {description}
          </div>
        )}
      </div>
      <span
        className="w-10 h-5 rounded-[2px] p-[2px] shrink-0 flex items-center transition-colors duration-150 border"
        style={{
          background: checked ? 'var(--accent-primary-soft)' : 'var(--surface-input)',
          borderColor: checked ? 'var(--accent-primary)' : 'var(--border-strong)',
        }}
      >
        <span
          className="w-3.5 h-3.5 rounded-[1px] transition-transform duration-150"
          style={{
            background: checked ? 'var(--accent-primary)' : 'var(--text-muted)',
            transform: checked ? 'translateX(20px)' : 'translateX(0)',
          }}
        />
      </span>
    </button>
  );
}

export function SettingsDrawer({
  open,
  effective,
  activePresetId,
  hasCustomGroupOrder,
  reducedMotion,
  onClose,
  onSetViewMode,
  onSetDensity,
  onSetNetworkMode,
  onSetThemeTone,
  onSelectPreset,
  onSetWallpaper,
  onUpdateWallpaperParams,
  onSetClockShow,
  onSetClockShowSeconds,
  onSetShowDock,
  onSetOpenInNewTab,
  onSetReducedMotion,
  onResetGroupOrder,
  onResetToDefaults,
  onNotify,
}: SettingsDrawerProps) {
  const isMobile = useMediaQuery('(max-width: 639px)');
  const [customUrl, setCustomUrl] = useState(
    effective.wallpaper.type === 'url' ? effective.wallpaper.value : '',
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (effective.wallpaper.type === 'url') {
      setCustomUrl(effective.wallpaper.value);
    }
  }, [effective.wallpaper.type, effective.wallpaper.value]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const applyCustomUrl = () => {
    const trimmed = customUrl.trim();
    if (!isSafeHttpUrl(trimmed)) {
      onNotify('请输入有效的 http(s):// 图片链接');
      return;
    }
    onSetWallpaper({
      type: 'url',
      value: trimmed,
      blur: effective.wallpaper.type === 'preset' ? 8 : effective.wallpaper.blur,
      scrim: effective.wallpaper.type === 'preset' ? 0.46 : Math.max(0.24, effective.wallpaper.scrim),
    });
    onNotify('已应用自定义壁纸');
  };

  const handleLocalUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onNotify('请选择图片文件');
      return;
    }
    if (file.size > 2.2 * 1024 * 1024) {
      onNotify('本地预览图片请控制在 2MB 以内');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onSetWallpaper({
          type: 'upload',
          value: reader.result,
          blur: effective.wallpaper.type === 'preset' ? 8 : effective.wallpaper.blur,
          scrim: effective.wallpaper.type === 'preset' ? 0.46 : Math.max(0.24, effective.wallpaper.scrim),
        });
        onNotify('已应用本地壁纸（仅当前浏览器保存）');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleMobileDragEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (info.offset.y > 90 || info.velocity.y > 500) {
      onClose();
    }
  };

  const canonicalWallpaperPreset =
    effective.wallpaper.type === 'preset'
      ? resolvePresetId(effective.wallpaper.value)
      : null;

  const sheetContent = (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div
        className="px-5 py-3.5 flex items-center justify-between shrink-0"
        style={{ borderBottom: '1px solid var(--divider-hairline)' }}
      >
        <div>
          <h2
            className="m-0 text-[13.5px] font-semibold tracking-[0.04em] uppercase"
            style={{ color: 'var(--text-primary)', fontFamily: 'var(--font-mono)' }}
          >
            LUMEN MATRIX // 偏好设置
          </h2>
          <p className="mt-0.5 mb-0 text-[11px]" style={{ color: 'var(--text-muted)' }}>
            即时校准 · 仅保存在当前浏览器
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="lm-control w-7 h-7 flex items-center justify-center cursor-pointer"
          style={{ color: 'var(--text-secondary)' }}
          aria-label="关闭设置面板"
        >
          <X size={14} />
        </button>
      </div>

      {/* Scrollable Instrument Sections */}
      <div className="flex-1 overflow-y-auto px-5 py-4 flex flex-col gap-6">
        {/* 01 · Instrument Surface Presets (2x2 Visual Swatches) */}
        <section className="flex flex-col gap-3">
          <h3
            className="m-0 text-[10.5px] font-semibold uppercase tracking-[0.08em]"
            style={{ color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}
          >
            01 · 仪器表面预设 INSTRUMENT SURFACE
          </h3>

          <div className="grid grid-cols-2 gap-2.5">
            {WALLPAPER_PRESETS.map((preset) => {
              const active =
                canonicalWallpaperPreset === preset.id && activePresetId === preset.id;
              const isLight = preset.recommendedTone === 'light';
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    onSelectPreset(preset.id);
                    onNotify(`表面预设已切换为「${preset.name}」`);
                  }}
                  data-locked={active ? 'true' : undefined}
                  className="lm-surface relative h-[76px] rounded-[2px] cursor-pointer border text-left p-2.5 flex flex-col justify-between transition-colors active:scale-[0.98]"
                  style={{
                    backgroundColor: preset.canvasColor,
                    backgroundImage: `radial-gradient(${preset.dotColor} 0.8px, transparent 0.8px)`,
                    backgroundSize: '6px 6px',
                    borderColor: active ? preset.accentColor : preset.borderColor,
                  }}
                  title={`${preset.name} (${preset.enName})`}
                >
                  {/* Active Corner Registration Lock */}
                  <span className="lm-brackets lm-brackets-sm" aria-hidden="true">
                    <i style={{ borderColor: preset.accentColor }} />
                    <i style={{ borderColor: preset.accentColor }} />
                    <i style={{ borderColor: preset.accentColor }} />
                    <i style={{ borderColor: preset.accentColor }} />
                  </span>

                  {/* Mini 2px Tile Preview + Focal Beacon */}
                  <div className="flex items-center justify-between">
                    <div
                      className="w-7 h-5 rounded-[2px] border flex items-center justify-center"
                      style={{
                        backgroundColor: preset.tileColor,
                        borderColor: preset.borderColor,
                      }}
                    >
                      <span
                        className="w-1.5 h-1.5 rotate-45 block"
                        style={{ backgroundColor: preset.accentColor }}
                      />
                    </div>
                    <span
                      className="text-[9px] uppercase tracking-[0.06em]"
                      style={{
                        fontFamily: 'var(--font-mono)',
                        color: isLight ? 'rgba(23, 24, 28, 0.56)' : 'rgba(242, 244, 248, 0.52)',
                      }}
                    >
                      {isLight ? 'LIGHT' : 'DARK'}
                    </span>
                  </div>

                  {/* Preset Label */}
                  <div>
                    <div
                      className="text-[12px] font-semibold leading-tight"
                      style={{
                        color: isLight ? '#17181C' : '#F2F4F8',
                      }}
                    >
                      {preset.name}
                    </div>
                    <div
                      className="text-[9.5px] leading-tight mt-0.5 truncate"
                      style={{
                        fontFamily: 'var(--font-mono)',
                        color: isLight ? '#565A64' : '#9CA3B2',
                      }}
                    >
                      {preset.enName}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* 02 · Custom Wallpaper & Calibration Overlay */}
        <section className="flex flex-col gap-3">
          <h3
            className="m-0 text-[10.5px] font-semibold uppercase tracking-[0.08em]"
            style={{ color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}
          >
            02 · 自定义壁纸 CUSTOM WALLPAPER
          </h3>

          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-1.5">
              <div className="lm-input-shell flex-1 h-8 px-2.5 flex items-center gap-2">
                <Link2 size={13} className="opacity-55 shrink-0" />
                <input
                  type="url"
                  value={customUrl}
                  onChange={(e) => setCustomUrl(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') applyCustomUrl();
                  }}
                  placeholder="https://... 图片 URL"
                  className="w-full bg-transparent border-0 outline-none text-[12px] placeholder:text-[var(--text-muted)]"
                  style={{ color: 'var(--text-primary)' }}
                />
              </div>
              <button
                type="button"
                onClick={applyCustomUrl}
                className="lm-control h-8 px-3 text-[12px] font-medium cursor-pointer shrink-0"
                style={{ color: 'var(--text-primary)' }}
              >
                应用
              </button>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleLocalUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="lm-control w-full h-8 px-3 flex items-center justify-center gap-2 text-[12px] cursor-pointer"
              style={{ color: 'var(--text-secondary)' }}
            >
              <ImagePlus size={13.5} />
              <span>上传本地壁纸（仅当前浏览器生效）</span>
            </button>
          </div>

          {/* Tone Override */}
          <div>
            <div className="text-[11.5px] mb-1.5" style={{ color: 'var(--text-secondary)' }}>
              明暗极性
            </div>
            <div
              className="grid grid-cols-3 gap-1 p-1 rounded-[2px] border"
              style={{
                background: 'var(--surface-input)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              {(
                [
                  { id: 'auto', label: '跟随预设' },
                  { id: 'dark', label: '深色' },
                  { id: 'light', label: '素瓷浅色' },
                ] as const
              ).map(({ id, label }) => {
                const active = effective.themeTone === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onSetThemeTone(id)}
                    className="py-1.5 rounded-[2px] text-[12px] font-medium cursor-pointer transition-colors"
                    style={{
                      background: active ? 'var(--surface-active-fill)' : 'transparent',
                      color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
                      borderBottom: active
                        ? '2px solid var(--accent-primary)'
                        : '2px solid transparent',
                    }}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Precision Blur & Scrim Sliders (0px track / 2px square thumb) */}
          <div className="flex flex-col gap-3 pt-1">
            <div>
              <div className="flex items-center justify-between text-[11.5px] mb-1.5">
                <span style={{ color: 'var(--text-secondary)' }}>壁纸模糊度</span>
                <span
                  className="tabular-nums"
                  style={{ color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}
                >
                  {Math.round(effective.wallpaper.blur)}PX
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={32}
                step={1}
                value={effective.wallpaper.blur}
                onChange={(e) => onUpdateWallpaperParams({ blur: Number(e.target.value) })}
                className="lm-slider"
                aria-label="壁纸模糊度"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-[11.5px] mb-1.5">
                <span style={{ color: 'var(--text-secondary)' }}>校准遮罩深度</span>
                <span
                  className="tabular-nums"
                  style={{ color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}
                >
                  {Math.round(effective.wallpaper.scrim * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={85}
                step={1}
                value={Math.round(effective.wallpaper.scrim * 100)}
                onChange={(e) =>
                  onUpdateWallpaperParams({ scrim: Number(e.target.value) / 100 })
                }
                className="lm-slider"
                aria-label="校准遮罩深度"
              />
            </div>
          </div>
        </section>

        {/* 03 · Display & Density */}
        <section className="flex flex-col gap-3">
          <h3
            className="m-0 text-[10.5px] font-semibold uppercase tracking-[0.08em]"
            style={{ color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}
          >
            03 · 显示与密度 DISPLAY & DENSITY
          </h3>

          <div className="grid grid-cols-2 gap-2">
            {(
              [
                { id: 'grid', label: '图标网格' },
                { id: 'card', label: '详情卡片' },
              ] as const
            ).map(({ id, label }) => {
              const active = effective.viewMode === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSetViewMode(id)}
                  className="py-2 px-3 rounded-[2px] flex items-center justify-center gap-2 text-[12.5px] font-medium cursor-pointer border transition-colors"
                  style={{
                    background: active ? 'var(--surface-active-fill)' : 'var(--surface-input)',
                    borderColor: active ? 'var(--accent-primary)' : 'var(--border-subtle)',
                    color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
                  }}
                >
                  <ViewModeIcon mode={id} size={15} reducedMotion={reducedMotion} />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          <div>
            <div className="flex items-center justify-between text-[11.5px] mb-1.5">
              <span style={{ color: 'var(--text-secondary)' }}>矩阵密度</span>
              <DensityEqualizerIcon
                density={effective.density}
                size={15}
                reducedMotion={reducedMotion}
              />
            </div>
            <div
              className="grid grid-cols-3 gap-1 p-1 rounded-[2px] border"
              style={{
                background: 'var(--surface-input)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              {(
                [
                  { id: 'compact', label: '紧凑' },
                  { id: 'comfortable', label: '标准' },
                  { id: 'spacious', label: '宽松' },
                ] as const
              ).map(({ id, label }) => {
                const active = effective.density === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onSetDensity(id)}
                    className="py-1.5 rounded-[2px] text-[12px] font-medium cursor-pointer transition-colors"
                    style={{
                      background: active ? 'var(--surface-active-fill)' : 'transparent',
                      color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
                      borderBottom: active
                        ? '2px solid var(--accent-primary)'
                        : '2px solid transparent',
                    }}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* 04 · Behavior & Telemetry */}
        <section className="flex flex-col gap-1">
          <h3
            className="m-0 mb-1.5 text-[10.5px] font-semibold uppercase tracking-[0.08em]"
            style={{ color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}
          >
            04 · 行为与遥测 BEHAVIOR
          </h3>

          <div className="mb-2">
            <div className="text-[11.5px] mb-1.5" style={{ color: 'var(--text-secondary)' }}>
              网络路由模式
            </div>
            <div
              className="grid grid-cols-2 gap-1 p-1 rounded-[2px] border"
              style={{
                background: 'var(--surface-input)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              {(
                [
                  { id: 'wan', label: '外网 (WAN)' },
                  { id: 'lan', label: '内网 (LAN)' },
                ] as const
              ).map(({ id, label }) => {
                const active = effective.networkMode === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onSetNetworkMode(id)}
                    className="py-1.5 rounded-[2px] text-[12px] font-medium cursor-pointer transition-colors"
                    style={{
                      background: active ? 'var(--surface-active-fill)' : 'transparent',
                      color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
                      borderBottom: active
                        ? id === 'lan'
                          ? '2px solid var(--lan-dot)'
                          : '2px solid var(--accent-primary)'
                        : '2px solid transparent',
                    }}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          <ToggleRow
            label="新标签页打开链接"
            checked={effective.openInNewTab}
            onChange={onSetOpenInNewTab}
          />
          <ToggleRow
            label="显示数字遥测时钟"
            checked={effective.clockShow}
            onChange={onSetClockShow}
          />
          {effective.clockShow && (
            <ToggleRow
              label="时钟显示秒数"
              checked={effective.clockShowSeconds}
              onChange={onSetClockShowSeconds}
            />
          )}
          <ToggleRow
            label="显示底部快捷 Dock"
            checked={effective.showDock}
            onChange={onSetShowDock}
          />
          <ToggleRow
            label="减弱动态效果"
            description="冻结背景点阵响应与图标微动效，保持静态清晰"
            checked={reducedMotion}
            onChange={(next) => onSetReducedMotion(next)}
          />
        </section>

        {/* Reset Actions */}
        <section
          className="pt-3 flex flex-col gap-2"
          style={{ borderTop: '1px solid var(--divider-hairline)' }}
        >
          {hasCustomGroupOrder && (
            <button
              type="button"
              onClick={() => {
                onResetGroupOrder();
                onNotify('已恢复默认分类顺序');
              }}
              className="lm-control w-full py-2 px-3 flex items-center justify-center gap-2 text-[12px] font-medium cursor-pointer"
              style={{ color: 'var(--text-primary)' }}
            >
              <RotateCcw size={12.5} />
              <span>恢复默认分类标签顺序</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              onResetToDefaults();
              onNotify('已恢复站点默认设置');
            }}
            className="w-full py-2 px-3 rounded-[2px] flex items-center justify-center gap-2 text-[12px] font-medium cursor-pointer border transition-colors hover:bg-[var(--surface-active-fill)]"
            style={{
              background: 'transparent',
              borderColor: 'var(--border-strong)',
              color: 'var(--text-secondary)',
            }}
          >
            <RotateCcw size={12.5} />
            <span>恢复全部站点默认设置</span>
          </button>
        </section>
      </div>
    </div>
  );

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0"
          style={{ zIndex: 'var(--z-modal)' }}
          role="dialog"
          aria-modal="true"
          aria-label="仪器表面与偏好设置"
        >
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

          {isMobile ? (
            /* Mobile Draggable Bottom Sheet (4px 4px 0 0 top corners) */
            <motion.aside
              initial={reducedMotion ? { opacity: 0 } : { y: '100%' }}
              animate={reducedMotion ? { opacity: 1 } : { y: 0 }}
              exit={reducedMotion ? { opacity: 0 } : { y: '100%' }}
              transition={reducedMotion ? REDUCED_TRANSITION : SPRING_OVERLAY}
              drag={reducedMotion ? false : 'y'}
              dragConstraints={{ top: 0, bottom: 0 }}
              dragElastic={{ top: 0.05, bottom: 0.45 }}
              onDragEnd={handleMobileDragEnd}
              className="lm-panel fixed inset-x-0 bottom-0 h-[82dvh] rounded-t-[4px] rounded-b-none overflow-hidden flex flex-col"
              style={{
                paddingBottom: 'env(safe-area-inset-bottom)',
              }}
            >
              <div className="pt-2.5 pb-1 flex justify-center shrink-0">
                <span
                  className="w-7 h-[3px] opacity-30"
                  style={{ background: 'var(--text-primary)' }}
                />
              </div>
              {sheetContent}
            </motion.aside>
          ) : (
            /* Desktop & Tablet Floating Right Drawer (4px outer) */
            <motion.aside
              initial={reducedMotion ? { opacity: 0 } : { x: 380, opacity: 0.6 }}
              animate={reducedMotion ? { opacity: 1 } : { x: 0, opacity: 1 }}
              exit={reducedMotion ? { opacity: 0 } : { x: 380, opacity: 0.6 }}
              transition={reducedMotion ? REDUCED_TRANSITION : SPRING_OVERLAY}
              className="lm-panel fixed top-3 right-3 bottom-3 w-[360px] max-w-[calc(100vw-24px)] overflow-hidden"
            >
              {sheetContent}
            </motion.aside>
          )}
        </div>
      )}
    </AnimatePresence>
  );
}
