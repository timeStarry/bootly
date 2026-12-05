# Bootly — Lumen Matrix 01 Custom SVG Icon System Specification

> **Icon Family**: **Lumen Matrix 01** (*点阵精密仪 · 矢量符号体系*)
> **Companion Spec**: [`docs/DESIGN_SPEC.md`](./DESIGN_SPEC.md) (*Lumen Matrix 01 Design & Motion Specification*)
> **Asset Directory**: `uploads/glyphs/<site-id>.svg`
> **Audience**: Human designers, Bootly frontend/CLI engineers, and **AI Agents** authoring or validating icons via `bootly icon spec --json`

---

## 1. Design Philosophy & Visual Cohesion

Every site icon in Bootly belongs to a single disciplined industrial-design family inspired by **Dieter Rams / Braun instrumentation, Nothing dot-matrix precision, and astronomical observatory reticles**.

### 1.1 Five Non-Negotiable Principles

1. **Zero `框中有框` (No Box-Inside-a-Box)**
   Icons sit **directly** on the open tactile tile/card surface (`.lm-surface`) with zero inner square backing plate, zero double borders, and zero white pill stickers. Never wrap an icon silhouette inside a generic decorative square or circle frame unless the real-world object is inherently a viewport or enclosure (e.g., terminal screen, monitor panel).
2. **Instant Semantic Recognizability**
   Each icon must be immediately identifiable at `24px–32px` from its primary silhouette alone—never abstract decorative squiggles or generic repeated cloud/globe templates. When multiple sites share a domain (e.g., 5 Chinese cloud consoles, 5 IP tools, 5 railway maps), each MUST carry a distinct signature visual metaphor.
3. **Authentic Brand Color + Dual-Theme Polarity Parity**
   Every site icon MUST preserve its **authentic recognizable brand silhouette** AND **authentic brand theme color(s)** so sites achieve instant 0.2-second recognition while remaining crisp across **both dark and light Lumen Matrix 01 surfaces**:
   - **Mid-Luminance Brand Hex (`#RRGGBB`)**: Use vivid, balanced 6-digit hex colors such as `#22c55e`, `#3b82f6`, `#ef4444`, `#f97316`, `#fb7299`, `#a855f7`, `#38bdf8`, `#eab308`, `#93a3ff`, `#7dd3fc`, `#e0483e` — with crisp brand strokes (`stroke="#RRGGBB"`) and delicate translucent brand fills (`fill="#RRGGBB" fill-opacity="0.18"` to `"0.28"`).
   - **Neutral Structural Lines (`currentColor`)**: Structural framing, neutral secondary geometry, and monochrome contours MUST use `currentColor` (inheriting `var(--lm-icon-primary)`). **NEVER** hardcode extreme near-black (`max(r,g,b) < 30`, e.g. `#000000`) or near-white (`min(r,g,b) > 235`, e.g. `#ffffff`) hex colors — they vanish on dark or light surfaces and are rejected under `--strict`.
   - **Zero `rgb()` / `hsl()` / Named Colors / `url()`**: Only `none`, `currentColor`, and safe 6-digit `#RRGGBB` hex colors are permitted.
   - **Optional `.lm-accent` Beacon**: Theme-reactive focal accents (`.lm-accent` -> `color: var(--accent-primary)`) remain fully supported and are optional when at least one valid mid-luminance brand hex color is present.
   - **4 Canonical Lumen Matrix 01 Presets** (all calibrated for brand-tinted precision SVGs):
     - `observatory-slate` (Default Dark — `#0A0B0E` slate + `#FF4D2E` Braun vermilion beacon)
     - `braun-ceramic` (Flagship Light — `#F2F1EC` matte ceramic + `#E63E21` vermilion beacon)
     - `blueprint-cobalt` (Dark Drafting — `#090D16` drafting slate + `#66B3FF` cobalt beacon)
     - `phosphor-obsidian` (Warm Carbon Dark — `#0B0A08` carbon + `#E5A93C` amber beacon)
4. **Calibrated Micro-Dot Matrix Signature**
   Every glyph carries the subtle **Lumen Matrix** fingerprint: **1 to 4 precision micro-dots** (`<circle r="1.1"` to `r="1.4"`) acting as functional optical semantics—status LEDs, orbital nodes, graph vertices, compass pivots, railway stations, terminal prompts, or matrix perforations. Never scatter decorative confetti dots.
5. **Restrained, Purposeful Kinetic Feedback**
   At rest (idle), all icons are **100% calm and motionless**. On parent `.lm-surface` hover, keyboard `:focus-visible`, or `:active` press, **1–2 targeted sub-elements** animate via semantic CSS kinetic hooks (`.lm-k-*`). Under `prefers-reduced-motion: reduce`, all kinetic hooks freeze cleanly to rest state.

---

## 2. Exact SVG Authoring Specification

### 2.1 Root Canvas & Optical Keylines

```xml
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none">
  <!-- geometry -->
</svg>
```

| Parameter | Canonical Value | Notes |
| --- | --- | --- |
| `viewBox` | `"0 0 24 24"` | **Mandatory exact string.** No other coordinate spaces allowed. |
| `width` / `height` | **Omitted** | Sizing is controlled by `.lm-glyph` container (`32px` Grid, `28px` Card, `24px` Dock, `20px` Palette/Menu). |
| Root `fill` | `"none"` | Required so stroke paths never default to black fill. |
| Optical Safe Area | **`[2, 22]`** (`2px` margin) | All coordinates + half stroke width must stay inside `[2, 22]` (20×20 live area) so strokes and kinetic motion never clip. |
| Optical Balance Keylines | Square: `16×16` (`4..20`) · Circle: `r="8"` (`cx=12 cy=12`) · Wide/Tall: up to `18px` (`3..21`) | Match visual weight across shapes; diagonal tips may reach `2.5`–`21.5`. |
| Corner Radius (`rx`) | `1.5` or `2` on rectilinear hardware/cards | Matches Lumen Matrix `2px` architectural micro-corners. Avoid bubbly `rx >= 4` rectangles unless representing organic pills/capsules. |
| Coordinate Precision | Integers or `.5` / max 2 decimals | Clean, compact, hand-inspectable SVG markup. |
| Complexity Budget | **4 to 14 primitives** (hard ceiling `<= 24`, file size `<= 8 KB`) | Typical bespoke glyph is `450 B – 1.8 KB`. |

### 2.2 Brand-Tinted Stroke & Fill Grammar

| Role | Attributes | Usage |
| --- | --- | --- |
| **Brand Primary Contour** | `stroke="#RRGGBB" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"` | Authentic brand-colored recognizable silhouette using mid-luminance hex (`max(r,g,b) >= 30` and `min(r,g,b) <= 235`), e.g. `#22c55e`, `#3b82f6`, `#ef4444`, `#f97316`, `#fb7299`, `#a855f7`, `#38bdf8`, `#eab308`, `#e0483e`. |
| **Brand Tinted Wash Fill** | `fill="#RRGGBB" fill-opacity="0.18"` to `"0.28"` | Delicate translucent brand interior tint paired with crisp brand strokes — gives rich depth without heavy stickers or box-in-box clutter. |
| **Brand Solid Accent Dot / Badge** | `fill="#RRGGBB" stroke="none"` (e.g. `<circle r="1.3" />` or small emblem mark) | Crisp optical beacons, brand punctuation marks, constellation nodes, or multi-tone brand accents. |
| **Neutral Structural Contour** | `stroke="currentColor" stroke-width="1.5"` (or `1.25` fine detail) | Structural neutrals (ribbons, axes, hardware bezels, dark/light-adaptive strokes). **NEVER** hardcode `#000000` or `#ffffff`! |
| **Muted Structural Layer** | `class="lm-muted"` + `stroke="currentColor"` (or `fill="currentColor"` on ghost dots) | Orbit tracks, coordinate axes, card rules, background matrix grids (`opacity: 0.42` idle → `0.72` hover). |
| **Micro-Dot Accents** | `<circle cx="..." cy="..." r="1.2" fill="#RRGGBB" />` or `fill="currentColor"` (`r` in `1.1–1.4`) | Functional optical pins, station stops, constellation nodes, telemetry LEDs. |
| **Theme-Reactive Focal Beacon (Optional)** | `class="lm-accent"` + `fill="currentColor"` or `stroke="currentColor"` | Uses active preset accent (`var(--accent-primary)`). Optional when authentic brand `#RRGGBB` colors are present; required if an icon uses purely `currentColor` (recommended 0–2 per glyph). |

> **Dual-Theme Contrast Guard (`max(r,g,b) >= 30` and `min(r,g,b) <= 235`):**
> Mid-luminance brand hexes stay crisp on both `observatory-slate` (`#0A0B0E` dark slate) and `braun-ceramic` (`#F2F1EC` light ceramic). Neutral black/white strokes MUST use `currentColor` so they invert cleanly across light and dark modes.
>
> **Zero `框中有框`:** Never wrap the whole icon silhouette in an outer decorative square border box. Sit the brand silhouette directly in open `[2..22]` negative space!

### 2.3 Canonical CSS Class Contract (Synced with `docs/DESIGN_SPEC.md`)

Only the following **9 CSS class tokens** are permitted anywhere inside a Lumen Matrix SVG:

| Class | Category | Trigger & Visual Behavior | Authoring Rule |
| --- | --- | --- | --- |
| `lm-glyph` | Root | Applied automatically by `SiteIcon.tsx` to inline `<svg>` | Optional on root `<svg>`; injected by renderer. |
| `lm-accent` | Tone | `color: var(--accent-primary)` | Optional when brand `#RRGGBB` colors are used; required on purely `currentColor` icons (`<= 2` per icon). |
| `lm-muted` | Tone | `opacity: 0.42` idle → `0.72` on `.lm-surface:hover` | Use for orbits, grids, guide lines, ghost frames. |
| `lm-k-spin` | Kinetic | Damped mechanical rotation (`0 → 90deg` hover, `105deg` active) | Put on balanced/pivoted `<g>` or symmetrical shapes (gears, orbits, radars, dials). |
| `lm-k-pulse` | Kinetic | Single beacon scale bloom (`1 → 1.38 → 1.14`, `420ms` once on hover) | Ideal on focal dots (`class="lm-k-pulse"` or `class="lm-accent lm-k-pulse"`) and telemetry LEDs. |
| `lm-k-nudge` | Kinetic | Directional launch impulse (`translate(1.25px, -1.25px)` on hover) | Ideal on arrows, cursors, rockets, trains, packet chevrons, send vectors. |
| `lm-k-float` | Kinetic | Micro-levitation (`translateY(-1.4px)` spring on hover) | Ideal on clouds, satellites, books, cards, balloons, floating blocks. |
| `lm-k-tilt` | Kinetic | Tactile instrument tilt (`rotate(-10deg)` on hover) | Ideal on wrenches, pens, flags, shields, magnifying glasses, bookmarks. |
| `lm-k-draw` | Kinetic | Oscilloscope trace sweep (`stroke-dasharray: 1; stroke-dashoffset: 1 → 0`, `420ms` once on hover) | **MUST include `pathLength="1"`** on the `<path>`, `<line>`, `<polyline>`, or `<circle>` element! |

#### Kinetic Authoring Rules
- **Stability Anchor**: Keep the main silhouette grounded and apply kinetic classes to **1–2** purposeful sub-elements (e.g., stable instrument frame + `.lm-k-draw` waveform + `.lm-accent.lm-k-pulse` peak dot).
- **Transform Origin**: CSS applies `transform-box: fill-box; transform-origin: center;` to all `.lm-k-*` elements. When rotating an off-center satellite around canvas center `(12, 12)`, wrap it with a centered guide ring inside a `<g class="lm-k-spin">` whose bounding box is centered at `(12, 12)`.
- **No Infinite Idle Loops**: Never use SMIL `<animate>` or inline `<style>` keyframes. All motion is exclusively driven by parent `.lm-surface` CSS interaction states.

### 2.4 Placement Sizes (Zero Box-in-Box)

| Surface Context | Rendered `<svg class="lm-glyph">` Size | Stroke Optical Clarity |
| --- | --- | --- |
| Grid Mode Tile (`AppTile`) | `32×32px` | `1.5` viewBox unit = `2.0px` physical |
| Card Mode (`DetailCard`) | `28×28px` | `1.5` viewBox unit = `1.75px` physical |
| Pinned Dock (`PinnedDock`) | `24×24px` | `1.5` viewBox unit = `1.5px` physical (1:1 native) |
| Command Palette / Context Menu | `20×20px` | `1.5` viewBox unit = `1.25px` physical |

---

## 3. Canonical Brand-Tinted Reference Examples

Every example below satisfies 100% of the strict validator rules (`viewBox="0 0 24 24"`, `[2..22]` safe area, authentic mid-luminance `#RRGGBB` brand colors + `fill-opacity="0.18"`–`"0.28"` washes, `currentColor` neutrals, zero `框中有框`, allowlisted tags/attributes, kinetic hooks).

### Example 1 — Blog / Cosmos (`blog-tsio` · 光溯星河的博客 · `#93a3ff` / `#7dd3fc`)
*Motif: Crescent cosmos arc + 4-point starlight core in periwinkle `#93a3ff` with `fill-opacity="0.22"`, tilted orbital ring (`lm-k-spin`), starlight cyan `#7dd3fc` beacon (`lm-k-pulse`).*

```xml
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none">
  <g class="lm-k-spin">
    <ellipse cx="12" cy="12" rx="9" ry="4.2" transform="rotate(-28 12 12)" stroke="#7dd3fc" stroke-width="1.25" class="lm-muted" />
    <circle cx="19.5" cy="8.1" r="1.4" fill="#7dd3fc" class="lm-k-pulse" />
    <circle cx="4.5" cy="15.9" r="1.1" fill="#93a3ff" class="lm-muted" />
  </g>
  <path d="M12 5.5L13.5 10.5L18.5 12L13.5 13.5L12 18.5L10.5 13.5L5.5 12L10.5 10.5Z" fill="#93a3ff" fill-opacity="0.22" stroke="#93a3ff" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
  <circle cx="6.2" cy="6.2" r="1.1" fill="currentColor" />
</svg>
```

### Example 2 — Uptime Kuma (`uptime-tsio-top` · Emerald `#22c55e`)
*Motif: Iconic rounded emerald `#22c55e` badge silhouette (`fill-opacity="0.2"`), oscilloscope ECG heartbeat trace (`lm-k-draw` with `pathLength="1"`), live emerald telemetry dot (`lm-k-pulse`).*

```xml
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none">
  <circle cx="12" cy="12" r="8.5" fill="#22c55e" fill-opacity="0.2" stroke="#22c55e" stroke-width="1.5" />
  <path d="M5.5 12H8.4L10.2 8L12.6 16.2L14.8 10.5L16.2 12H18.5" pathLength="1" stroke="#22c55e" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" class="lm-k-draw" />
  <circle cx="18.5" cy="12" r="1.3" fill="#22c55e" class="lm-k-pulse" />
</svg>
```

### Example 3 — 思源笔记 (`siyuan-tsio` · Crimson `#e0483e` + `currentColor`)
*Motif: Authentic SiYuan folded double-peak **M** ribbon combining crimson-red `#e0483e` primary facets (`fill-opacity="0.24"`) with theme-adaptive `currentColor` structural folds (`lm-k-float`).*

```xml
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none">
  <g class="lm-k-float">
    <path d="M3.5 9L8 4.5V14.5L3.5 19V9Z" fill="#e0483e" fill-opacity="0.24" stroke="#e0483e" stroke-width="1.5" stroke-linejoin="round" />
    <path d="M8 4.5L12 8.5V18.5L8 14.5V4.5Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" />
    <path d="M12 8.5L16 4.5V14.5L12 18.5V8.5Z" fill="#e0483e" fill-opacity="0.24" stroke="#e0483e" stroke-width="1.5" stroke-linejoin="round" />
    <path d="M16 4.5L20.5 9V19L16 14.5V4.5Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" />
    <circle cx="12" cy="18.5" r="1.2" fill="#e0483e" class="lm-k-pulse" />
  </g>
</svg>
```

### Example 4 — GitHub / Code Branch (`#a855f7` + `currentColor`)
*Motif: Vertical `currentColor` trunk, violet `#a855f7` merge branch (`lm-k-draw`), crisp commit rings, active HEAD beacon (`lm-k-pulse`).*

```xml
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none">
  <line x1="7" y1="7.5" x2="7" y2="16.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
  <path d="M17 8.5C17 13 13 13 7 15.5" pathLength="1" stroke="#a855f7" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" class="lm-k-draw" />
  <circle cx="7" cy="5.5" r="2" stroke="currentColor" stroke-width="1.5" />
  <circle cx="7" cy="18.5" r="2" stroke="currentColor" stroke-width="1.5" />
  <circle cx="17" cy="6.5" r="2" fill="#a855f7" fill-opacity="0.22" stroke="#a855f7" stroke-width="1.5" />
  <circle cx="17" cy="6.5" r="1.2" fill="#a855f7" class="lm-k-pulse" />
</svg>
```

---

## 4. Strict SVG Validation & Sanitization Contract

Because custom SVGs are rendered **inline** inside React (`SiteIcon.tsx`) to enable `currentColor` theming and CSS kinetic hooks, **defense-in-depth validation is enforced at BOTH write time (`cli/bootly.py`) and render time (`src/components/SiteIcon.tsx`)**.

### 4.1 Hard Constraints (Reject on Failure)

| Check | Rule | Error Code |
| --- | --- | --- |
| Encoding & Size | Valid UTF-8 text, `1 <= byteLength <= 8192` (`8 KB` max) | `SVG_SIZE_EXCEEDED` |
| XML Safety | Well-formed XML; **reject** `<!DOCTYPE`, `<!ENTITY`, XML processing instructions (`<?xml-stylesheet`), and CDATA blocks | `SVG_UNSAFE_XML` |
| Root Element | Single root element whose local tag name is `svg` (namespace empty or `http://www.w3.org/2000/svg`) | `SVG_INVALID_ROOT` |
| `viewBox` | Required on root `<svg>`, normalized whitespace MUST equal `"0 0 24 24"` | `SVG_INVALID_VIEWBOX` |
| Element Allowlist | **ONLY**: `svg`, `g`, `path`, `circle`, `rect`, `line`, `polyline`, `polygon`, `ellipse` | `SVG_FORBIDDEN_ELEMENT` |
| Forbidden Elements | Explicitly blocked: `script`, `style`, `foreignObject`, `image`, `use`, `animate`, `animateTransform`, `animateMotion`, `set`, `a`, `iframe`, `object`, `embed`, `link`, `meta`, `defs`, `filter`, `linearGradient`, `radialGradient`, `pattern`, `mask`, `clipPath`, `text`, `tspan`, `fe*` | `SVG_FORBIDDEN_ELEMENT` |
| Attribute Allowlist | Root `<svg>`: `xmlns`, `viewBox`, `fill`, `stroke`, `stroke-width`, `stroke-linecap`, `stroke-linejoin`, `class`<br>Child elements: `class`, `d`, `cx`, `cy`, `r`, `rx`, `ry`, `x`, `y`, `width`, `height`, `x1`, `y1`, `x2`, `y2`, `points`, `fill`, `fill-opacity`, `fill-rule`, `stroke`, `stroke-width`, `stroke-linecap`, `stroke-linejoin`, `stroke-opacity`, `stroke-dasharray`, `stroke-dashoffset`, `opacity`, `transform`, `pathLength` | `SVG_FORBIDDEN_ATTR` |
| Event Handlers & Inline CSS | Any `on*` attribute (`onclick`, `onload`, etc.), `style`, `href`, `xlink:href`, `src`, `id` MUST be rejected | `SVG_FORBIDDEN_ATTR` |
| Protocol / URI Ban | Any attribute value containing `javascript:`, `vbscript:`, `data:`, `url(`, or `expression(` (case-insensitive, ignoring whitespace) MUST be rejected | `SVG_UNSAFE_VALUE` |
| Color Policy | `fill` and `stroke` values MUST be `"none"`, `"currentColor"`, OR a safe 6-digit hex `^#[0-9a-fA-F]{6}$`. Disallows `rgb()`, `hsl()`, `url()`, named CSS colors, and shorthand hexes. | `SVG_HARDCODED_COLOR` |
| Opacity Policy | `fill-opacity`, `stroke-opacity`, and `opacity` (when present) MUST be valid finite numeric values in `[0.0, 1.0]`. | `SVG_INVALID_OPACITY` |
| Class Allowlist | Every space-separated token in `class` MUST be in `{lm-glyph, lm-accent, lm-muted, lm-k-spin, lm-k-pulse, lm-k-nudge, lm-k-float, lm-k-tilt, lm-k-draw}` | `SVG_INVALID_CLASS` |
| `transform` Syntax | If `transform` is present, it MUST match only numeric `translate(...)`, `rotate(...)`, `scale(...)` calls: `^(\s*(translate|rotate|scale)\(\s*[-+]?\d*\.?\d+(\s*[,\s]\s*[-+]?\d*\.?\d+){0,2}\s*\))+\s*$` | `SVG_INVALID_TRANSFORM` |
| `lm-k-draw` Integrity | Any element with class `lm-k-draw` MUST specify `pathLength="1"` (or positive numeric `pathLength`) | `SVG_DRAW_MISSING_PATHLENGTH` |
| Minimum Geometry | Must contain at least 1 visible geometric primitive (`path`, `circle`, `rect`, `line`, `polyline`, `polygon`, `ellipse`) | `SVG_EMPTY_GEOMETRY` |

### 4.2 Quality & Cohesion Warnings (Promoted to Errors with `--strict`)

| Check | Condition | Advisory |
| --- | --- | --- |
| Dual-Theme Luminance Guard | Hardcoded hex is near-black (`max(r,g,b) < 30`) or near-white (`min(r,g,b) > 235`) | Replace extreme near-black/near-white hex with `currentColor` so both Dark and Light themes remain crisp. |
| Brand Color / Accent Presence | Neither a safe mid-luminance `#RRGGBB` brand color NOR an `lm-accent` element is present, OR `> 2` `lm-accent` elements | Use authentic mid-luminance `#RRGGBB` brand colors (or 1 `lm-accent` focal beacon on neutral glyphs). |
| Kinetic Hook Presence | `0` elements with any `lm-k-*` class | Recommend 1–2 purposeful kinetic hooks for tactile hover feedback. |
| Complexity Budget | Total geometric primitives `> 20` | Simplify silhouette to 4–14 primitives for `24px–32px` legibility. |
| Optical Margin | Numeric coordinate clearly outside `[1, 23]` (heuristic check on `cx/cy/x/y/x1/y1/x2/y2`) | Keep geometry within `[2, 22]` optical safe area. |

### 4.3 Frontend Inline SVG Renderer Contract (`SiteIcon.tsx`)

1. **Path Guard**: Only fetch `icon.value` when `icon.type === "svg"` and `icon.value` matches `^/uploads/glyphs/[a-z0-9][a-z0-9_-]{0,63}\.svg$`. Never fetch remote cross-origin SVGs for inline DOM injection.
2. **In-Memory Cache + Request Deduplication**:
   - Module-scoped `Map<string, string>` caches sanitized SVG markup by path.
   - Module-scoped `Map<string, Promise<string | null>>` deduplicates concurrent requests (e.g., an item appearing in both `PinnedDock` and `AppTile`).
3. **Browser-Side Re-Sanitization (Zero-Trust)**:
   - Parse response with `new DOMParser().parseFromString(rawText, 'image/svg+xml')`.
   - Reject if `<parsererror>` is present or root is not `<svg>`.
   - Recursively rebuild a clean SVG AST using only allowlisted elements, attributes, color values (`none` | `currentColor` | safe `^#[0-9a-fA-F]{6}$`), numeric `fill-opacity`/`stroke-opacity` (`0..1`), safe `transform` syntax, and allowlisted `lm-*` classes.
   - Force `viewBox="0 0 24 24"`, `fill="none"`, `class="lm-glyph"`, `aria-hidden="true"`, `focusable="false"`.
4. **Zero-Flash Fallback**:
   - While loading, render a quiet subtle dot-matrix placeholder reticle (zero white box, zero layout shift).
   - On 404 or sanitization failure, gracefully fall back to a clean open-surface Lumen Matrix geometric monogram (zero box-in-box).

---

## 5. Data Schema Extension & CLI Contract

### 5.1 Canonical JSON Schema (`data/bootly.schema.json` & `src/types/bootly.ts`)

Extend `IconType` from `["image", "iconify", "text"]` to **`["svg", "image", "iconify", "text"]`**:

```json
{
  "icon": {
    "type": "svg",
    "value": "/uploads/glyphs/blog-tsio.svg",
    "bg": null,
    "color": "#93a3ff"
  }
}
```

- When `icon.type === "svg"`:
  - `icon.value` MUST match `^/uploads/glyphs/[a-z0-9][a-z0-9_-]{0,63}\.svg$`.
  - `icon.color` (optional) is a 6-digit hex (`^#[0-9a-fA-F]{6}$`) used for subtle `--tile-brand` hover resonance; auto-detected from the SVG by `bootly` CLI if `--brand-color` is omitted.
  - `icon.bg` defaults to `null` (ignored by renderer; zero box-in-box).
  - `icon.plate` is omitted or ignored by renderer.
- Legacy `image`, `iconify`, and `text` entries remain valid for backward compatibility; `SiteIcon.tsx` renders them seamlessly on the open tile surface without nested frame chrome.

### 5.2 CLI Commands (`cli/bootly.py`)

All new commands follow Bootly's deterministic JSON envelope (`--json`) and exit codes (`0` OK, `1` Runtime, `2` Usage, `3` Validation, `4` Not Found, `5` Conflict).

#### 1. `bootly icon spec [--json]`
Prints the canonical **Lumen Matrix 01** SVG authoring specification for AI agents and humans.
- With `--json`, returns a structured payload containing:
  - `specVersion`: `"lumen-matrix-01"`
  - `canvas`: `{ "viewBox": "0 0 24 24", "safeArea": [2, 22], "strokeWidth": 1.5, "detailStrokeWidth": 1.25, "dotRadius": [1.1, 1.4], "maxBytes": 8192 }`
  - `classes`: `{ "tone": ["lm-accent", "lm-muted"], "kinetic": ["lm-k-spin", "lm-k-pulse", "lm-k-nudge", "lm-k-float", "lm-k-tilt", "lm-k-draw"], "rules": {...} }`
  - `allowlist`: `{ "elements": [...], "rootAttributes": [...], "childAttributes": [...], "colors": ["none", "currentColor", "^#[0-9a-fA-F]{6}$"] }`
  - `examples`: 3 brand-colored canonical reference SVGs (Blog Cosmos `#93a3ff`/`#7dd3fc`, Uptime Kuma `#22c55e`, 思源笔记 `#e0483e`)
  - `workflow`: exact CLI commands to validate and attach a glyph.

#### 2. `bootly icon validate <path-or-stdin> [--strict] [--json]`
Validates an SVG file (or `-` to read UTF-8 SVG XML from stdin) against Section 4.
- `--strict`: promotes style/quality warnings (missing `lm-accent`, missing kinetic hook, >20 primitives) to validation errors.
- Exit code `0` if valid, `3` (`EXIT_VALIDATION`) if invalid.
- JSON result:
  ```json
  {
    "ok": true,
    "data": {
      "valid": true,
      "bytes": 612,
      "elementCount": 6,
      "accentCount": 1,
      "kineticHooks": ["lm-k-draw", "lm-k-pulse"],
      "errors": [],
      "warnings": []
    }
  }
  ```

#### 3. `bootly icon set <site-id> [source] [--svg-file <path>] [--svg-inline <xml>] [--brand-color #RRGGBB] [--strict]`
Extends existing `bootly icon set`:
- `--svg-file <path>` (or `-` for stdin): validates SVG, writes normalized UTF-8 file atomically to `uploads/glyphs/<site-id>.svg`, and updates site's `icon` to `{"type": "svg", "value": "/uploads/glyphs/<site-id>.svg", "bg": null, "color": "<auto-or-explicit-#rrggbb>"}`.
- `--svg-inline <xml>`: validates inline SVG XML string, writes atomically to `uploads/glyphs/<site-id>.svg`, and attaches it to `<site-id>`.
- `--brand-color #RRGGBB`: explicitly sets `icon.color`; if omitted for an SVG glyph, the primary mid-luminance brand hex is auto-detected from the SVG.
- Also supports `--icon-type svg <local-file.svg>` seamlessly.
- Existing non-SVG sources (`URL`, `iconify:...`, `text:...`, local raster image) continue working unchanged.

#### 4. `bootly site add ... [--svg-file <path> | --svg-inline <xml>] [--brand-color #RRGGBB]` & `bootly site update <id> ... [--svg-file <path> | --svg-inline <xml>] [--brand-color #RRGGBB]`
- Validates the SVG **before** mutating `data/bootly.json` (atomic all-or-nothing!).
- Writes the glyph to `uploads/glyphs/<site-id>.svg` and sets `icon: { "type": "svg", "value": "/uploads/glyphs/<site-id>.svg", "bg": null, "color": "#rrggbb" }`.
- Mutually exclusive with `--fetch-icon` / `--icon` (returns `EXIT_USAGE` if conflicting flags are passed).

#### 5. `bootly icon audit [--validate-svgs]` & `bootly validate`
- `bootly icon audit`: verifies every `/uploads/...` reference exists on disk AND validates every `type: "svg"` glyph against Section 4, reporting any invalid or non-compliant SVGs.
- `bootly validate`: validates `type: "svg"` path syntax, verifies file presence in `uploads/glyphs/`, and runs SVG security/structure validation.

---

## 6. AI Agent End-to-End Workflow (Adding a New Site with Custom Glyph)

Any AI agent managing Bootly in the future follows this deterministic 4-step loop:

```bash
# 1. Inspect canonical Lumen Matrix SVG rules & examples
bootly icon spec --json

# 2. Author bespoke 24x24 Lumen Matrix SVG and validate before writing
cat << 'EOF' > /tmp/grafana.svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none">
  <circle cx="12" cy="12" r="8.5" stroke="currentColor" stroke-width="1.25" class="lm-muted" />
  <path d="M12 12L17.5 7.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" class="lm-k-tilt" />
  <path d="M6.5 16.5A7.5 7.5 0 1 1 17.5 16.5" pathLength="1" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" class="lm-k-draw" />
  <circle cx="12" cy="12" r="1.4" fill="currentColor" class="lm-accent lm-k-pulse" />
</svg>
EOF
bootly icon validate /tmp/grafana.svg --strict --json

# 3. Add site + install validated glyph atomically into uploads/glyphs/grafana.svg
bootly site add \
  --group quick-links \
  --id grafana \
  --title "Grafana" \
  --url "https://grafana.tsio.top" \
  --desc "可观测性仪表盘" \
  --svg-file /tmp/grafana.svg \
  --json

# 4. Verify whole catalog & deploy
bootly validate --json
bootly sync push
```

---

## 7. Production 125-Site Shard Rollout Manifest

All 125 existing sites in `data/bootly.json` are partitioned into **4 balanced authoring shards** (`shard1`: 32, `shard2`: 31, `shard3`: 31, `shard4`: 31) with unique per-site creative motifs so no two icons collide visually:

- **Shard 1 (`n: 1–32`)**: `quick-links` (1–10), `cloud-network` (11–21), `directories` (22–28), `communities` part 1 (29–32)
- **Shard 2 (`n: 33–63`)**: `communities` part 2 (33–41), `online-tools` part 1 (42–63)
- **Shard 3 (`n: 64–94`)**: `online-tools` part 2 (64–68), `projects` (69–83), `learning` (84–93), `design` part 1 (94)
- **Shard 4 (`n: 95–125`)**: `design` part 2 (95–98), `resources` (99–110), `interests` (111–120), `info-hub` (121–125)

Every generated file MUST be saved to `d:\Project\bootly\uploads\glyphs\<id>.svg` and pass `bootly icon validate <file> --strict`.
