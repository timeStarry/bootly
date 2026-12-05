import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { EASE_INSTRUMENT, REDUCED_TRANSITION, SPRING_DETENT } from '@/lib/motion';

interface BrandMarkProps {
  size?: number;
  reducedMotion?: boolean;
  className?: string;
}

const MATRIX_NODES: ReadonlyArray<{ cx: number; cy: number; band: number; baseOpacity: number }> = [
  { cx: 6, cy: 6, band: 0, baseOpacity: 0.9 },
  { cx: 12, cy: 6, band: 1, baseOpacity: 0.65 },
  { cx: 18, cy: 6, band: 2, baseOpacity: 0.9 },
  { cx: 6, cy: 12, band: 1, baseOpacity: 0.65 },
  { cx: 18, cy: 12, band: 3, baseOpacity: 0.65 },
  { cx: 6, cy: 18, band: 2, baseOpacity: 0.9 },
  { cx: 12, cy: 18, band: 3, baseOpacity: 0.65 },
  { cx: 18, cy: 18, band: 4, baseOpacity: 0.9 },
];

const CORNER_BRACKETS: ReadonlyArray<{
  d: string;
  initX: number;
  initY: number;
  hoverX: number;
  hoverY: number;
}> = [
  { d: 'M2 6V2H6', initX: -2, initY: -2, hoverX: 0.8, hoverY: 0.8 },
  { d: 'M18 2H22V6', initX: 2, initY: -2, hoverX: -0.8, hoverY: 0.8 },
  { d: 'M22 18V22H18', initX: 2, initY: 2, hoverX: -0.8, hoverY: -0.8 },
  { d: 'M6 22H2V18', initX: -2, initY: 2, hoverX: 0.8, hoverY: -0.8 },
];

/**
 * Matrix Reticle B — Interactive Lumen Matrix 01 Brand Emblem.
 * Runs a single diagonal 45ms-stagger boot-scan wave + 45deg vermilion diamond lock on mount,
 * and tightens corner reticles + 90deg diamond quarter-turn on hover.
 */
export function BrandMark({
  size = 28,
  reducedMotion = false,
  className = '',
}: BrandMarkProps) {
  const [hovered, setHovered] = useState(false);
  const [hasScanned, setHasScanned] = useState(reducedMotion);

  useEffect(() => {
    if (reducedMotion || hasScanned) return;
    const timer = window.setTimeout(() => {
      setHasScanned(true);
    }, 520);
    return () => window.clearTimeout(timer);
  }, [reducedMotion, hasScanned]);

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      onPointerEnter={() => {
        setHasScanned(true);
        setHovered(true);
      }}
      onPointerLeave={() => setHovered(false)}
      className={`shrink-0 overflow-visible ${className}`}
      style={{ color: 'var(--icon-primary)' }}
    >
      {/* 4 Hairline Corner Calibration Brackets */}
      {CORNER_BRACKETS.map((b, idx) => (
        <motion.path
          key={idx}
          d={b.d}
          stroke="currentColor"
          strokeWidth={1.5}
          strokeLinecap="square"
          initial={
            reducedMotion
              ? { opacity: 0.55, x: 0, y: 0 }
              : { opacity: 0, x: b.initX, y: b.initY }
          }
          animate={{
            opacity: hovered ? 0.92 : 0.55,
            x: hovered && !reducedMotion ? b.hoverX : 0,
            y: hovered && !reducedMotion ? b.hoverY : 0,
          }}
          transition={
            reducedMotion
              ? REDUCED_TRANSITION
              : { duration: 0.24, ease: EASE_INSTRUMENT }
          }
        />
      ))}

      {/* 8 Outer Matrix Lattice Nodes with One-Shot 45ms Diagonal Boot-Scan Wave */}
      {MATRIX_NODES.map((node, idx) => (
        <motion.circle
          key={idx}
          cx={node.cx}
          cy={node.cy}
          r={1.15}
          fill="currentColor"
          style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
          initial={
            reducedMotion
              ? { opacity: node.baseOpacity, scale: 1 }
              : { opacity: 0.2, scale: 0.7 }
          }
          animate={
            reducedMotion
              ? { opacity: node.baseOpacity, scale: 1 }
              : hovered
                ? { opacity: 0.96, scale: 1.08 }
                : hasScanned
                  ? { opacity: node.baseOpacity, scale: 1 }
                  : { opacity: [0.2, 1, node.baseOpacity], scale: [0.7, 1.25, 1] }
          }
          transition={
            reducedMotion
              ? REDUCED_TRANSITION
              : hovered || hasScanned
                ? { duration: 0.18, ease: EASE_INSTRUMENT }
                : {
                    delay: node.band * 0.045,
                    duration: 0.32,
                    ease: EASE_INSTRUMENT,
                  }
          }
        />
      ))}

      {/* Center Focal Beacon: Braun Vermilion 45deg Diamond Lock */}
      <motion.rect
        x={10.3}
        y={10.3}
        width={3.4}
        height={3.4}
        rx={0.35}
        fill="var(--accent-primary)"
        style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
        initial={reducedMotion ? { rotate: 45, scale: 1 } : { rotate: 0, scale: 0.65 }}
        animate={{
          rotate: hovered && !reducedMotion ? 135 : 45,
          scale: hovered && !reducedMotion ? 1.12 : 1,
        }}
        transition={reducedMotion ? REDUCED_TRANSITION : SPRING_DETENT}
      />
    </svg>
  );
}
