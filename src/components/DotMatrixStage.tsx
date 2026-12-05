import { useEffect, useRef, useState } from 'react';
import type { WallpaperConfig, WallpaperPresetId } from '@/types/bootly';
import { normalizeImageSrc } from '@/lib/url';

export interface ScanPulse {
  tick: number;
  direction: 1 | -1;
}

interface DotMatrixStageProps {
  wallpaper: WallpaperConfig;
  presetId: WallpaperPresetId;
  reducedMotion: boolean;
  scanPulse: ScanPulse;
}

interface MatrixPalette {
  dotRgb: [number, number, number];
  accentRgb: [number, number, number];
  telemetryRgb: [number, number, number];
  baseAlpha: number;
  peakAlpha: number;
  reticleAlpha: number;
}

const GRID_PITCH = 20;
const RETICLE_INTERVAL = 5; // 100px
const INFLUENCE_RADIUS = 160;
const INFLUENCE_RADIUS_SQ = INFLUENCE_RADIUS * INFLUENCE_RADIUS;
const SCANLINE_DURATION_MS = 420;
const SCANLINE_TRAIL_PX = 52;
const SCANLINE_DOT_BAND_PX = 36;

function parseRgbTriplet(raw: string, fallback: [number, number, number]): [number, number, number] {
  const parts = raw
    .split(',')
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isFinite(n));
  if (parts.length === 3) {
    return [parts[0]!, parts[1]!, parts[2]!];
  }
  return fallback;
}

function readMatrixPalette(): MatrixPalette {
  if (typeof window === 'undefined') {
    return {
      dotRgb: [220, 226, 240],
      accentRgb: [255, 77, 46],
      telemetryRgb: [147, 163, 255],
      baseAlpha: 0.11,
      peakAlpha: 0.56,
      reticleAlpha: 0.18,
    };
  }

  const cs = getComputedStyle(document.documentElement);
  const dotRgb = parseRgbTriplet(cs.getPropertyValue('--matrix-dot-rgb'), [220, 226, 240]);
  const accentRgb = parseRgbTriplet(cs.getPropertyValue('--accent-primary-rgb'), [255, 77, 46]);
  const telemetryRgb = parseRgbTriplet(
    cs.getPropertyValue('--accent-telemetry-rgb'),
    [147, 163, 255],
  );
  const baseAlpha = Number(cs.getPropertyValue('--matrix-dot-base-alpha')) || 0.11;
  const peakAlpha = Number(cs.getPropertyValue('--matrix-dot-peak-alpha')) || 0.56;
  const reticleAlpha = Number(cs.getPropertyValue('--matrix-reticle-alpha')) || 0.18;

  return { dotRgb, accentRgb, telemetryRgb, baseAlpha, peakAlpha, reticleAlpha };
}

function lerpChannel(a: number, b: number, t: number): number {
  return Math.round(a + (b - a) * t);
}

/**
 * Interactive 60fps Dot-Matrix Optical Stage (`L0` + `L1`):
 * - Solid surface preset canvas (or optional custom URL/upload image + adaptive calibration scrim)
 * - Isotropic 20px dot-matrix field + 100px 5x5px `+` calibration reticles
 * - Pointer-tracked radial illumination with smooth cosine falloff (R=160px)
 * - Directional luminous vertical scanline sweep (420ms) on category switches
 * - Auto-sleeps rAF loop to 0% CPU whenever idle
 */
export function DotMatrixStage({
  wallpaper,
  presetId,
  reducedMotion,
  scanPulse,
}: DotMatrixStageProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isImageWallpaper = wallpaper.type === 'url' || wallpaper.type === 'upload';
  const imageSrc = isImageWallpaper
    ? normalizeImageSrc(wallpaper.value, { allowDataImage: wallpaper.type === 'upload' })
    : '';

  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  useEffect(() => {
    if (!isImageWallpaper || !imageSrc) {
      setLoadedSrc(null);
      setFailedSrc(null);
    }
  }, [isImageWallpaper, imageSrc]);

  const canRenderImage = Boolean(isImageWallpaper && imageSrc && failedSrc !== imageSrc);
  const showImage = canRenderImage && loadedSrc === imageSrc;
  const blurPx = Math.max(0, Math.min(32, wallpaper.blur));
  const scrimAlpha = isImageWallpaper
    ? Math.max(0, Math.min(0.85, wallpaper.scrim))
    : Math.max(0, Math.min(0.85, wallpaper.scrim));

  // Mutable animation engine state stored in refs so rAF stays zero-allocation & 60fps
  const paletteRef = useRef<MatrixPalette>(readMatrixPalette());
  const stateRef = useRef({
    width: 0,
    height: 0,
    dpr: 1,
    finePointer: false,
    reducedMotion,
    pointerInside: false,
    pointerFade: 0,
    targetX: -999,
    targetY: -999,
    currentX: -999,
    currentY: -999,
    scanActive: false,
    scanStart: 0,
    scanDir: 1 as 1 | -1,
    rafId: 0 as number,
    running: false,
    lastFrameTs: 0,
  });

  // Keep reducedMotion synced in ref
  stateRef.current.reducedMotion = reducedMotion;

  // Draw function stored in ref so scanline & preset effects can trigger wake cleanly
  const wakeRef = useRef<(() => void) | null>(null);

  // Sync palette token cache whenever preset changes (never read computed style inside rAF)
  useEffect(() => {
    // Allow React effect on documentElement[data-preset] to settle
    const id = window.requestAnimationFrame(() => {
      paletteRef.current = readMatrixPalette();
      wakeRef.current?.();
    });
    return () => window.cancelAnimationFrame(id);
  }, [presetId]);

  // Trigger directional scanline sweep when category page switches
  useEffect(() => {
    if (scanPulse.tick === 0) return;
    if (stateRef.current.reducedMotion) return;
    stateRef.current.scanActive = true;
    stateRef.current.scanStart = performance.now();
    stateRef.current.scanDir = scanPulse.direction;
    wakeRef.current?.();
  }, [scanPulse.tick, scanPulse.direction]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const st = stateRef.current;
    const fineMql = window.matchMedia?.('(hover: hover) and (pointer: fine)');
    st.finePointer = Boolean(fineMql?.matches);
    paletteRef.current = readMatrixPalette();

    const resize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      st.width = w;
      st.height = h;
      st.dpr = dpr;
      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.max(1, Math.floor(h * dpr));
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      drawFrame(performance.now());
    };

    const drawFrame = (now: number) => {
      const { width: w, height: h, dpr } = st;
      if (w <= 0 || h <= 0) return;

      const pal = paletteRef.current;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      // Symmetrically centered isotropic 20px grid
      const centerX = Math.floor(w / 2);
      const centerY = Math.floor(h / 2);
      const startCol = Math.floor(-centerX / GRID_PITCH) - 1;
      const endCol = Math.ceil((w - centerX) / GRID_PITCH) + 1;
      const startRow = Math.floor(-centerY / GRID_PITCH) - 1;
      const endRow = Math.ceil((h - centerY) / GRID_PITCH) + 1;

      const pointerActive =
        !st.reducedMotion && st.finePointer && st.pointerFade > 0.004;
      const cx = st.currentX;
      const cy = st.currentY;
      const pFade = st.pointerFade;

      // Scanline progress
      let scanX = -9999;
      let scanVisible = false;
      if (st.scanActive && !st.reducedMotion) {
        const elapsed = now - st.scanStart;
        const rawT = Math.min(1, Math.max(0, elapsed / SCANLINE_DURATION_MS));
        const eased = 1 - Math.pow(1 - rawT, 3); // easeOutCubic
        scanX = st.scanDir === 1 ? eased * w : (1 - eased) * w;
        scanVisible = rawT < 1;
        if (rawT >= 1) {
          st.scanActive = false;
        }
      }

      const [dr, dg, db] = pal.dotRgb;
      const [ar, ag, ab] = pal.accentRgb;
      const [tr, tg, tb] = pal.telemetryRgb;

      // Fast path: draw base rest-state dots in one batched path, then draw active / reticle points individually
      const baseDotStyle = `rgba(${dr}, ${dg}, ${db}, ${pal.baseAlpha})`;
      const baseReticleStyle = `rgba(${dr}, ${dg}, ${db}, ${pal.reticleAlpha})`;

      // Pass 1: Rest dots + collect affected dots
      ctx.fillStyle = baseDotStyle;
      ctx.beginPath();

      for (let row = startRow; row <= endRow; row += 1) {
        const y = centerY + row * GRID_PITCH;
        if (y < -4 || y > h + 4) continue;
        const isMajorRow = ((row % RETICLE_INTERVAL) + RETICLE_INTERVAL) % RETICLE_INTERVAL === 0;

        for (let col = startCol; col <= endCol; col += 1) {
          const x = centerX + col * GRID_PITCH;
          if (x < -4 || x > w + 4) continue;
          const isMajor =
            isMajorRow &&
            ((col % RETICLE_INTERVAL) + RETICLE_INTERVAL) % RETICLE_INTERVAL === 0;

          let wPointer = 0;
          let dist = INFLUENCE_RADIUS;
          if (pointerActive) {
            const dx = x - cx;
            const dy = y - cy;
            const dSq = dx * dx + dy * dy;
            if (dSq < INFLUENCE_RADIUS_SQ) {
              dist = Math.sqrt(dSq);
              wPointer = 0.5 * (1 + Math.cos((Math.PI * dist) / INFLUENCE_RADIUS)) * pFade;
            }
          }

          let wScan = 0;
          if (scanVisible) {
            const sDist = Math.abs(x - scanX);
            if (sDist < SCANLINE_DOT_BAND_PX) {
              wScan = 0.5 * (1 + Math.cos((Math.PI * sDist) / SCANLINE_DOT_BAND_PX));
            }
          }

          if (wPointer > 0.005 || wScan > 0.005 || isMajor) {
            continue;
          }

          ctx.moveTo(x + 0.85, y);
          ctx.arc(x, y, 0.85, 0, Math.PI * 2);
        }
      }
      ctx.fill();

      // Pass 2: Rest major 100px + calibration reticles (batched)
      ctx.fillStyle = baseReticleStyle;
      for (let row = startRow; row <= endRow; row += 1) {
        if (((row % RETICLE_INTERVAL) + RETICLE_INTERVAL) % RETICLE_INTERVAL !== 0) continue;
        const y = centerY + row * GRID_PITCH;
        if (y < -6 || y > h + 6) continue;

        for (let col = startCol; col <= endCol; col += 1) {
          if (((col % RETICLE_INTERVAL) + RETICLE_INTERVAL) % RETICLE_INTERVAL !== 0) continue;
          const x = centerX + col * GRID_PITCH;
          if (x < -6 || x > w + 6) continue;

          const rx = Math.round(x);
          const ry = Math.round(y);
          let wPointer = 0;
          if (pointerActive) {
            const dx = x - cx;
            const dy = y - cy;
            const dSq = dx * dx + dy * dy;
            if (dSq < INFLUENCE_RADIUS_SQ) {
              wPointer =
                0.5 * (1 + Math.cos((Math.PI * Math.sqrt(dSq)) / INFLUENCE_RADIUS)) * pFade;
            }
          }
          let wScan = 0;
          if (scanVisible) {
            const sDist = Math.abs(x - scanX);
            if (sDist < SCANLINE_DOT_BAND_PX) {
              wScan = 0.5 * (1 + Math.cos((Math.PI * sDist) / SCANLINE_DOT_BAND_PX));
            }
          }

          if (wPointer > 0.005 || wScan > 0.005) {
            const boost = Math.min(1, wPointer + wScan * 0.7);
            const alpha = Math.min(0.75, pal.reticleAlpha + (0.58 - pal.reticleAlpha) * boost);
            const tint = Math.min(0.55, boost * 0.5);
            const r = lerpChannel(dr, tr, tint);
            const g = lerpChannel(dg, tg, tint);
            const b = lerpChannel(db, tb, tint);
            ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
            ctx.fillRect(rx - 2, ry, 5, 1);
            ctx.fillRect(rx, ry - 2, 1, 5);
            ctx.fillStyle = baseReticleStyle;
          } else {
            ctx.fillRect(rx - 2, ry, 5, 1);
            ctx.fillRect(rx, ry - 2, 1, 5);
          }
        }
      }

      // Pass 3: Illuminated dots inside pointer kernel or scanline band
      if (pointerActive || scanVisible) {
        const minRow = pointerActive
          ? Math.max(startRow, Math.floor((cy - centerY - INFLUENCE_RADIUS) / GRID_PITCH) - 1)
          : startRow;
        const maxRow = pointerActive
          ? Math.min(endRow, Math.ceil((cy - centerY + INFLUENCE_RADIUS) / GRID_PITCH) + 1)
          : endRow;

        const rowStart = scanVisible ? startRow : minRow;
        const rowEnd = scanVisible ? endRow : maxRow;

        for (let row = rowStart; row <= rowEnd; row += 1) {
          const y = centerY + row * GRID_PITCH;
          if (y < -4 || y > h + 4) continue;
          const isMajorRow =
            ((row % RETICLE_INTERVAL) + RETICLE_INTERVAL) % RETICLE_INTERVAL === 0;

          for (let col = startCol; col <= endCol; col += 1) {
            const isMajor =
              isMajorRow &&
              ((col % RETICLE_INTERVAL) + RETICLE_INTERVAL) % RETICLE_INTERVAL === 0;
            if (isMajor) continue;

            const x = centerX + col * GRID_PITCH;
            if (x < -4 || x > w + 4) continue;

            let wPointer = 0;
            let dist = INFLUENCE_RADIUS;
            if (pointerActive) {
              const dx = x - cx;
              const dy = y - cy;
              const dSq = dx * dx + dy * dy;
              if (dSq < INFLUENCE_RADIUS_SQ) {
                dist = Math.sqrt(dSq);
                wPointer = 0.5 * (1 + Math.cos((Math.PI * dist) / INFLUENCE_RADIUS)) * pFade;
              }
            }

            let wScan = 0;
            if (scanVisible) {
              const sDist = Math.abs(x - scanX);
              if (sDist < SCANLINE_DOT_BAND_PX) {
                wScan = 0.5 * (1 + Math.cos((Math.PI * sDist) / SCANLINE_DOT_BAND_PX));
              }
            }

            if (wPointer <= 0.005 && wScan <= 0.005) continue;

            const radius = 0.85 + 0.9 * wPointer + 0.55 * wScan;
            const alpha = Math.min(
              0.92,
              pal.baseAlpha + (pal.peakAlpha - pal.baseAlpha) * wPointer + 0.34 * wScan,
            );

            let r = dr;
            let g = dg;
            let b = db;

            if (wPointer > 0.01 && dist < 0.55 * INFLUENCE_RADIUS) {
              const tTel = Math.min(0.24, wPointer * 0.24);
              r = lerpChannel(r, tr, tTel);
              g = lerpChannel(g, tg, tTel);
              b = lerpChannel(b, tb, tTel);
            }
            if (wPointer > 0.01 && dist < 34) {
              const tAcc = Math.min(0.18, ((34 - dist) / 34) * 0.18 * pFade);
              r = lerpChannel(r, ar, tAcc);
              g = lerpChannel(g, ag, tAcc);
              b = lerpChannel(b, ab, tAcc);
            }
            if (wScan > 0.05) {
              const tScan = wScan * 0.32;
              r = lerpChannel(r, ar, tScan);
              g = lerpChannel(g, ag, tScan);
              b = lerpChannel(b, ab, tScan);
            }

            ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(x, y, radius, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // Pass 4: Luminous vertical scanline leading edge + 52px trailing gradient
      if (scanVisible) {
        const trailX = st.scanDir === 1 ? scanX - SCANLINE_TRAIL_PX : scanX + SCANLINE_TRAIL_PX;
        const grad = ctx.createLinearGradient(scanX, 0, trailX, 0);
        grad.addColorStop(0, `rgba(${ar}, ${ag}, ${ab}, 0.13)`);
        grad.addColorStop(1, `rgba(${ar}, ${ag}, ${ab}, 0)`);
        ctx.fillStyle = grad;
        ctx.fillRect(Math.min(scanX, trailX), 0, SCANLINE_TRAIL_PX, h);

        ctx.fillStyle = `rgba(${ar}, ${ag}, ${ab}, 0.38)`;
        ctx.fillRect(Math.round(scanX), 0, 1, h);
      }
    };

    const tick = (now: number) => {
      const dt = st.lastFrameTs ? Math.min(48, now - st.lastFrameTs) : 16.67;
      st.lastFrameTs = now;

      // Damped cursor follower & smooth fade in/out
      if (st.finePointer && !st.reducedMotion) {
        const fadeStep = dt / 320;
        if (st.pointerInside) {
          st.pointerFade = Math.min(1, st.pointerFade + fadeStep * 1.8);
        } else {
          st.pointerFade = Math.max(0, st.pointerFade - fadeStep);
        }

        if (st.currentX < -500) {
          st.currentX = st.targetX;
          st.currentY = st.targetY;
        } else {
          // Frame-rate normalized lerp (~0.18 per 16.67ms frame)
          const factor = 1 - Math.pow(1 - 0.18, dt / 16.67);
          st.currentX += (st.targetX - st.currentX) * factor;
          st.currentY += (st.targetY - st.currentY) * factor;
        }
      } else {
        st.pointerFade = 0;
      }

      drawFrame(now);

      const pointerSettled =
        !st.finePointer ||
        st.reducedMotion ||
        (!st.pointerInside && st.pointerFade <= 0.004) ||
        (st.pointerInside &&
          st.pointerFade >= 0.996 &&
          Math.abs(st.targetX - st.currentX) <= 0.25 &&
          Math.abs(st.targetY - st.currentY) <= 0.25);

      if (pointerSettled && !st.scanActive) {
        st.running = false;
        st.rafId = 0;
        st.lastFrameTs = 0;
        return;
      }

      st.rafId = window.requestAnimationFrame(tick);
    };

    const wake = () => {
      if (st.reducedMotion) {
        drawFrame(performance.now());
        return;
      }
      if (!st.running) {
        st.running = true;
        st.lastFrameTs = 0;
        st.rafId = window.requestAnimationFrame(tick);
      }
    };

    wakeRef.current = wake;

    const onPointerMove = (e: PointerEvent) => {
      if (!st.finePointer || st.reducedMotion || e.pointerType === 'touch') return;
      st.targetX = e.clientX;
      st.targetY = e.clientY;
      if (!st.pointerInside) {
        st.pointerInside = true;
        if (st.pointerFade <= 0.01) {
          st.currentX = e.clientX;
          st.currentY = e.clientY;
        }
      }
      wake();
    };

    const onPointerLeave = () => {
      if (!st.pointerInside) return;
      st.pointerInside = false;
      wake();
    };

    let resizeTimer: number | null = null;
    const onResize = () => {
      if (resizeTimer !== null) window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        resize();
      }, 100);
    };

    const onMediaChange = (e: MediaQueryListEvent) => {
      st.finePointer = e.matches;
      if (!e.matches) {
        st.pointerInside = false;
        st.pointerFade = 0;
        drawFrame(performance.now());
      }
    };

    resize();
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('pointerleave', onPointerLeave, { passive: true });
    window.addEventListener('blur', onPointerLeave);
    window.addEventListener('resize', onResize);
    fineMql?.addEventListener('change', onMediaChange);

    return () => {
      wakeRef.current = null;
      if (st.rafId) window.cancelAnimationFrame(st.rafId);
      st.running = false;
      st.rafId = 0;
      if (resizeTimer !== null) window.clearTimeout(resizeTimer);
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('blur', onPointerLeave);
      window.removeEventListener('resize', onResize);
      fineMql?.removeEventListener('change', onMediaChange);
    };
  }, [reducedMotion]);

  return (
    <div
      className="fixed inset-0 overflow-hidden pointer-events-none select-none"
      style={{ zIndex: 'var(--z-canvas)' }}
      aria-hidden="true"
    >
      {/* L0 Solid Architectural Preset Canvas */}
      <div
        className="absolute inset-0 transition-colors duration-300"
        style={{ backgroundColor: 'var(--surface-canvas)' }}
      />

      {/* Optional Custom Wallpaper Image Layer (safe <img>, never CSS url() interpolation) */}
      {canRenderImage && (
        <div
          className="absolute overflow-hidden transition-opacity duration-350"
          style={{
            inset: blurPx > 0 ? `-${Math.ceil(blurPx * 1.5)}px` : '0px',
            opacity: showImage ? 1 : 0,
            transform: 'translateZ(0)',
          }}
        >
          <img
            src={imageSrc}
            alt=""
            referrerPolicy="no-referrer"
            decoding="async"
            draggable={false}
            onLoad={() => {
              setLoadedSrc(imageSrc);
              setFailedSrc(null);
            }}
            onError={() => {
              setFailedSrc(imageSrc);
            }}
            className="w-full h-full object-cover"
            style={{
              filter: blurPx > 0 ? `blur(${blurPx}px) saturate(108%)` : undefined,
            }}
          />
        </div>
      )}

      {/* L0.5 Adaptive Calibration Scrim + Edge Vignette */}
      {(showImage || scrimAlpha > 0) && (
        <div
          className="absolute inset-0 transition-colors duration-300"
          style={{
            backgroundImage: showImage ? 'var(--scrim-vignette)' : undefined,
            backgroundColor:
              scrimAlpha > 0
                ? `rgba(var(--scrim-base-rgb), ${scrimAlpha})`
                : undefined,
          }}
        />
      )}

      {/* L1 Interactive 60fps Dot-Matrix Calibration Canvas */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 block transition-opacity duration-300"
        style={{
          zIndex: 'var(--z-matrix)',
          opacity: showImage ? 0.65 : 1,
        }}
      />
    </div>
  );
}
