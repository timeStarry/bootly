import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  isSafeGlyphPath,
  parseAndSanitizeLumenSvg,
  sanitizeLumenSvg,
} from '../svgSanitizer';

const VALID_COSMOS_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none">
  <g class="lm-k-spin">
    <ellipse cx="12" cy="12" rx="9" ry="4.2" transform="rotate(-28 12 12)" stroke="currentColor" stroke-width="1.25" class="lm-muted" />
    <circle cx="19.5" cy="8.1" r="1.4" fill="currentColor" class="lm-accent lm-k-pulse" />
  </g>
  <path d="M12 5.5L13.5 10.5L18.5 12L13.5 13.5L12 18.5L10.5 13.5L5.5 12L10.5 10.5Z" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
</svg>`;

const VALID_UPTIME_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none">
  <path d="M3 12H6.8L9 7L12.2 17.5L15 10L16.8 12H20.5" pathLength="1" stroke="currentcolor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" class="lm-k-draw" />
  <circle cx="20.5" cy="12" r="1.4" fill="currentColor" class="lm-accent lm-k-pulse" />
</svg>`;

const VALID_BRAND_COLORED_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
  <circle cx="12" cy="12" r="8.5" fill="#22c55e" fill-opacity="0.22" stroke="#22c55e" stroke-opacity="0.95" />
  <path d="M5.5 12H8.5L10.5 8L13.5 16L15.5 11.5L18.5 12" pathLength="1" stroke="#34d399" class="lm-k-draw" />
</svg>`;

describe('Lumen Matrix SVG sanitizer & path guard', () => {
  it('allows only strictly safe local /uploads/glyphs/<id>.svg paths', () => {
    expect(isSafeGlyphPath('/uploads/glyphs/blog-tsio.svg')).toBe(true);
    expect(isSafeGlyphPath('/uploads/glyphs/uptime_kuma_01.svg')).toBe(true);
    expect(isSafeGlyphPath('https://evil.example.com/x.svg')).toBe(false);
    expect(isSafeGlyphPath('/uploads/glyphs/../secret.svg')).toBe(false);
    expect(isSafeGlyphPath('/uploads/icons/foo.svg')).toBe(false);
    expect(isSafeGlyphPath('/uploads/glyphs/UPPER.svg')).toBe(false);
  });

  it('accepts valid Lumen Matrix SVGs, normalizes currentColor, and attaches lm-glyph', () => {
    const ast = parseAndSanitizeLumenSvg(VALID_COSMOS_SVG);
    expect(ast).not.toBeNull();
    expect(ast!.tag).toBe('svg');
    expect(ast!.attrs.viewBox).toBe('0 0 24 24');
    expect(ast!.attrs.fill).toBe('none');
    expect(ast!.attrs.class).toContain('lm-glyph');
    expect(ast!.children).toHaveLength(2);

    const uptimeAst = parseAndSanitizeLumenSvg(VALID_UPTIME_SVG);
    expect(uptimeAst).not.toBeNull();
    expect(uptimeAst!.children[0]!.attrs.stroke).toBe('currentColor');

    const serialized = sanitizeLumenSvg(VALID_UPTIME_SVG);
    expect(serialized).toContain('class="lm-glyph"');
    expect(serialized).toContain('aria-hidden="true"');
  });

  it('allows safe 6-digit hex brand colors and valid fill-opacity / stroke-opacity values', () => {
    const ast = parseAndSanitizeLumenSvg(VALID_BRAND_COLORED_SVG);
    expect(ast).not.toBeNull();
    expect(ast!.children[0]!.attrs.fill).toBe('#22c55e');
    expect(ast!.children[0]!.attrs['fill-opacity']).toBe('0.22');
    expect(ast!.children[0]!.attrs.stroke).toBe('#22c55e');
    expect(ast!.children[0]!.attrs['stroke-opacity']).toBe('0.95');
    expect(ast!.children[1]!.attrs.stroke).toBe('#34d399');
  });

  it('rejects forbidden elements, event handlers, inline styles, and protocol URIs', () => {
    expect(
      parseAndSanitizeLumenSvg(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><script>alert(1)</script><circle cx="12" cy="12" r="4" fill="currentColor"/></svg>`,
      ),
    ).toBeNull();

    expect(
      parseAndSanitizeLumenSvg(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><style>.x{fill:red}</style><circle cx="12" cy="12" r="4" fill="currentColor"/></svg>`,
      ),
    ).toBeNull();

    expect(
      parseAndSanitizeLumenSvg(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="4" fill="currentColor" onclick="alert(1)"/></svg>`,
      ),
    ).toBeNull();

    expect(
      parseAndSanitizeLumenSvg(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="4" fill="currentColor" style="fill:red"/></svg>`,
      ),
    ).toBeNull();

    expect(
      parseAndSanitizeLumenSvg(
        `<!DOCTYPE svg><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="4" fill="currentColor"/></svg>`,
      ),
    ).toBeNull();

    expect(
      parseAndSanitizeLumenSvg(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><foreignObject width="10" height="10"/><circle cx="12" cy="12" r="4" fill="currentColor"/></svg>`,
      ),
    ).toBeNull();

    expect(
      parseAndSanitizeLumenSvg(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="4" fill="url(#evil)"/></svg>`,
      ),
    ).toBeNull();

    expect(
      parseAndSanitizeLumenSvg(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="4" fill="javascript:alert(1)"/></svg>`,
      ),
    ).toBeNull();
  });

  it('rejects unsafe color formats, out-of-range opacity, invalid viewBox, disallowed classes, bad transforms, and lm-k-draw without pathLength', () => {
    // Disallowed rgb() / 3-digit hex / named colors
    expect(
      parseAndSanitizeLumenSvg(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="4" fill="rgb(255, 0, 0)"/></svg>`,
      ),
    ).toBeNull();

    expect(
      parseAndSanitizeLumenSvg(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="4" fill="#f00"/></svg>`,
      ),
    ).toBeNull();

    expect(
      parseAndSanitizeLumenSvg(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="4" fill="red"/></svg>`,
      ),
    ).toBeNull();

    // Out-of-range fill-opacity
    expect(
      parseAndSanitizeLumenSvg(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="4" fill="#22c55e" fill-opacity="1.5"/></svg>`,
      ),
    ).toBeNull();

    expect(
      parseAndSanitizeLumenSvg(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="4" fill="#22c55e" stroke-opacity="-0.2"/></svg>`,
      ),
    ).toBeNull();

    // Wrong viewBox
    expect(
      parseAndSanitizeLumenSvg(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" fill="none"><circle cx="12" cy="12" r="4" fill="currentColor"/></svg>`,
      ),
    ).toBeNull();

    // Disallowed class name
    expect(
      parseAndSanitizeLumenSvg(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="4" fill="currentColor" class="evil-class"/></svg>`,
      ),
    ).toBeNull();

    // Disallowed transform function (matrix / skew)
    expect(
      parseAndSanitizeLumenSvg(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="4" fill="currentColor" transform="matrix(1 0 0 1 0 0)"/></svg>`,
      ),
    ).toBeNull();

    // lm-k-draw missing pathLength
    expect(
      parseAndSanitizeLumenSvg(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><path d="M4 12H20" stroke="currentColor" class="lm-k-draw"/></svg>`,
      ),
    ).toBeNull();

    // Empty geometry (no primitives)
    expect(
      parseAndSanitizeLumenSvg(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><g></g></svg>`,
      ),
    ).toBeNull();
  });

  it('sanitizes all starter glyphs in uploads/glyphs/ cleanly without rejecting a single icon', () => {
    const glyphDir = path.resolve(process.cwd(), 'uploads/glyphs');
    const files = fs.readdirSync(glyphDir).filter((f) => f.endsWith('.svg'));
    expect(files.length).toBeGreaterThanOrEqual(20);

    const failures: string[] = [];
    for (const file of files) {
      const publicPath = `/uploads/glyphs/${file}`;
      if (!isSafeGlyphPath(publicPath)) {
        failures.push(`unsafe path: ${publicPath}`);
        continue;
      }
      const xml = fs.readFileSync(path.join(glyphDir, file), 'utf-8');
      const ast = parseAndSanitizeLumenSvg(xml);
      if (!ast) {
        failures.push(`sanitizer rejected: ${file}`);
      }
    }
    expect(failures).toEqual([]);
  });
});
