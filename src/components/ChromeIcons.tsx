import { motion } from 'motion/react';
import type { GridDensity, NetworkMode, ResolvedTone, ViewMode } from '@/types/bootly';
import { EASE_INSTRUMENT, REDUCED_TRANSITION, SPRING_CONTROL, SPRING_DETENT } from '@/lib/motion';

interface BaseIconProps {
  size?: number;
  reducedMotion?: boolean;
  className?: string;
}

/**
 * 1. ViewModeIcon — Single-SVG Grid <-> Card Coordinate Morph
 * 4 geometric primitives physically stretch between a 2x2 matrix and 2 horizontal card rows.
 */
export function ViewModeIcon({
  mode,
  size = 16,
  reducedMotion = false,
  className = '',
}: BaseIconProps & { mode: ViewMode }) {
  const isCard = mode === 'card';
  const rectTransition = reducedMotion
    ? undefined
    : { transition: 'x 260ms cubic-bezier(0.22, 1.25, 0.36, 1), y 260ms cubic-bezier(0.22, 1.25, 0.36, 1), width 260ms cubic-bezier(0.22, 1.25, 0.36, 1), height 260ms cubic-bezier(0.22, 1.25, 0.36, 1)' };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {/* Top-Left -> Row 1 Icon Block */}
      <rect
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinejoin="round"
        rx={1}
        x={3.5}
        y={isCard ? 4.5 : 3.5}
        width={isCard ? 4.5 : 7}
        height={isCard ? 5.5 : 7}
        style={rectTransition}
      />
      {/* Top-Right -> Row 1 Copy Bar */}
      <rect
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinejoin="round"
        rx={1}
        x={isCard ? 10.5 : 13.5}
        y={isCard ? 4.5 : 3.5}
        width={isCard ? 10 : 7}
        height={isCard ? 5.5 : 7}
        style={rectTransition}
      />
      {/* Bottom-Left -> Row 2 Icon Block */}
      <rect
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinejoin="round"
        rx={1}
        x={3.5}
        y={isCard ? 14 : 13.5}
        width={isCard ? 4.5 : 7}
        height={isCard ? 5.5 : 7}
        style={rectTransition}
      />
      {/* Bottom-Right -> Row 2 Copy Bar */}
      <rect
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinejoin="round"
        rx={1}
        x={isCard ? 10.5 : 13.5}
        y={isCard ? 14 : 13.5}
        width={isCard ? 10 : 7}
        height={isCard ? 5.5 : 7}
        style={rectTransition}
      />
      {/* Accent calibration dot on active top-left corner */}
      <circle cx={5.75} cy={7} r={1} fill="var(--accent-primary)" />
    </svg>
  );
}

/**
 * 2. ThemeDialIcon — Rotary Eclipse Dark/Light Dial
 * Split optical eclipse disc + 4 cardinal calibration ticks + vermilion north index dot.
 */
export function ThemeDialIcon({
  tone,
  hovered = false,
  size = 16,
  reducedMotion = false,
  className = '',
}: BaseIconProps & { tone: ResolvedTone; hovered?: boolean }) {
  const isLight = tone === 'light';
  const tickOffset = hovered && !reducedMotion ? 1.2 : 0;
  const dialTransition = reducedMotion ? REDUCED_TRANSITION : SPRING_DETENT;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={`overflow-visible ${className}`}
    >
      {/* 4 Cardinal Calibration Ticks spreading outward on hover */}
      <motion.line
        x1={12}
        y1={2.5}
        x2={12}
        y2={4.5}
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinecap="round"
        animate={{ y: -tickOffset }}
        transition={dialTransition}
      />
      <motion.line
        x1={12}
        y1={19.5}
        x2={12}
        y2={21.5}
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinecap="round"
        animate={{ y: tickOffset }}
        transition={dialTransition}
      />
      <motion.line
        x1={2.5}
        y1={12}
        x2={4.5}
        y2={12}
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinecap="round"
        animate={{ x: -tickOffset }}
        transition={dialTransition}
      />
      <motion.line
        x1={19.5}
        y1={12}
        x2={21.5}
        y2={12}
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinecap="round"
        animate={{ x: tickOffset }}
        transition={dialTransition}
      />

      {/* Rotating Split Optical Eclipse Disc */}
      <motion.g
        style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
        animate={{ rotate: isLight ? 180 : 0 }}
        transition={dialTransition}
      >
        <circle cx={12} cy={12} r={5.5} stroke="currentColor" strokeWidth={1.5} />
        <path d="M12 6.5A5.5 5.5 0 0 1 12 17.5Z" fill="currentColor" opacity={0.85} />
        <circle cx={12} cy={8.6} r={1.1} fill="var(--accent-primary)" />
      </motion.g>
    </svg>
  );
}

/**
 * 3. NetworkRadarIcon — WAN Meridian <-> LAN Pulsing Radar
 * Emits one single outward radar ping arc on toggle to LAN, then rests calm.
 */
export function NetworkRadarIcon({
  mode,
  size = 15,
  reducedMotion = false,
  className = '',
}: BaseIconProps & { mode: NetworkMode }) {
  const isLan = mode === 'lan';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={`overflow-visible ${className}`}
    >
      {isLan ? (
        <>
          {/* Static inner calibration arcs */}
          <path
            d="M8.5 8.5A5 5 0 0 1 15.5 8.5M8.5 15.5A5 5 0 0 0 15.5 15.5"
            stroke="currentColor"
            strokeWidth={1.5}
            strokeLinecap="round"
            opacity={0.78}
          />
          <path
            d="M5.5 5.5A9.2 9.2 0 0 1 18.5 5.5M5.5 18.5A9.2 9.2 0 0 0 18.5 18.5"
            stroke="currentColor"
            strokeWidth={1.35}
            strokeLinecap="round"
            opacity={0.45}
          />
          {/* Single one-shot radar ping ring upon entering LAN */}
          {!reducedMotion && (
            <motion.circle
              key="lan-ping"
              cx={12}
              cy={12}
              r={6.5}
              stroke="var(--lan-dot)"
              strokeWidth={1.25}
              style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
              initial={{ scale: 0.7, opacity: 0.85 }}
              animate={{ scale: 1.4, opacity: 0 }}
              transition={{ duration: 0.42, ease: EASE_INSTRUMENT }}
            />
          )}
          {/* Locked Emerald Center Diamond */}
          <rect
            x={9.9}
            y={9.9}
            width={4.2}
            height={4.2}
            transform="rotate(45 12 12)"
            fill="var(--lan-dot)"
          />
        </>
      ) : (
        <>
          {/* WAN Open Meridian Globe */}
          <circle cx={12} cy={12} r={8.5} stroke="currentColor" strokeWidth={1.5} />
          <ellipse cx={12} cy={12} rx={4} ry={8.5} stroke="currentColor" strokeWidth={1.3} opacity={0.75} />
          <line x1={3.8} y1={12} x2={20.2} y2={12} stroke="currentColor" strokeWidth={1.3} opacity={0.65} />
          <circle cx={12} cy={12} r={1.3} fill="currentColor" />
        </>
      )}
    </svg>
  );
}

/**
 * 4. SearchViewfinderIcon — Autofocus Corner-Bracket Lens
 * 4 corner viewfinder brackets snap 1.5px inward on hover/focus and illuminate the center dot.
 */
export function SearchViewfinderIcon({
  active = false,
  size = 16,
  reducedMotion = false,
  className = '',
}: BaseIconProps & { active?: boolean }) {
  const shift = active && !reducedMotion ? 1.5 : 0;
  const transition = reducedMotion ? REDUCED_TRANSITION : SPRING_CONTROL;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <motion.path
        d="M4 8.5V4H8.5"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        animate={{ x: shift, y: shift }}
        transition={transition}
      />
      <motion.path
        d="M15.5 4H20V8.5"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        animate={{ x: -shift, y: shift }}
        transition={transition}
      />
      <motion.path
        d="M20 15.5V20H15.5"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        animate={{ x: -shift, y: -shift }}
        transition={transition}
      />
      <motion.path
        d="M8.5 20H4V15.5"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        animate={{ x: shift, y: -shift }}
        transition={transition}
      />
      <motion.circle
        cx={12}
        cy={12}
        r={2.2}
        fill={active ? 'var(--accent-primary)' : 'currentColor'}
        animate={{ scale: active ? 1.15 : 0.9, opacity: active ? 1 : 0.65 }}
        transition={transition}
        style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
      />
    </svg>
  );
}

/**
 * 5. ApertureIcon — 6-Blade Hexagonal Mechanical Aperture Shutter
 * Rotates +30deg on hover and locks at +60deg with accent center when Settings Drawer is open.
 */
export function ApertureIcon({
  open = false,
  hovered = false,
  size = 16,
  reducedMotion = false,
  className = '',
}: BaseIconProps & { open?: boolean; hovered?: boolean }) {
  const rotation = reducedMotion ? 0 : open ? 60 : hovered ? 30 : 0;
  const irisScale = reducedMotion ? 1 : open ? 0.88 : hovered ? 0.92 : 1;
  const transition = reducedMotion ? REDUCED_TRANSITION : SPRING_CONTROL;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <circle cx={12} cy={12} r={9} stroke="currentColor" strokeWidth={1.5} />
      <motion.g
        style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
        animate={{ rotate: rotation, scale: irisScale }}
        transition={transition}
      >
        <line x1={14.31} y1={8} x2={20.05} y2={17.94} stroke="currentColor" strokeWidth={1.4} strokeLinecap="round" />
        <line x1={9.69} y1={8} x2={21.17} y2={8} stroke="currentColor" strokeWidth={1.4} strokeLinecap="round" />
        <line x1={7.38} y1={12} x2={13.12} y2={2.06} stroke="currentColor" strokeWidth={1.4} strokeLinecap="round" />
        <line x1={9.69} y1={16} x2={3.95} y2={6.06} stroke="currentColor" strokeWidth={1.4} strokeLinecap="round" />
        <line x1={14.31} y1={16} x2={2.83} y2={16} stroke="currentColor" strokeWidth={1.4} strokeLinecap="round" />
        <line x1={16.62} y1={12} x2={10.88} y2={21.94} stroke="currentColor" strokeWidth={1.4} strokeLinecap="round" />
      </motion.g>
      <circle
        cx={12}
        cy={12}
        r={1.5}
        fill={open || hovered ? 'var(--accent-primary)' : 'currentColor'}
        opacity={open || hovered ? 1 : 0.45}
      />
    </svg>
  );
}

/**
 * 6. DensityEqualizerIcon — 3 Vertical Calibration Faders
 */
export function DensityEqualizerIcon({
  density,
  size = 16,
  reducedMotion = false,
  className = '',
}: BaseIconProps & { density: GridDensity }) {
  const transition = reducedMotion ? REDUCED_TRANSITION : SPRING_CONTROL;
  const positions =
    density === 'compact'
      ? [6, 9, 6]
      : density === 'spacious'
        ? [15, 13, 16]
        : [10, 14, 9];

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {[6, 12, 18].map((x, idx) => (
        <g key={x}>
          <line
            x1={x}
            y1={4}
            x2={x}
            y2={20}
            stroke="currentColor"
            strokeWidth={1.4}
            strokeLinecap="round"
            opacity={0.4}
          />
          <motion.rect
            x={x - 2}
            width={4}
            height={3}
            rx={0.5}
            fill={idx === 1 ? 'var(--accent-primary)' : 'currentColor'}
            animate={{ y: positions[idx]! - 1.5 }}
            transition={transition}
          />
        </g>
      ))}
    </svg>
  );
}

/**
 * 7. CompassIcon — True-North Damping Dial (for "全部" Virtual Tab)
 */
export function CompassIcon({
  active = false,
  hovered = false,
  size = 14,
  reducedMotion = false,
  className = '',
}: BaseIconProps & { active?: boolean; hovered?: boolean }) {
  const triggerKey = active ? 'active' : hovered ? 'hovered' : 'rest';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <circle cx={12} cy={12} r={8.5} stroke="currentColor" strokeWidth={1.5} opacity={active ? 0.9 : 0.65} />
      <motion.g
        key={triggerKey}
        style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
        initial={reducedMotion ? { rotate: 0 } : { rotate: 0 }}
        animate={
          reducedMotion || (!active && !hovered)
            ? { rotate: 0 }
            : { rotate: [0, -16, 5, 0] }
        }
        transition={{ duration: 0.42, ease: EASE_INSTRUMENT }}
      >
        <polygon points="12,5.8 14.2,12 12,12 9.8,12" fill="var(--accent-primary)" />
        <polygon points="12,18.2 9.8,12 14.2,12" fill="currentColor" opacity={0.65} />
      </motion.g>
      <circle cx={12} cy={12} r={1.1} fill="var(--surface-tile)" />
    </svg>
  );
}

/**
 * 8. LaunchArrowIcon — Magnetic Ballistic Launch Vector (exits NE, re-enters SW on hover)
 */
export function LaunchArrowIcon({
  size = 12,
  className = '',
}: {
  size?: number;
  className?: string;
}) {
  const arrowSvg = (innerClass: string) => (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      className={innerClass}
    >
      <path
        d="M4.5 11.5L11.5 4.5M11.5 4.5H5.5M11.5 4.5V10.5"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );

  return (
    <span
      className={`lm-launch-arrow ${className}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      {arrowSvg('lm-launch-arrow-primary')}
      {arrowSvg('lm-launch-arrow-secondary')}
    </span>
  );
}
