/**
 * Lumen Matrix 01 — Zero-Trust Inline SVG Sanitizer, AST Builder & Fetch Cache
 * Enforces every security and authoring rule from docs/ICON_SYSTEM.md Section 4.
 * Renders via clean React SVG AST (zero dangerouslySetInnerHTML).
 */

export type AllowedSvgTag =
  | 'svg'
  | 'g'
  | 'path'
  | 'circle'
  | 'rect'
  | 'line'
  | 'polyline'
  | 'polygon'
  | 'ellipse';

export interface SanitizedSvgNode {
  tag: AllowedSvgTag;
  attrs: Record<string, string>;
  children: SanitizedSvgNode[];
}

export const SAFE_GLYPH_PATH_REGEX = /^\/uploads\/glyphs\/[a-z0-9][a-z0-9_-]{0,63}\.svg$/;
const MAX_SVG_BYTES = 8192;

const ALLOWED_ELEMENTS = new Set<AllowedSvgTag>([
  'svg',
  'g',
  'path',
  'circle',
  'rect',
  'line',
  'polyline',
  'polygon',
  'ellipse',
]);

const GEOMETRIC_PRIMITIVES = new Set<AllowedSvgTag>([
  'path',
  'circle',
  'rect',
  'line',
  'polyline',
  'polygon',
  'ellipse',
]);

const ALLOWED_ROOT_ATTRS = new Set([
  'xmlns',
  'viewBox',
  'fill',
  'stroke',
  'stroke-width',
  'stroke-linecap',
  'stroke-linejoin',
  'class',
]);

const ALLOWED_CHILD_ATTRS = new Set([
  'class',
  'd',
  'cx',
  'cy',
  'r',
  'rx',
  'ry',
  'x',
  'y',
  'width',
  'height',
  'x1',
  'y1',
  'x2',
  'y2',
  'points',
  'fill',
  'fill-opacity',
  'fill-rule',
  'stroke',
  'stroke-width',
  'stroke-linecap',
  'stroke-linejoin',
  'stroke-opacity',
  'stroke-dasharray',
  'stroke-dashoffset',
  'opacity',
  'transform',
  'pathLength',
]);

export const ALLOWED_LM_CLASSES = new Set([
  'lm-glyph',
  'lm-accent',
  'lm-muted',
  'lm-k-spin',
  'lm-k-pulse',
  'lm-k-nudge',
  'lm-k-float',
  'lm-k-tilt',
  'lm-k-draw',
]);

const SAFE_TRANSFORM_REGEX =
  /^(\s*(translate|rotate|scale)\(\s*[-+]?\d*\.?\d+(\s*[,\s]\s*[-+]?\d*\.?\d+){0,2}\s*\))+\s*$/;

const UNSAFE_XML_PATTERN = /<!DOCTYPE|<!ENTITY|<\?xml-stylesheet|<!\[CDATA\[/i;
const UNSAFE_VALUE_PATTERN = /javascript:|vbscript:|data:|url\(|expression\(/i;

const SVG_NS = 'http://www.w3.org/2000/svg';

/** Maps SVG kebab-case attribute names to React DOM prop names */
const SVG_ATTR_TO_REACT_PROP: Readonly<Record<string, string>> = {
  class: 'className',
  'fill-opacity': 'fillOpacity',
  'fill-rule': 'fillRule',
  'stroke-width': 'strokeWidth',
  'stroke-linecap': 'strokeLinecap',
  'stroke-linejoin': 'strokeLinejoin',
  'stroke-opacity': 'strokeOpacity',
  'stroke-dasharray': 'strokeDasharray',
  'stroke-dashoffset': 'strokeDashoffset',
};

export function toReactSvgProps(attrs: Record<string, string>): Record<string, string> {
  const props: Record<string, string> = {};
  for (const [key, value] of Object.entries(attrs)) {
    const reactKey = SVG_ATTR_TO_REACT_PROP[key] ?? key;
    props[reactKey] = value;
  }
  return props;
}

export function isSafeGlyphPath(path: string | null | undefined): boolean {
  if (!path || typeof path !== 'string') return false;
  return SAFE_GLYPH_PATH_REGEX.test(path.trim());
}

function getUtf8ByteLength(text: string): number {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(text).length;
  }
  return text.length;
}

function hasUnsafeProtocol(value: string): boolean {
  const compact = value.replace(/\s+/g, '');
  return UNSAFE_VALUE_PATTERN.test(compact);
}

const SAFE_HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;

function sanitizeColorValue(raw: string): string | null {
  const trimmed = raw.trim();
  const lower = trimmed.toLowerCase();
  if (lower === 'none') return 'none';
  if (lower === 'currentcolor') return 'currentColor';
  if (SAFE_HEX_COLOR_REGEX.test(trimmed)) return trimmed;
  return null;
}

function sanitizeOpacityValue(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const num = Number(trimmed);
  if (!Number.isFinite(num) || num < 0 || num > 1) return null;
  return trimmed;
}

function sanitizeClasses(raw: string): { ok: boolean; value: string; tokens: string[] } {
  const tokens = raw
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  for (const token of tokens) {
    if (!ALLOWED_LM_CLASSES.has(token)) {
      return { ok: false, value: '', tokens: [] };
    }
  }
  return { ok: true, value: tokens.join(' '), tokens };
}

/**
 * Parses and strictly validates raw SVG XML according to docs/ICON_SYSTEM.md Section 4.
 * Returns a clean AST ready for safe React rendering, or `null` if ANY rule is violated.
 */
export function parseAndSanitizeLumenSvg(rawXml: string): SanitizedSvgNode | null {
  if (typeof rawXml !== 'string') return null;
  const trimmed = rawXml.trim();
  if (!trimmed) return null;
  if (getUtf8ByteLength(trimmed) > MAX_SVG_BYTES) return null;
  if (UNSAFE_XML_PATTERN.test(trimmed)) return null;
  if (typeof DOMParser === 'undefined') return null;

  const doc = new DOMParser().parseFromString(trimmed, 'image/svg+xml');
  if (!doc) return null;
  if (doc.getElementsByTagName('parsererror').length > 0) return null;

  const root = doc.documentElement;
  if (!root) return null;
  const rootTag = root.localName.toLowerCase();
  if (rootTag !== 'svg') return null;
  if (root.namespaceURI && root.namespaceURI !== SVG_NS) return null;

  const rawViewBox = root.getAttribute('viewBox');
  if (!rawViewBox) return null;
  const normalizedViewBox = rawViewBox.trim().replace(/\s+/g, ' ');
  if (normalizedViewBox !== '0 0 24 24') return null;

  let primitiveCount = 0;

  const walk = (el: Element, isRoot: boolean): SanitizedSvgNode | null => {
    const tag = el.localName.toLowerCase() as AllowedSvgTag;
    if (!ALLOWED_ELEMENTS.has(tag)) return null;
    if (el.namespaceURI && el.namespaceURI !== SVG_NS) return null;
    if (!isRoot && tag === 'svg') return null;

    if (GEOMETRIC_PRIMITIVES.has(tag)) {
      primitiveCount += 1;
    }

    const allowedAttrSet = isRoot ? ALLOWED_ROOT_ATTRS : ALLOWED_CHILD_ATTRS;
    const cleanAttrs: Record<string, string> = {};
    let classTokens: string[] = [];

    for (const attr of Array.from(el.attributes)) {
      const name = attr.name;
      const lowerName = name.toLowerCase();
      const val = attr.value;

      // Ignore default xmlns on root
      if (isRoot && lowerName === 'xmlns') {
        if (val.trim() !== SVG_NS) return null;
        continue;
      }

      // Reject event handlers, inline CSS, links, IDs, or non-allowlisted attributes
      if (
        lowerName.startsWith('on') ||
        lowerName === 'style' ||
        lowerName === 'href' ||
        lowerName === 'xlink:href' ||
        lowerName === 'src' ||
        lowerName === 'id' ||
        !allowedAttrSet.has(name)
      ) {
        return null;
      }

      if (hasUnsafeProtocol(val)) return null;

      if (name === 'fill' || name === 'stroke') {
        const cleanColor = sanitizeColorValue(val);
        if (!cleanColor) return null;
        cleanAttrs[name] = cleanColor;
        continue;
      }

      if (name === 'fill-opacity' || name === 'stroke-opacity' || name === 'opacity') {
        const cleanOpacity = sanitizeOpacityValue(val);
        if (!cleanOpacity) return null;
        cleanAttrs[name] = cleanOpacity;
        continue;
      }

      if (name === 'class') {
        const parsed = sanitizeClasses(val);
        if (!parsed.ok) return null;
        classTokens = parsed.tokens;
        if (parsed.value) {
          cleanAttrs.class = parsed.value;
        }
        continue;
      }

      if (name === 'transform') {
        if (!SAFE_TRANSFORM_REGEX.test(val)) return null;
        cleanAttrs.transform = val.trim();
        continue;
      }

      if (name === 'pathLength') {
        const num = Number(val);
        if (!Number.isFinite(num) || num <= 0) return null;
        cleanAttrs.pathLength = String(val.trim());
        continue;
      }

      cleanAttrs[name] = val.trim();
    }

    // Enforce lm-k-draw pathLength integrity
    if (classTokens.includes('lm-k-draw')) {
      const pl = cleanAttrs.pathLength;
      if (!pl || !Number.isFinite(Number(pl)) || Number(pl) <= 0) {
        return null;
      }
    }

    const children: SanitizedSvgNode[] = [];
    for (const child of Array.from(el.childNodes)) {
      if (child.nodeType === 1) {
        const sanitizedChild = walk(child as Element, false);
        if (!sanitizedChild) return null;
        children.push(sanitizedChild);
      } else if (child.nodeType === 3) {
        // Only whitespace text nodes are allowed inside SVG structure
        if (child.textContent && child.textContent.trim().length > 0) {
          return null;
        }
      } else if (child.nodeType === 4 || child.nodeType === 7) {
        // Reject CDATA and Processing Instructions
        return null;
      }
      // Comment nodes (nodeType === 8) are silently dropped
    }

    if (isRoot) {
      cleanAttrs.viewBox = '0 0 24 24';
      cleanAttrs.fill = 'none';
      const rootClasses = new Set(['lm-glyph', ...classTokens]);
      cleanAttrs.class = Array.from(rootClasses).join(' ');
    }

    return { tag, attrs: cleanAttrs, children };
  };

  const sanitizedRoot = walk(root, true);
  if (!sanitizedRoot || primitiveCount < 1) {
    return null;
  }
  return sanitizedRoot;
}

/**
 * Convenience string serializer built from a strictly rebuilt SVG DOM tree.
 */
export function sanitizeLumenSvg(rawXml: string): string | null {
  const ast = parseAndSanitizeLumenSvg(rawXml);
  if (!ast || typeof document === 'undefined' || typeof XMLSerializer === 'undefined') {
    return null;
  }

  const buildEl = (node: SanitizedSvgNode, isRoot: boolean): SVGElement => {
    const el = document.createElementNS(SVG_NS, node.tag);
    for (const [k, v] of Object.entries(node.attrs)) {
      el.setAttribute(k, v);
    }
    if (isRoot) {
      el.setAttribute('aria-hidden', 'true');
      el.setAttribute('focusable', 'false');
    }
    for (const child of node.children) {
      el.appendChild(buildEl(child, false));
    }
    return el;
  };

  const domRoot = buildEl(ast, true);
  return new XMLSerializer().serializeToString(domRoot);
}

// ============================================================================
// In-Memory Deduplicated Glyph Fetch Cache
// ============================================================================

const glyphCache = new Map<string, SanitizedSvgNode | null>();
const inflightRequests = new Map<string, Promise<SanitizedSvgNode | null>>();

function buildGlyphUrl(path: string, version?: string): string {
  const v = version?.trim();
  return v ? `${path}?v=${encodeURIComponent(v)}` : path;
}

export function getCachedGlyph(path: string, version?: string): SanitizedSvgNode | null | undefined {
  return glyphCache.get(buildGlyphUrl(path.trim(), version));
}

export function clearGlyphCache(): void {
  glyphCache.clear();
  inflightRequests.clear();
}

export function fetchSanitizedGlyph(path: string, version?: string): Promise<SanitizedSvgNode | null> {
  const trimmed = path.trim();
  if (!isSafeGlyphPath(trimmed)) {
    return Promise.resolve(null);
  }

  const requestUrl = buildGlyphUrl(trimmed, version);

  if (glyphCache.has(requestUrl)) {
    return Promise.resolve(glyphCache.get(requestUrl) ?? null);
  }

  const existing = inflightRequests.get(requestUrl);
  if (existing) {
    return existing;
  }

  const promise = fetch(requestUrl, {
    headers: { Accept: 'image/svg+xml, text/plain;q=0.9' },
  })
    .then(async (res) => {
      if (!res.ok) return null;
      const text = await res.text();
      return parseAndSanitizeLumenSvg(text);
    })
    .catch(() => null)
    .then((ast) => {
      glyphCache.set(requestUrl, ast);
      inflightRequests.delete(requestUrl);
      return ast;
    });

  inflightRequests.set(requestUrl, promise);
  return promise;
}
