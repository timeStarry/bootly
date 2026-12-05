import React, { useEffect, useRef, useState } from 'react';
import { Icon, loadIcon } from '@iconify/react';
import type { SiteIconConfig } from '@/types/bootly';
import { generateMonogram } from '@/lib/monogram';
import { normalizeImageSrc } from '@/lib/url';
import { useDataStore } from '@/store/useDataStore';
import {
  fetchSanitizedGlyph,
  getCachedGlyph,
  isSafeGlyphPath,
  toReactSvgProps,
  type SanitizedSvgNode,
} from '@/lib/svgSanitizer';

interface SiteIconProps {
  itemId: string;
  title: string;
  icon: SiteIconConfig;
  sizePx?: number;
  className?: string;
}

function renderAstNode(node: SanitizedSvgNode, key: string): React.ReactElement {
  const reactProps = toReactSvgProps(node.attrs);
  const children = node.children.map((child, idx) => renderAstNode(child, `${key}-${idx}`));
  return React.createElement(node.tag, { ...reactProps, key }, ...children);
}

function getCipherFontSize(text: string, sizePx: number): number {
  const len = [...text].length;
  if (len <= 1) return Math.max(12, Math.round(sizePx * 0.62));
  if (len === 2) return Math.max(11, Math.round(sizePx * 0.5));
  return Math.max(10, Math.round(sizePx * 0.4));
}

/**
 * Quiet Dot-Matrix Loading Reticle (zero box-in-box, zero layout shift)
 */
function GlyphLoadingReticle({ sizePx }: { sizePx: number }) {
  return (
    <svg
      width={sizePx}
      height={sizePx}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className="lm-glyph opacity-30"
    >
      <circle cx={7} cy={7} r={1} fill="currentColor" />
      <circle cx={17} cy={7} r={1} fill="currentColor" />
      <circle cx={7} cy={17} r={1} fill="currentColor" />
      <circle cx={17} cy={17} r={1} fill="currentColor" />
      <circle cx={12} cy={12} r={1.2} fill="currentColor" className="lm-accent" />
    </svg>
  );
}

/**
 * Open-Canvas Architectural Instrument Cipher Monogram (zero inner box)
 */
function InstrumentCipher({ label, sizePx }: { label: string; sizePx: number }) {
  const fontSize = getCipherFontSize(label, sizePx);
  return (
    <span
      className="relative inline-flex items-center justify-center select-none leading-none font-semibold tracking-[-0.02em]"
      style={{
        width: sizePx,
        height: sizePx,
        fontFamily: 'var(--font-mono)',
        fontSize: `${fontSize}px`,
        color: 'var(--icon-primary)',
      }}
      aria-hidden="true"
    >
      <span>{label}</span>
      <span
        className="absolute bottom-0.5 right-0.5 block"
        style={{
          width: 3,
          height: 3,
          backgroundColor: 'var(--accent-primary)',
        }}
      />
    </span>
  );
}

/**
 * Lumen Matrix 01 — Single-Surface Open-Canvas Icon Renderer (ZERO box-in-box).
 *
 * Tier 1: `type: "svg"` -> deduplicated fetch cache + strict DOMParser allowlist -> React SVG AST
 * Tier 2: `type: "image"` -> clean borderless raster with small-ICO guard & dark optical lift
 * Tier 3: `type: "iconify"` -> open-canvas monochrome glyph in `var(--icon-primary)`
 * Tier 4: `type: "text"` / fallback -> architectural Instrument Cipher monogram
 */
export function SiteIcon({
  title,
  icon,
  sizePx = 32,
  className = '',
}: SiteIconProps) {
  const dataVersion = useDataStore((s) => s.data?.updatedAt ?? '');
  const rawValue = (icon.value ?? '').trim();
  const isSvgType = icon.type === 'svg' && isSafeGlyphPath(rawValue);
  const safeImageSrc = icon.type === 'image' ? normalizeImageSrc(rawValue) : '';

  // Tier 1: Inline SVG AST state (initialized synchronously from in-memory cache if available)
  const [svgState, setSvgState] = useState<{
    path: string;
    status: 'loading' | 'ready' | 'failed';
    ast: SanitizedSvgNode | null;
  }>(() => {
    if (!isSvgType) {
      return { path: '', status: 'failed', ast: null };
    }
    const cached = getCachedGlyph(rawValue, dataVersion);
    if (cached !== undefined) {
      return { path: rawValue, status: cached ? 'ready' : 'failed', ast: cached };
    }
    return { path: rawValue, status: 'loading', ast: null };
  });

  useEffect(() => {
    if (!isSvgType) {
      setSvgState({ path: '', status: 'failed', ast: null });
      return;
    }

    const cached = getCachedGlyph(rawValue, dataVersion);
    if (cached !== undefined) {
      setSvgState({ path: rawValue, status: cached ? 'ready' : 'failed', ast: cached });
      return;
    }

    let cancelled = false;
    setSvgState({ path: rawValue, status: 'loading', ast: null });

    void fetchSanitizedGlyph(rawValue, dataVersion).then((ast) => {
      if (!cancelled) {
        setSvgState({ path: rawValue, status: ast ? 'ready' : 'failed', ast });
      }
    });

    return () => {
      cancelled = true;
    };
  }, [isSvgType, rawValue, dataVersion]);

  // Tier 2: Image fallback state
  const [imgLoaded, setImgLoaded] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const [isTinyIco, setIsTinyIco] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    setImgFailed(false);
    setIsTinyIco(false);
    const el = imgRef.current;
    if (icon.type === 'image' && safeImageSrc && el && el.complete && el.naturalWidth > 0) {
      setImgLoaded(true);
      if (el.naturalWidth <= 24) {
        setIsTinyIco(true);
      }
    } else {
      setImgLoaded(false);
    }
  }, [icon.type, safeImageSrc]);

  // Tier 3: Iconify availability probe
  const [iconifyStatus, setIconifyStatus] = useState<'idle' | 'loaded' | 'failed'>('idle');

  useEffect(() => {
    if (icon.type !== 'iconify' || !rawValue) {
      setIconifyStatus('idle');
      return;
    }

    let cancelled = false;
    setIconifyStatus('idle');

    loadIcon(rawValue)
      .then((data) => {
        if (!cancelled) {
          setIconifyStatus(data ? 'loaded' : 'failed');
        }
      })
      .catch(() => {
        if (!cancelled) {
          setIconifyStatus('failed');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [icon.type, rawValue]);

  const fallbackMonogram = generateMonogram(title);

  // 1. Canonical Inline Lumen Matrix SVG
  if (isSvgType) {
    if (svgState.path === rawValue && svgState.status === 'ready' && svgState.ast) {
      const rootProps = toReactSvgProps(svgState.ast.attrs);
      const children = svgState.ast.children.map((child, idx) =>
        renderAstNode(child, `${rawValue}-${idx}`),
      );
      return (
        <span
          className={`inline-flex items-center justify-center shrink-0 select-none ${className}`}
          style={{ width: sizePx, height: sizePx }}
        >
          {React.createElement(
            'svg',
            {
              ...rootProps,
              width: sizePx,
              height: sizePx,
              'aria-hidden': 'true',
              focusable: 'false',
            },
            ...children,
          )}
        </span>
      );
    }

    if (svgState.path === rawValue && svgState.status === 'loading') {
      return (
        <span
          className={`inline-flex items-center justify-center shrink-0 select-none ${className}`}
          style={{ width: sizePx, height: sizePx }}
        >
          <GlyphLoadingReticle sizePx={sizePx} />
        </span>
      );
    }

    // Sanitization failed or 404 -> clean open-canvas Instrument Cipher
    return (
      <span
        className={`inline-flex items-center justify-center shrink-0 select-none ${className}`}
        style={{ width: sizePx, height: sizePx }}
      >
        <InstrumentCipher label={fallbackMonogram} sizePx={sizePx} />
      </span>
    );
  }

  // 2. Borderless Raster Image Fallback (zero inner pearl box)
  if (icon.type === 'image' && safeImageSrc && !imgFailed) {
    const clampedSize = isTinyIco ? Math.min(24, sizePx) : Math.max(18, sizePx - 2);

    return (
      <span
        className={`relative inline-flex items-center justify-center shrink-0 select-none ${className}`}
        style={{ width: sizePx, height: sizePx }}
      >
        {!imgLoaded && <GlyphLoadingReticle sizePx={sizePx} />}
        <img
          ref={imgRef}
          src={safeImageSrc}
          alt=""
          aria-hidden="true"
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          draggable={false}
          onLoad={(e) => {
            const img = e.currentTarget;
            if (img.naturalWidth > 0 && img.naturalWidth <= 24) {
              setIsTinyIco(true);
            }
            setImgLoaded(true);
          }}
          onError={() => {
            setImgLoaded(false);
            setImgFailed(true);
          }}
          className="lm-raster-icon object-contain transition-opacity duration-200"
          style={{
            width: clampedSize,
            height: clampedSize,
            borderRadius: '2px',
            opacity: imgLoaded ? 1 : 0,
            position: imgLoaded ? 'static' : 'absolute',
            imageRendering: isTinyIco ? 'pixelated' : undefined,
          }}
        />
      </span>
    );
  }

  // 3. Open-Canvas Monochrome Iconify Glyph
  if (icon.type === 'iconify' && rawValue && iconifyStatus !== 'failed') {
    const glyphSize = Math.max(18, sizePx - 2);
    return (
      <span
        className={`inline-flex items-center justify-center shrink-0 select-none lm-glyph ${className}`}
        style={{ width: sizePx, height: sizePx }}
      >
        {iconifyStatus === 'loaded' ? (
          <Icon icon={rawValue} width={glyphSize} height={glyphSize} aria-hidden="true" />
        ) : (
          <GlyphLoadingReticle sizePx={sizePx} />
        )}
      </span>
    );
  }

  // 4. Explicit Text or Monogram Instrument Cipher (zero inner frame)
  const label = icon.type === 'text' && rawValue ? rawValue.slice(0, 3).toUpperCase() : fallbackMonogram;
  return (
    <span
      className={`inline-flex items-center justify-center shrink-0 select-none ${className}`}
      style={{ width: sizePx, height: sizePx }}
    >
      <InstrumentCipher label={label} sizePx={sizePx} />
    </span>
  );
}
