# Bootly — Lumen Matrix 01 Design & Motion Specification

> **Design System**: **Lumen Matrix 01** (*点阵精密仪*)
> **Brand Identity**: **Matrix Reticle B** (*点阵校准标*)
> **Product**: Bootly (`https://nav.tsio.top`) — Precision Personal Navigation Instrument
> **Visual Lineage**: Braun / Dieter Rams Functionalism × Precision Observatory Instrumentation × Nothing Tactile Dot-Matrix
> **Target Performance**: Locked 60fps compositor-first motion across Desktop, Tablet, and Mobile (`0%` idle canvas CPU)

---

## 0. Non-Negotiable Architectural Mandates

Every component, icon, and CSS rule in Bootly MUST enforce these three foundational laws without exception:

1. **Zero Geometry Clash (Single Disciplined Corner System)**
   - Previous rounded tiles clashed visually with sharp `90°` hover corner brackets. **Lumen Matrix 01** eliminates all corner tension by unifying the entire UI onto one precision architectural radius scale:
     - **`2px`** — All tactile units (App Tiles, Detail Cards, Inputs, Buttons, Segmented Controls, Keycaps, Menu Rows, Search Items, Dock Slots).
     - **`4px`** — Outer floating frames only (Pinned Dock Shell, Command Palette, Settings Drawer, Context Menu Container, Popovers, Mobile Bottom Sheet top corners `4px 4px 0 0`).
     - **`0px`** — Hairline dividers, scanlines, progress tracks, Vernier active bar, and flush `6px × 6px` right-angle corner registration brackets (`┌ ┐ └ ┘`).
   - **Zero bubbly SaaS pills**: `border-radius: 9999px` is **forbidden** on buttons, tabs, inputs, badges, and search bars. The only circles permitted in the system are microscopic `4px–6px` LED status indicators, dot-matrix calibration points, and vector glyph dots.
   - Because tiles and cards use crisp `2px` technical micro-corners, flush `1.5px` right-angle corner brackets at `inset: -1px` align cleanly along the tile perimeter with zero visual gap or geometric contradiction.

2. **Zero `框中有框` (Strict Single-Surface Tactile Instrument)**
   - Every App Tile (`AppTile.tsx`) and Detail Card (`DetailCard.tsx`) is **ONE continuous tactile surface**.
   - Custom `Lumen Matrix` vector/dot-matrix SVGs sit **directly** in open negative space on the tile or card surface (`32×32px` Grid / `28×28px` Card / `24×24px` Dock / `20×20px` Palette & Menu).
   - **Strictly forbidden**: inner square icon boxes, double borders, white `pearl` backing squares, nested rounded squircle plates, or tinted inner icon chips.
   - Even legacy/user-added raster images, Iconify glyphs, or text monograms blend cleanly onto the single surface with zero nested frame (see [Section 3.4](#34-non-svg-graceful-fallback-zero-box-in-box)).

3. **Calm at Rest, Physically Kinetic on Intent**
   - **Idle state is silent**: No ambient spinning icons, no pulsing neon borders, no bouncing badges.
   - **Intentional interaction is vivid and damped**: Cursor motion subtly illuminates the `20px` dot-matrix calibration field; hovering a tile snaps flush `┌ ┐ └ ┘` registration brackets inward and triggers a single calibrated kinetic response inside its SVG glyph; clicking delivers a `60ms` mechanical detent (`scale(0.975)`) with crisp spring rebound; switching categories sweeps a luminous vertical calibration scanline across the stage.

---

## 1. Unified Geometric & Material Grammar

### 1.1 Corner Radius & Stroke Hierarchy

| Token | Value | Applied Components |
| :--- | :---: | :--- |
| `--radius-hairline` | `0px` | Grid dividers, corner registration brackets (`┌ ┐ └ ┘`), Vernier active bar, scanlines, range tracks |
| `--radius-unit` | `2px` | App Tiles, Detail Cards, Omnibar, Category Tabs, Buttons, Keycaps (`⌘K`), LAN micro-tags, Dock item hit slots, Input fields, Context menu rows |
| `--radius-panel` | `4px` | Pinned Dock outer shell, Command Palette dialog, Settings Drawer panel, Context Menu popover, Search Engine dropdown, Mobile Bottom Sheet (`4px 4px 0 0`) |
| `--border-hairline` | `1px` | Standard instrument borders & structural dividers |
| `--bracket-stroke` | `1.5px` | Hover/focus `6px × 6px` registration brackets (`┌ ┐ └ ┘`) |
| `--glyph-stroke` | `1.5px` | Canonical stroke weight across all `24×24` UI chrome & site SVG icons |

### 1.2 Four Built-In Instrument Surface Presets

Bootly replaces generic blurred gradients with four precision-calibrated **Instrument Surface Presets**. Each preset binds `data-preset="<id>"` and `data-tone="dark|light"` onto `<html>` (retaining `data-glass-tone` as a mirrored compatibility attribute during transition if needed).

| Preset ID | Display Name | Tone | Canvas (`--surface-canvas`) | Tile (`--surface-tile`) | Tile Hover (`--surface-tile-hover`) | Focal Beacon (`--accent-primary`) | Telemetry (`--accent-telemetry`) | Visual Character |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| `observatory-slate` *(Default)* | **天文曜岩** Observatory Slate | `dark` | `#0A0B0E` | `#101217` | `#161922` | `#FF4D2E` *(Braun Vermilion)* | `#93A3FF` *(Cool Telemetry)* | Flagship dark observatory slate with crisp vermilion focal beacon |
| `braun-ceramic` *(Flagship Light)* | **博朗素瓷** Braun Ceramic | `light` | `#F2F1EC` | `#FAF9F5` | `#FFFFFF` | `#E63E21` *(Braun Vermilion)* | `#4F62D8` *(Drafting Indigo)* | Tactile Dieter Rams matte ceramic instrument surface |
| `blueprint-cobalt` | **蓝图钴石** Blueprint Cobalt | `dark` | `#090D16` | `#0F1523` | `#162035` | `#66B3FF` *(Cyan-Blue Beacon)* | `#A5C8FF` *(Blueprint Ice)* | Deep architectural drafting slate with crisp cobalt telemetry |
| `phosphor-obsidian` | **琥珀碳曜** Phosphor Obsidian | `dark` | `#0B0A08` | `#13120F` | `#1C1A15` | `#E5A93C` *(Warm Amber Beacon)* | `#F2C97D` *(Phosphor Gold)* | Warm carbon oscilloscope aesthetic for low-glare night sessions |

#### Legacy Preset Alias Mapping (Zero-Breakage Migration)
Runtime `getWallpaperPreset(id)` in `src/lib/wallpapers.ts` MUST silently resolve legacy Optic Lens 02 preset IDs from existing `localStorage` or old backups:

| Legacy Preset ID | Maps To Canonical Preset ID |
| :--- | :--- |
| `nocturne-aurora` | `observatory-slate` |
| `obsidian-quiet` | `observatory-slate` |
| `porcelain-daylight` | `braun-ceramic` |
| `solstice-sand` | `braun-ceramic` |
| `fjord-mist` | `blueprint-cobalt` |
| `alpine-dusk` | `phosphor-obsidian` |

### 1.3 Complete Semantic CSS Token Contract (`src/styles/tokens.css`)

```css
/* ==========================================================================
   Lumen Matrix 01 — Semantic Design & Instrument Tokens
   ========================================================================== */

:root {
  /* Typography */
  --font-sans: "Geist", "Inter", "Noto Sans SC", -apple-system, BlinkMacSystemFont,
    "SF Pro Display", "PingFang SC", "Hiragino Sans GB",
    "Microsoft YaHei UI", "Microsoft YaHei", sans-serif;
  --font-mono: "Geist Mono", "JetBrains Mono", "Cascadia Mono", ui-monospace,
    SFMono-Regular, Menlo, Consolas, monospace;

  /* Unified Architectural Corner Geometry */
  --radius-hairline: 0px;
  --radius-unit: 2px;
  --radius-panel: 4px;

  /* Motion Curves */
  --ease-instrument: cubic-bezier(0.22, 1, 0.36, 1);
  --ease-detent: cubic-bezier(0.2, 0, 0, 1);
  --ease-scanline: cubic-bezier(0.25, 0.9, 0.3, 1);

  /* Z-Planes */
  --z-canvas: 0;
  --z-matrix: 1;
  --z-stage: 10;
  --z-chrome: 20;
  --z-drag: 30;
  --z-overlay: 40;
  --z-modal: 50;
  --z-toast: 60;
}

/* --------------------------------------------------------------------------
   Preset 1: observatory-slate (Default Dark)
   -------------------------------------------------------------------------- */
:root,
[data-preset="observatory-slate"] {
  color-scheme: dark;

  /* Surfaces */
  --surface-canvas: #0A0B0E;
  --surface-tile: #101217;
  --surface-tile-hover: #161922;
  --surface-chrome: rgba(16, 18, 23, 0.88);
  --surface-panel: rgba(14, 16, 21, 0.94);
  --surface-input: #0D0F14;
  --surface-subtle: rgba(255, 255, 255, 0.04);
  --surface-active-fill: rgba(255, 255, 255, 0.07);

  /* Borders & Hairlines */
  --border-subtle: rgba(255, 255, 255, 0.085);
  --border-hover: rgba(255, 255, 255, 0.20);
  --border-strong: rgba(255, 255, 255, 0.14);
  --surface-hairline-top: rgba(255, 255, 255, 0.07);
  --divider-hairline: rgba(255, 255, 255, 0.08);

  /* Typography & Icons */
  --text-primary: #F2F4F8;
  --text-secondary: #9CA3B2;
  --text-muted: #5C6373;
  --icon-primary: #DCE1EC;
  --icon-hover: #FFFFFF;

  /* Focal Beacon & Telemetry */
  --accent-primary: #FF4D2E;
  --accent-primary-soft: rgba(255, 77, 46, 0.14);
  --accent-primary-ring: rgba(255, 77, 46, 0.45);
  --accent-telemetry: #93A3FF;
  --accent-telemetry-rgb: 147, 163, 255;
  --accent-primary-rgb: 255, 77, 46;

  /* LAN Status */
  --lan-dot: #34D399;
  --lan-text: #6EE7B7;
  --lan-bg: rgba(52, 211, 153, 0.10);
  --lan-border: rgba(52, 211, 153, 0.28);

  /* Dot Matrix Stage */
  --matrix-dot-rgb: 220, 226, 240;
  --matrix-dot-base-alpha: 0.11;
  --matrix-dot-peak-alpha: 0.56;
  --matrix-reticle-alpha: 0.18;

  /* Elevation Shadows (tight mechanical grounding, zero muddy neon) */
  --shadow-unit: 0 1px 2px rgba(0, 0, 0, 0.36);
  --shadow-unit-hover: 0 6px 18px rgba(0, 0, 0, 0.42), 0 1px 2px rgba(0, 0, 0, 0.48);
  --shadow-chrome: 0 10px 30px rgba(0, 0, 0, 0.52), 0 1px 3px rgba(0, 0, 0, 0.40);
  --shadow-overlay: 0 22px 60px rgba(0, 0, 0, 0.68), 0 2px 8px rgba(0, 0, 0, 0.48);
  --backdrop-dim: rgba(6, 7, 10, 0.62);
  --scrim-base-rgb: 10, 11, 14;
}

/* --------------------------------------------------------------------------
   Preset 2: braun-ceramic (Flagship Light)
   -------------------------------------------------------------------------- */
[data-preset="braun-ceramic"] {
  color-scheme: light;

  --surface-canvas: #F2F1EC;
  --surface-tile: #FAF9F5;
  --surface-tile-hover: #FFFFFF;
  --surface-chrome: rgba(250, 249, 245, 0.90);
  --surface-panel: rgba(250, 249, 245, 0.96);
  --surface-input: #F5F4EF;
  --surface-subtle: rgba(20, 22, 26, 0.035);
  --surface-active-fill: rgba(20, 22, 26, 0.06);

  --border-subtle: rgba(20, 22, 26, 0.10);
  --border-hover: rgba(20, 22, 26, 0.24);
  --border-strong: rgba(20, 22, 26, 0.16);
  --surface-hairline-top: rgba(255, 255, 255, 0.90);
  --divider-hairline: rgba(20, 22, 26, 0.09);

  --text-primary: #17181C;
  --text-secondary: #565A64;
  --text-muted: #8B909B;
  --icon-primary: #252830;
  --icon-hover: #0E1014;

  --accent-primary: #E63E21;
  --accent-primary-soft: rgba(230, 62, 33, 0.10);
  --accent-primary-ring: rgba(230, 62, 33, 0.38);
  --accent-telemetry: #4F62D8;
  --accent-telemetry-rgb: 79, 98, 216;
  --accent-primary-rgb: 230, 62, 33;

  --lan-dot: #10B981;
  --lan-text: #047857;
  --lan-bg: rgba(16, 185, 129, 0.10);
  --lan-border: rgba(16, 185, 129, 0.30);

  --matrix-dot-rgb: 28, 30, 36;
  --matrix-dot-base-alpha: 0.13;
  --matrix-dot-peak-alpha: 0.48;
  --matrix-reticle-alpha: 0.22;

  --shadow-unit: 0 1px 2px rgba(20, 22, 26, 0.06);
  --shadow-unit-hover: 0 6px 16px rgba(20, 22, 26, 0.09), 0 1px 2px rgba(20, 22, 26, 0.07);
  --shadow-chrome: 0 10px 28px rgba(20, 22, 26, 0.12), 0 1px 3px rgba(20, 22, 26, 0.08);
  --shadow-overlay: 0 20px 54px rgba(20, 22, 26, 0.18), 0 2px 8px rgba(20, 22, 26, 0.08);
  --backdrop-dim: rgba(23, 24, 28, 0.26);
  --scrim-base-rgb: 242, 241, 236;
}

/* --------------------------------------------------------------------------
   Preset 3: blueprint-cobalt (Dark Drafting Slate)
   -------------------------------------------------------------------------- */
[data-preset="blueprint-cobalt"] {
  color-scheme: dark;

  --surface-canvas: #090D16;
  --surface-tile: #0F1523;
  --surface-tile-hover: #151E32;
  --surface-chrome: rgba(15, 21, 35, 0.88);
  --surface-panel: rgba(12, 18, 30, 0.95);
  --surface-input: #0C121E;
  --surface-subtle: rgba(165, 200, 255, 0.05);
  --surface-active-fill: rgba(102, 179, 255, 0.10);

  --border-subtle: rgba(148, 188, 255, 0.11);
  --border-hover: rgba(148, 188, 255, 0.26);
  --border-strong: rgba(148, 188, 255, 0.18);
  --surface-hairline-top: rgba(186, 216, 255, 0.08);
  --divider-hairline: rgba(148, 188, 255, 0.10);

  --text-primary: #EDF4FF;
  --text-secondary: #92A7C6;
  --text-muted: #566A89;
  --icon-primary: #D2E3FC;
  --icon-hover: #FFFFFF;

  --accent-primary: #66B3FF;
  --accent-primary-soft: rgba(102, 179, 255, 0.14);
  --accent-primary-ring: rgba(102, 179, 255, 0.45);
  --accent-telemetry: #A5C8FF;
  --accent-telemetry-rgb: 165, 200, 255;
  --accent-primary-rgb: 102, 179, 255;

  --lan-dot: #34D399;
  --lan-text: #6EE7B7;
  --lan-bg: rgba(52, 211, 153, 0.10);
  --lan-border: rgba(52, 211, 153, 0.28);

  --matrix-dot-rgb: 148, 192, 255;
  --matrix-dot-base-alpha: 0.13;
  --matrix-dot-peak-alpha: 0.58;
  --matrix-reticle-alpha: 0.22;

  --shadow-unit: 0 1px 2px rgba(2, 6, 16, 0.44);
  --shadow-unit-hover: 0 8px 20px rgba(2, 6, 16, 0.50), 0 1px 2px rgba(2, 6, 16, 0.52);
  --shadow-chrome: 0 10px 32px rgba(2, 6, 16, 0.58), 0 1px 3px rgba(2, 6, 16, 0.44);
  --shadow-overlay: 0 22px 64px rgba(2, 6, 16, 0.72), 0 2px 8px rgba(2, 6, 16, 0.52);
  --backdrop-dim: rgba(5, 9, 18, 0.64);
  --scrim-base-rgb: 9, 13, 22;
}

/* --------------------------------------------------------------------------
   Preset 4: phosphor-obsidian (Warm Instrumentation Dark)
   -------------------------------------------------------------------------- */
[data-preset="phosphor-obsidian"] {
  color-scheme: dark;

  --surface-canvas: #0B0A08;
  --surface-tile: #13120F;
  --surface-tile-hover: #1C1A15;
  --surface-chrome: rgba(19, 18, 15, 0.88);
  --surface-panel: rgba(16, 15, 12, 0.95);
  --surface-input: #0F0E0B;
  --surface-subtle: rgba(242, 220, 180, 0.045);
  --surface-active-fill: rgba(229, 169, 60, 0.10);

  --border-subtle: rgba(240, 224, 192, 0.095);
  --border-hover: rgba(240, 224, 192, 0.22);
  --border-strong: rgba(240, 224, 192, 0.15);
  --surface-hairline-top: rgba(255, 240, 210, 0.07);
  --divider-hairline: rgba(240, 224, 192, 0.085);

  --text-primary: #F5EFE4;
  --text-secondary: #A9A091;
  --text-muted: #6C655A;
  --icon-primary: #E4DCCD;
  --icon-hover: #FFFBF2;

  --accent-primary: #E5A93C;
  --accent-primary-soft: rgba(229, 169, 60, 0.14);
  --accent-primary-ring: rgba(229, 169, 60, 0.44);
  --accent-telemetry: #F2C97D;
  --accent-telemetry-rgb: 242, 201, 125;
  --accent-primary-rgb: 229, 169, 60;

  --lan-dot: #4ADE80;
  --lan-text: #86EFAC;
  --lan-bg: rgba(74, 222, 128, 0.10);
  --lan-border: rgba(74, 222, 128, 0.28);

  --matrix-dot-rgb: 235, 214, 176;
  --matrix-dot-base-alpha: 0.11;
  --matrix-dot-peak-alpha: 0.54;
  --matrix-reticle-alpha: 0.20;

  --shadow-unit: 0 1px 2px rgba(0, 0, 0, 0.44);
  --shadow-unit-hover: 0 8px 20px rgba(0, 0, 0, 0.52), 0 1px 2px rgba(0, 0, 0, 0.56);
  --shadow-chrome: 0 10px 32px rgba(0, 0, 0, 0.58), 0 1px 3px rgba(0, 0, 0, 0.46);
  --shadow-overlay: 0 22px 64px rgba(0, 0, 0, 0.72), 0 2px 8px rgba(0, 0, 0, 0.54);
  --backdrop-dim: rgba(8, 7, 5, 0.64);
  --scrim-base-rgb: 11, 10, 8;
}
```

### 1.4 Optional Custom Wallpaper Mode (`url` / `upload`)

When `wallpaper.type` is `"url"` or `"upload"`, Bootly preserves the `Lumen Matrix 01` architectural character instead of reverting to generic wallpaper soup:

1. **Image Layer (`L0`)**: Renders the custom image with smooth `360ms` fade-in and user-configured `blur` (`0–32px`, default `8px` for custom images; `0px` for presets). On load failure, silently falls back to the active preset surface.
2. **Adaptive Calibration Scrim (`L0.5`)**: Applies `rgba(var(--scrim-base-rgb), var(--scrim-opacity))` (default `0.48` on dark presets / `0.42` on `braun-ceramic`, adjustable `0–85%` in Settings) plus a subtle radial edge vignette so headers, tabs, and tiles maintain WCAG AA (`>= 4.5:1`) legibility over arbitrary photos.
3. **Dot-Matrix Overlay (`L1`)**: `DotMatrixStage.tsx` remains active above the scrim at `0.65×` opacity so the custom wallpaper still wears the signature `20px` calibration grid and `100px` reticles.
4. **Translucent Instrument Tiles**: When `[data-wallpaper-mode="custom"]` is set on `<html>`, `--surface-tile` automatically uses `color-mix(in srgb, var(--surface-tile) 84%, transparent)` with `backdrop-filter: blur(12px)` so the custom image breathes softly beneath crisp `2px` architectural tiles without losing contrast.

### 1.5 Surface Elevation Hierarchy (Z-Plane Stack)

| Layer | Z-Index | Components | Surface Material | Radius |
| :--- | :---: | :--- | :--- | :---: |
| **L0: Base Substrate** | `0` | Solid Preset Canvas or Custom Wallpaper + Scrim | `--surface-canvas` (+ optional custom image + adaptive scrim) | `0px` |
| **L1: Dot-Matrix Field** | `1` | `DotMatrixStage.tsx` (`<canvas>`) | Pointer-reactive `20px` dot grid + `100px` `+` reticles + switch scanline | `0px` |
| **L2: Instrument Stage** | `10` | Header Bar, Vernier Category Rail, App Tile Grid / Detail Card Grid, Quiet Footer | Crisp matte `--surface-tile`, `1px solid var(--border-subtle)`, top `1px` inset hairline | `2px` |
| **L3: Floating Chrome** | `20` | Pinned Bottom Dock, Sticky Utility Popovers | `--surface-chrome`, `backdrop-filter: blur(16px)`, `1px solid var(--border-strong)`, `--shadow-chrome` | `4px` outer / `2px` slots |
| **L4: Dragged / Focused** | `30` | Dragged Category Tab, Hover Tooltip | `--surface-tile-hover`, active `┌ ┐ └ ┘` brackets, `--shadow-unit-hover` | `2px` |
| **L5: Modals & Drawers** | `40–50` | Command Palette (`⌘K`), Context Menu, Settings Drawer | Backdrop `--backdrop-dim` + `blur(6px)`; Panel `--surface-panel`, `1px solid var(--border-strong)`, `--shadow-overlay` | `4px` shell / `2px` controls |
| **L6: Toast Telemetry** | `60` | Confirmation Toasts (`已复制`, `顺序已重置`) | `--surface-panel`, `2px` left `--accent-primary` status bar | `2px` |

---

## 2. Interactive Dot-Matrix Stage (`DotMatrixStage.tsx`)

The background is not a static wallpaper—it is a living, calibrated optical bench running at locked `60fps` with **`0%` idle CPU usage**.

### 2.1 Visual Geometry
- **Grid Pitch**: `20px` isotropic spacing (`x = offsetX + i * 20`, `y = offsetY + j * 20`, centered symmetrically to the viewport so margins feel balanced on all widths).
- **Primary Calibration Dots**:
  - Rest radius: `0.85px` (crisp sub-pixel anti-aliased circle).
  - Rest fill: `rgba(var(--matrix-dot-rgb), var(--matrix-dot-base-alpha))`.
- **Major Calibration Reticles (`100px` Pitch)**:
  - At every 5th grid intersection (`i % 5 === 0 && j % 5 === 0`), replace the dot with a razor-sharp `5px × 5px` `+` crosshair (horizontal `5×1px` + vertical `1×5px` snapped to crisp integer/half-pixel coordinates).
  - Rest alpha: `var(--matrix-reticle-alpha)` (`0.18–0.22`); inside cursor field ramps smoothly to `0.58` and tints faintly toward `--accent-telemetry`.

### 2.2 Pointer-Tracked Radial Illumination (Desktop Fine Pointer)
- Enabled only when `@media (hover: hover) and (pointer: fine)` and reduced-motion is `false`.
- **Damped Cursor Follower**: Tracks raw pointer `(tx, ty)` with smooth critically damped lerp `(cx += (tx - cx) * 0.18, cy += (ty - cy) * 0.18)` so rapid mouse movement leaves a silky physical wake.
- **Influence Kernel**: Radius `R = 160px`, smooth cosine falloff:
  $$w(d) = \begin{cases} \frac{1}{2}\left(1 + \cos\left(\frac{\pi d}{R}\right)\right) & d < R \\ 0 & d \ge R \end{cases}$$
- **Dot Response inside `R`**:
  - Radius swells: `r = 0.85 + 0.90 * w` (`0.85px -> 1.75px`).
  - Alpha rises: `alpha = baseAlpha + (peakAlpha - baseAlpha) * w`.
  - Chromatic nuance: Dots within `d < 0.55 * R` blend up to `22%` toward `--accent-telemetry`; the immediate center (`d < 34px`) picks up a restrained `16%` warmth of `--accent-primary`.
- **Zero Idle Burn**: The `requestAnimationFrame` loop runs **only** while `|tx - cx| > 0.25 || |ty - cy| > 0.25 || scanlineActive || pointerFadeAlpha > 0.005`. Once settled (or when cursor leaves viewport and fades out over `320ms`), `cancelAnimationFrame` stops all canvas work cleanly.

### 2.3 Category Page Switch Luminous Scanline Sweep
Whenever the user switches category tabs (via click, `[` / `]`, arrow keys, or swipe), `DotMatrixStage` receives a `{ tick, direction: 1 | -1 }` pulse:
- **Trajectory**: Sweeps horizontally across the viewport in `direction` (`left -> right` for `+1`, `right -> left` for `-1`) over `420ms` using `easeOutCubic`.
- **Visual Anatomy**:
  - A crisp `1px` vertical leading edge tinted with `--accent-primary` (`0.38` alpha) + a `52px` trailing linear gradient fade (`0.11 -> 0` alpha).
  - Dots within `±36px` of the moving scanline wave receive a transient illumination impulse (`r + 0.55 * wave`, `alpha + 0.34 * wave`), making the category switch feel like an optical instrument re-indexing its matrix.

### 2.4 Performance, Mobile & `prefers-reduced-motion` Guardrails
- **Canvas DPI Scaling**: Cap DPR at `Math.min(window.devicePixelRatio || 1, 2)` and debounce `ResizeObserver` by `100ms`.
- **Color Token Cache**: Read CSS custom properties (`--matrix-dot-rgb`, `--accent-primary-rgb`, `--accent-telemetry-rgb`, etc.) once on mount and whenever `data-preset` changes—never call `getComputedStyle()` inside the `rAF` draw loop.
- **Mobile / Coarse Pointer**: Draw the crisp static `20px` dot-matrix + `100px` reticles once on mount/resize; skip pointer tracking; still support the lightweight `420ms` category-switch scanline sweep (unless reduced motion is enabled).
- **`prefers-reduced-motion: reduce` (or user Settings toggle)**: Render one static crisp frame of the `20px` dot-matrix + `100px` reticles. Zero pointer animation, zero scanline sweep, zero `rAF` loop.

---

## 3. Single-Surface App Tile & Detail Card Anatomy (ZERO `框中有框`)

### 3.1 Typography & Tabular Telemetry Rules

```css
/* Load Geist + Geist Mono + Inter + Noto Sans SC (with fast Chinese CDN fallback) */
--font-sans: "Geist", "Inter", "Noto Sans SC", -apple-system, BlinkMacSystemFont,
  "PingFang SC", "Microsoft YaHei UI", sans-serif;
--font-mono: "Geist Mono", "JetBrains Mono", "Cascadia Mono", ui-monospace,
  SFMono-Regular, Menlo, Consolas, monospace;
```

| Role | Desktop | Tablet | Mobile | Font | Weight | Line-Height | Tracking | Features |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **Brand Wordmark** | `14px` | `14px` | `13px` | `--font-sans` | `600` | `1.1` | `0.06em` | Uppercase `BOOTLY`, subtle mono subtitle |
| **Header Clock** | `16px` | `15px` | `14px` | `--font-mono` | `500` | `1.1` | `-0.01em` | `tabular-nums`, `:SS` at `0.55` opacity |
| **Header Date / Status** | `11.5px` | `11px` | `11px` | `--font-mono` | `400` | `1.2` | `0.04em` | `--text-muted`, compact `MM.DD · 周X` |
| **Omnibar Input** | `14px` | `14px` | `15px` | `--font-sans` | `400` | `1.4` | `0` | `16px` on iOS mobile focus to prevent zoom |
| **Category Tab Label** | `13px` | `12.5px` | `12.5px` | `--font-sans` | `500` (active `600`) | `1.2` | `0.01em` | `white-space: nowrap` |
| **Tile / Card Index (`01`)** | `10px` | `10px` | `9.5px` | `--font-mono` | `500` | `1.0` | `0.06em` | `tabular-nums`, `--text-muted` |
| **App Tile Title** | `12.5px` | `12px` | `11.5px` | `--font-sans` | `500` | `1.3` | `0` | Centered, max 2 lines clamp |
| **Detail Card Title** | `13.5px` | `13.5px` | `13.5px` | `--font-sans` | `500` | `1.3` | `-0.005em` | 1-line ellipsis |
| **Detail Card Description** | `12px` | `12px` | `11.5px` | `--font-sans` | `400` | `1.45` | `0` | `--text-secondary`, max 2 lines clamp |
| **Keycap / LAN Micro-Tag** | `10px` | `10px` | `9.5px` | `--font-mono` | `500` | `1.0` | `0.06em` | Uppercase, `tabular-nums` |

### 3.2 App Tile Anatomy (`AppTile.tsx` — Grid Mode)

Every App Tile is a single tactile instrument cell (`className="lm-surface lm-tile"`):

```text
┌─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ┐  <- Flush 6px registration brackets (1.5px, --accent-primary)
│ 01                                    ↗    │  <- Top Telemetry Row (10px Geist Mono + ↗ or ● LAN)
│                                            │
│                   [ 32×32 ]                │  <- Direct Open-Canvas .lm-glyph SVG (ZERO inner frame!)
│                                            │
│                 Uptime Kuma                │  <- Crisp Label (12.5px, max 2 lines, centered)
└─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ┘
```

- **Surface Container**:
  - `background: var(--surface-tile)`, `border: 1px solid var(--border-subtle)`, `border-radius: var(--radius-unit)` (`2px`), `box-shadow: var(--shadow-unit), inset 0 1px 0 var(--surface-hairline-top)`.
  - Padding: `10px 10px 12px` (Desktop comfortable), `min-height: 122px` (`134px` spacious / `108px` compact).
  - `position: relative; display: flex; flex-direction: column; justify-content: space-between;`
- **Top Micro-Telemetry Row** (`height: 15px`, `display: flex; align-items: center; justify-content: space-between`):
  - **Left**: 2-digit zero-padded slot index (`01`, `02`, …, `27`) in `--font-mono`, `10px`, `tabular-nums`, `--text-muted` (steps to `--text-secondary` on hover).
  - **Right**:
    - If `item.lanOnly` OR (`networkMode === 'lan' && item.lanUrl`): compact `● LAN` indicator (`4px` circular dot in `--lan-dot` + `LAN` in `9.5px` `--font-mono`, `--lan-text`, zero heavy pill box).
    - Otherwise: quiet `↗` launch arrow (`11px`, `--text-muted`, `opacity: 0.35` idle -> `opacity: 1`, `color: var(--accent-primary)`, `transform: translate(1.5px, -1.5px)` on tile hover).
- **Center Open-Canvas Glyph Zone**:
  - `flex: 1; display: flex; align-items: center; justify-content: center; padding: 10px 0 8px;`.
  - Houses `<SiteIcon size={32} />` (`.lm-glyph`) directly on `--surface-tile`. **No box, no border, no background fill.**
- **Bottom Label**:
  - Centered, `12.5px`, `font-weight: 500`, `color: var(--text-primary)`, max 2 lines (`-webkit-line-clamp: 2`).
- **Flush Corner Registration Brackets (`┌ ┐ └ ┘`)**:
  - Rendered via a single lightweight pointer-events-none overlay `<span className="lm-brackets" aria-hidden="true">` (using 4 crisp `6px × 6px` L-corners at `inset: -1px`, `border-width: 1.5px`, `border-color: var(--accent-primary)`, `border-radius: 0`).
  - **Idle**: `opacity: 0`, displaced outward by `3px` along each diagonal (`TL: -3px, -3px`, `TR: +3px, -3px`, `BL: -3px, +3px`, `BR: +3px, +3px`).
  - **Hover / `:focus-visible`**: Snap crisply inward to `translate(0, 0)` and `opacity: 1` over `180ms var(--ease-instrument)`.
- **Hover & Mechanical Detent Press**:
  - **Hover** *(fine pointer)*: Surface transitions `var(--surface-tile) -> var(--surface-tile-hover)`, border `var(--border-subtle) -> var(--border-hover)`, shadow `var(--shadow-unit-hover)`, icon color `var(--icon-primary) -> var(--icon-hover)`, brackets snap in, internal SVG kinetic hook fires once.
  - **Press (`:active` / `pointerdown`)**: Crisp mechanical detent `transform: scale(0.975)` in `60ms var(--ease-detent)`.
  - **Release**: Spring rebound via `SPRING_DETENT` (`stiffness: 560, damping: 28, mass: 0.6`).

### 3.3 Detail Card Anatomy (`DetailCard.tsx` — Card Mode)

Every Detail Card shares the exact same single-surface material, `2px` corner radius, flush `6px` `┌ ┐ └ ┘` registration brackets, and `scale(0.975)` mechanical detent press (`className="lm-surface lm-card"`):

```text
┌─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ┐
│             Uptime Kuma  ● LAN                            05 │
│  [ 28×28 ]  服务在线状态与多节点可用性实时监控面板             │
│                                                            ↗ │
└─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ┘
```

- **Surface Container**: `padding: 13px 14px`, `min-height: 78px`, `display: flex; align-items: center; gap: 14px;`, `border-radius: var(--radius-unit)` (`2px`), `background: var(--surface-tile)`, `border: 1px solid var(--border-subtle)`.
- **Left Glyph Zone**: Direct open-canvas `28×28px` `.lm-glyph` SVG (`flex-shrink: 0`), seated directly on `--surface-tile` with **zero inner frame**.
- **Center Copy Column** (`min-width: 0; flex: 1`):
  - **Row 1**: Title (`13.5px`, `500`, single-line truncate) + optional inline `● LAN` mono tag (`10px`, `--lan-text` + `4px` `--lan-dot`).
  - **Row 2**: Description (`12px`, `--text-secondary`, 2-line clamp, `margin-top: 3px`).
- **Right Telemetry Column** (`align-self: stretch; display: flex; flex-direction: column; justify-content: space-between; align-items: flex-end; flex-shrink: 0`):
  - **Top**: 2-digit index (`05`) in `10px` `--font-mono`, `tabular-nums`, `--text-muted`.
  - **Bottom**: Magnetic `↗` launch arrow (`12px`, `opacity: 0.35` idle -> `opacity: 1`, `--accent-primary`, `translate(1.5px, -1.5px)` on hover).

### 3.4 Non-SVG Graceful Fallback (Zero Box-in-Box)

All 125 built-in Bootly sites use bespoke `Lumen Matrix` SVGs (`type: "svg"`). If a user adds a custom site with a legacy raster image, Iconify icon, or text monogram, `SiteIcon.tsx` guarantees **zero box-in-box**:

1. **`type: "svg"` *(Canonical Default)***:
   - Fetches and sanitizes `/uploads/glyphs/<id>.svg` (cached in-memory per session) and renders inline `<svg class="lm-glyph">` directly on the tile/card surface.
   - Inherits `color: var(--icon-primary)` -> `var(--icon-hover)` on `.lm-surface:hover`; `.lm-accent` resolves to `var(--accent-primary)`.
2. **`type: "image"` *(User-Added Raster / Custom Logo)***:
   - Renders `<img>` directly on the open tile surface at `30×30px` (Grid) / `26×26px` (Card) / `22×22px` (Dock) with `object-fit: contain; border-radius: 2px; background: transparent; border: none;`.
   - **Small-ICO Guard**: If `naturalWidth <= 24`, clamps display size to `24×24px` (`image-rendering: crisp-edges`) so it stays sharp without artificial framing.
   - **Zero White Box**: Never wraps images in an opaque `pearl` square. On dark presets, applies a barely perceptible optical edge lift (`filter: drop-shadow(0 0 1px rgba(255, 255, 255, 0.16))`) so dark monochrome logos remain discernible on `#101217` without adding a box border.
3. **`type: "iconify"`**:
   - Renders monochrome Iconify glyph directly at `30×30px` (Grid) / `26×26px` (Card) in `var(--icon-primary)` -> `var(--accent-primary)` subtle tint on hover, zero backing plate.
4. **`type: "text"` & Image `onError` Fallback**:
   - Renders an architectural **Instrument Cipher** directly on the tile surface: `1–3` uppercase characters (or 1 CJK glyph) in `--font-mono`, `font-weight: 600`, `letter-spacing: -0.02em`, optically scaled (`1 char: 20px`, `2 chars: 16px`, `3 chars: 13px` in Grid), anchored by a tiny `3×3px` `--accent-primary` calibration square at bottom-right. Zero inner box, zero broken-image icon.

---

## 4. Full Kinetic Icon & Chrome Specification

### 4.1 Brand Identity: `Matrix Reticle B` (点阵校准标)

**Concept**: A `3×3` precision optical dot matrix framed by four hairline corner calibration ticks (`┌ ┐ └ ┘`), centered on a single **Braun Vermilion `45°` diamond beacon** locking the center coordinate `[1,1]`.

#### A. Pixel-Grid Sharp Favicon (`public/favicon.svg` — `16×16` Integer Grid)
Engineered strictly on integer coordinates of a `16×16` grid so browser tabs render razor-sharp without sub-pixel mush:

```xml
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none">
  <!-- Crisp dark observatory substrate with 2px architectural micro-corner -->
  <rect x="0.5" y="0.5" width="15" height="15" rx="2" fill="#0A0B0E" stroke="#262A34" stroke-width="1"/>
  <!-- 4 Hairline Corner Reticle Ticks -->
  <path d="M2.5 5V2.5H5M11 2.5H13.5V5M13.5 11V13.5H11M5 13.5H2.5V11" stroke="#9CA3B2" stroke-width="1" stroke-linecap="square"/>
  <!-- Outer 8 Matrix Nodes (3x3 lattice minus center) -->
  <rect x="4" y="4" width="1.5" height="1.5" fill="#DCE1EC"/>
  <rect x="7.25" y="4" width="1.5" height="1.5" fill="#DCE1EC" opacity="0.65"/>
  <rect x="10.5" y="4" width="1.5" height="1.5" fill="#DCE1EC"/>
  <rect x="4" y="7.25" width="1.5" height="1.5" fill="#DCE1EC" opacity="0.65"/>
  <rect x="10.5" y="7.25" width="1.5" height="1.5" fill="#DCE1EC" opacity="0.65"/>
  <rect x="4" y="10.5" width="1.5" height="1.5" fill="#DCE1EC"/>
  <rect x="7.25" y="10.5" width="1.5" height="1.5" fill="#DCE1EC" opacity="0.65"/>
  <rect x="10.5" y="10.5" width="1.5" height="1.5" fill="#DCE1EC"/>
  <!-- Center Focal Beacon: 45-degree Braun Vermilion Diamond -->
  <polygon points="8,6 10,8 8,10 6,8" fill="#FF4D2E"/>
</svg>
```

#### B. Animated Header Brand Mark (`BrandMark.tsx` — `28×28px`, `viewBox="0 0 24 24"`)
- **Geometry**:
  - 4 hairline corner calibration brackets (`M2 6V2H6`, `M18 2H22V6`, `M22 18V22H18`, `M6 22H2V18`), `stroke="currentColor"`, `stroke-width="1.5"`, `opacity: 0.55`.
  - 8 outer calibration dots at `(6,6), (12,6), (18,6), (6,12), (18,12), (6,18), (12,18), (18,18)`, `r="1.15"`, `fill="currentColor"`.
  - Center beacon at `(12,12)`: `3.4×3.4` square rotated `45deg` (`transform-box: fill-box; transform-origin: center`), `fill="var(--accent-primary)"`.
- **Boot-Scan Wave (Once on Mount)**:
  - Outer 8 dots pulse diagonally in 4 bands (`band = row + col`: `[0,0]` at `0ms`, `[0,1][1,0]` at `45ms`, `[0,2][2,0]` at `90ms`, `[1,2][2,1]` at `135ms`, `[2,2]` at `180ms`): `opacity: 0.2 -> 1.0 -> 0.78`, `scale: 0.7 -> 1.25 -> 1.0`.
  - Simultaneously, the 4 corner brackets snap inward `2px -> 0px` (`260ms var(--ease-instrument)`), and the center vermilion beacon rotates `0deg -> 45deg` diamond lock (`SPRING_DETENT`).
- **Hover / Click**:
  - Corner brackets tighten inward `0.8px`; center vermilion diamond performs a crisp `90°` quarter-turn (`45deg -> 135deg`) with damped rebound. Clicking resets active category to `all` or scrolls to top.

### 4.2 Kinetic UI Control Icon Catalog (`src/components/icons/ChromeIcons.tsx`)

All core chrome icons are bespoke `24×24` (`strokeWidth: 1.5`, `strokeLinecap: "round"`, `strokeLinejoin: "round"`) kinetic SVGs—never generic static icon dumps:

| Control | Component Name | Visual Construction (`24×24`) | Kinetic Micro-Motion |
| :--- | :--- | :--- | :--- |
| **Grid ↔ Card Mode** | `ViewModeIcon` | 4 geometric bars/squares arranged in `2×2` (Grid) or `2` wide horizontal rows with leading dots (Card) | On mode toggle, the 4 primitives interpolate coordinates via `motion/react` spring (`SPRING_CONTROL`) so `2×2` squares physically stretch into `2` card rows (and fold back cleanly). |
| **Theme / Preset Dial** | `ThemeDialIcon` | Split optical eclipse disc (`r="7"`) + 4 cardinal calibration ticks (`N/E/S/W`) + vermilion north index dot | Hover spreads cardinal ticks outward `1.2px`. Switching presets rotates the dial by a `90°` mechanical click detent (or `180°` light↔dark eclipse flip) via `SPRING_DETENT`. |
| **WAN ↔ LAN Radar** | `NetworkRadarIcon` | Concentric signal arcs + center node dot | **WAN**: Open outer meridian arcs in `currentColor`. **LAN**: Inner node locks to solid `--lan-dot` emerald diamond and emits ONE single outward radar ping arc (`scale 0.7 -> 1.35, opacity 0.85 -> 0`, `380ms`) upon toggle, then rests calm. |
| **Omnibar Search** | `SearchViewfinderIcon` | 4 micro corner viewfinder brackets (`[ ]`) framing a minimal center optical lens dot | On Omnibar `:hover` or `:focus-within`, the 4 viewfinder brackets snap `1.5px` inward toward the center dot, and the center dot lights up in `--accent-primary`. |
| **Settings Trigger** | `ApertureIcon` | 6-blade hexagonal mechanical aperture iris inside a thin outer bezel | Hover rotates blades `+30°` and tightens inner iris `scale(0.90)`. When Settings Drawer is open, stays locked at `+60°` with `--accent-primary` center aperture accent. |
| **Grid Density** | `DensityEqualizerIcon` | 3 vertical calibration tracks with crisp rectangular fader knobs | Switching `spacious` / `comfortable` / `compact` smoothly slides the 3 fader knobs along their tracks to distinct calibrated heights (`SPRING_CONTROL`). |
| **All Categories / Reset** | `CompassIcon` | Hairline dial ring + dual-point needle (north tip in `--accent-primary`) | On hover/select, needle performs a brief critically damped compass settle (`0° -> -16° -> 5° -> 0°`, `420ms`) locking onto true north. |
| **External Launch** | `LaunchArrowIcon` | Crisp `45°` northeast vector (`↗`) | On parent `.lm-surface:hover`, translates magnetically `(+1.5px, -1.5px)` and shifts to `--accent-primary`; on click performs a quick diagonal impulse. |

### 4.3 Vernier Category Rail (`CategoryRail.tsx`)

The Category Rail behaves like a precision **Vernier caliper scale**:
- **Container**: Single sleek architectural bar (`height: 38px` desktop / `36px` mobile, `border-radius: var(--radius-unit)`, `background: var(--surface-chrome)`, `border: 1px solid var(--border-subtle)`, subtle `backdrop-filter: blur(14px)`).
- **Bottom Ruler Micro-Ticks**: Faint repeating `1px × 3px` ruler tick marks every `12px` along the bottom inside edge (`opacity: 0.14`) reinforcing instrument precision without noise.
- **Leading Virtual Tab (`全部`)**: Fixed, non-draggable tab featuring `CompassIcon` + `全部` + total site count (`125` in `10px` mono), separated from the 11 drag-reorderable categories by a crisp `1px × 16px` hairline divider (`--divider-hairline`).
- **Active Vernier Indicator**:
  - Bottom edge: `2px`-tall luminous indicator bar (`background: var(--accent-primary)`, `border-radius: 0px`) gliding seamlessly between tabs via `<motion.div layoutId="lm-vernier-bar" transition={SPRING_RAIL} />`.
  - Inline LED: A crisp `4×4px` square `--accent-primary` indicator appears to the left of the active tab label (`scale: 0 -> 1`, `160ms`).
  - Subtle active fill (`--surface-active-fill`) with crisp `--text-primary` (`600` weight).
- **Drag-to-Reorder**:
  - *Desktop*: Activates after `6px` horizontal drag distance (preserves instant tab click).
  - *Touch / Mobile*: Activates after `260ms` long-press (preserves native horizontal rail scrolling).
  - *Grabbed State*: Tab elevates to `z-index: 30`, activates flush `┌ ┐ └ ┘` registration brackets, switches cursor to `grabbing`, and displaces sibling tabs smoothly via `SPRING_DRAG_SORT`.
- **Overflow Ergonomics**: Horizontal scroll with crisp CSS `mask-image` edge feather (`24px` left/right fade) + keyboard `[` / `]` and `←` / `→` switching.

### 4.4 Site Icon CSS Kinetic Hooks (Contract for All 125 Custom SVGs)

Shared 1:1 with `docs/ICON_SYSTEM.md` (`@icon-director`). Every bespoke site icon (`uploads/glyphs/<id>.svg`) is rendered inline with root class `.lm-glyph` inside a parent `.lm-surface` (AppTile, DetailCard, DockSlot, or CommandRow).

- **Semantic Tone Classes**:
  - Default elements (`stroke="currentColor"` / `fill="currentColor"`): inherit `--icon-primary` idle -> `--icon-hover` on `.lm-surface:hover`.
  - `.lm-accent`: Single focal beacon element per icon. Sets `color: var(--accent-primary)` so **both** `stroke="currentColor"` strokes and `fill="currentColor"` micro-dots automatically adopt the preset's focal beacon without clobbering `fill="none"`.
  - `.lm-muted`: Secondary calibration lines/dots. Sets `opacity: 0.42` idle -> `0.72` on `.lm-surface:hover`.
- **Kinetic Hook Classes** *(Idle = 100% still; triggered ONLY by `.lm-surface:hover`, `.lm-surface:focus-visible`, or `.lm-surface:active`)*:

```css
/* ==========================================================================
   Lumen Matrix 01 — Site SVG Tone & Kinetic Hook Engine
   ========================================================================== */

.lm-glyph {
  display: block;
  color: var(--icon-primary);
  transition: color 180ms var(--ease-instrument);
  overflow: visible;
}

.lm-surface:hover .lm-glyph,
.lm-surface:focus-visible .lm-glyph {
  color: var(--icon-hover);
}

.lm-glyph .lm-accent {
  color: var(--accent-primary);
  transition: opacity 180ms var(--ease-instrument), transform 260ms var(--ease-instrument);
}

.lm-glyph .lm-muted {
  opacity: 0.42;
  transition: opacity 200ms var(--ease-instrument);
}

.lm-surface:hover .lm-glyph .lm-muted,
.lm-surface:focus-visible .lm-glyph .lm-muted {
  opacity: 0.72;
}

/* Shared transform origin for all kinetic SVG primitives */
.lm-glyph .lm-k-spin,
.lm-glyph .lm-k-pulse,
.lm-glyph .lm-k-nudge,
.lm-glyph .lm-k-float,
.lm-glyph .lm-k-tilt {
  transform-box: fill-box;
  transform-origin: center;
  transition: transform 280ms var(--ease-instrument);
}

/* 1. .lm-k-spin — Calibrated mechanical rotation (gears, radars, orbitals, dials) */
.lm-surface:hover .lm-glyph .lm-k-spin,
.lm-surface:focus-visible .lm-glyph .lm-k-spin {
  transform: rotate(90deg);
  transition-duration: 360ms;
}
.lm-surface:active .lm-glyph .lm-k-spin {
  transform: rotate(105deg);
  transition-duration: 80ms;
}

/* 2. .lm-k-pulse — Single telemetry beacon ping on hover (status nodes, cores) */
@keyframes lm-k-pulse-once {
  0%   { transform: scale(1); }
  42%  { transform: scale(1.38); }
  100% { transform: scale(1.12); }
}
.lm-surface:hover .lm-glyph .lm-k-pulse,
.lm-surface:focus-visible .lm-glyph .lm-k-pulse {
  animation: lm-k-pulse-once 420ms var(--ease-instrument) forwards;
}

/* 3. .lm-k-nudge — Directional launch vector impulse (arrows, cursors, trajectories) */
.lm-surface:hover .lm-glyph .lm-k-nudge,
.lm-surface:focus-visible .lm-glyph .lm-k-nudge {
  transform: translate(1.25px, -1.25px);
  transition-duration: 220ms;
}
.lm-surface:active .lm-glyph .lm-k-nudge {
  transform: translate(1.8px, -1.8px);
  transition-duration: 60ms;
}

/* 4. .lm-k-float — Precision micro-levitation (clouds, celestial objects, notes) */
.lm-surface:hover .lm-glyph .lm-k-float,
.lm-surface:focus-visible .lm-glyph .lm-k-float {
  transform: translateY(-1.4px);
  transition-duration: 260ms;
}

/* 5. .lm-k-tilt — Calibrated instrument tilt (tools, pens, flags, antennas) */
.lm-surface:hover .lm-glyph .lm-k-tilt,
.lm-surface:focus-visible .lm-glyph .lm-k-tilt {
  transform: rotate(-10deg);
  transition-duration: 240ms;
}
.lm-surface:active .lm-glyph .lm-k-tilt {
  transform: rotate(-14deg);
  transition-duration: 60ms;
}

/* 6. .lm-k-draw — Stroke trace calibration (waveforms, heartbeats, routes)
   Authors MUST set pathLength="1" on .lm-k-draw paths! */
.lm-glyph .lm-k-draw {
  stroke-dasharray: 1;
  stroke-dashoffset: 0;
}
@keyframes lm-k-draw-trace {
  0%   { stroke-dashoffset: 1; }
  100% { stroke-dashoffset: 0; }
}
.lm-surface:hover .lm-glyph .lm-k-draw,
.lm-surface:focus-visible .lm-glyph .lm-k-draw {
  animation: lm-k-draw-trace 420ms var(--ease-instrument) forwards;
}

/* Reduced Motion Override: 100% calm geometry, preserve color clarity only */
@media (prefers-reduced-motion: reduce) {
  .lm-glyph .lm-k-spin,
  .lm-glyph .lm-k-pulse,
  .lm-glyph .lm-k-nudge,
  .lm-glyph .lm-k-float,
  .lm-glyph .lm-k-tilt,
  .lm-glyph .lm-k-draw {
    animation: none !important;
    transform: none !important;
    transition: none !important;
  }
}
[data-reduced-motion="true"] .lm-glyph [class*="lm-k-"] {
  animation: none !important;
  transform: none !important;
  transition: none !important;
}
```

---

## 5. Motion & Spring Choreography (`src/lib/motion.ts`)

All motion uses `motion/react` (Framer Motion v12+) and GPU-composited properties (`transform`, `opacity`). Zero layout-thrashing per-frame `width`/`height`/`blur` animations on grid tiles.

### 5.1 Motion Token Table

| Token | Physics / Curve | Character & Usage |
| :--- | :--- | :--- |
| `SPRING_DETENT` | `{ type: "spring", stiffness: 560, damping: 28, mass: 0.6 }` | Tactile mechanical detent press/release on Tiles, Cards, Buttons, Brand diamond lock |
| `SPRING_CONTROL` | `{ type: "spring", stiffness: 480, damping: 32, mass: 0.7 }` | Kinetic UI chrome morphs (Grid↔Card icon, Equalizer knobs, Preset dial) |
| `SPRING_RAIL` | `{ type: "spring", stiffness: 460, damping: 36, mass: 0.75 }` | Vernier Category Rail active vermilion bar (`layoutId="lm-vernier-bar"`) |
| `SPRING_PAGE` | `{ type: "spring", stiffness: 390, damping: 34, mass: 0.8 }` | Horizontal category page slide & mobile touch swipe snap-back |
| `SPRING_DRAG_SORT` | `{ type: "spring", stiffness: 440, damping: 34, mass: 0.72 }` | Neighbor displacement during Category Tab drag-to-reorder |
| `SPRING_OVERLAY` | `{ type: "spring", stiffness: 460, damping: 36, mass: 0.76 }` | Command Palette (`⌘K`), Context Menu, Settings Drawer reveal |
| `EASE_INSTRUMENT` | `[0.22, 1, 0.36, 1]` | Bracket inward snap (`180ms`), scanline sweep (`420ms`), stage arrival (`360ms`) |
| `REDUCED_TRANSITION` | `{ duration: 0.10, ease: "easeOut" }` | Instantaneous quiet fade when `prefers-reduced-motion` is enabled |

### 5.2 Key Choreographies
1. **First-Paint Boot Sequence (`0–380ms`)**:
   - Canvas & `DotMatrixStage` paint immediately (`0ms`).
   - `BrandMark` runs its `360ms` diagonal boot-scan wave + `45°` vermilion diamond lock.
   - Stage content performs a crisp, restrained `280ms` `EASE_INSTRUMENT` rise (`opacity: 0 -> 1`, `y: 6px -> 0`). Transform clears on settle so Windows DirectWrite text remains razor-sharp.
2. **Category Switch + Matrix Scanline Coupling**:
   - Outgoing grid exits `x: -direction * 36, opacity: 0` (`160ms`).
   - Incoming grid enters `x: direction * 40 -> 0, opacity: 0 -> 1` (`SPRING_PAGE`).
   - Simultaneously, `DotMatrixStage` fires the `420ms` directional luminous scanline sweep across the `20px` dot field.
   - Direct touch swipe (`Tablet` / `Mobile`) tracks `1:1` after `|dx| > 10px` and `|dx| > 1.3 * |dy|`, with `0.24×` rubber-band resistance at boundaries and commit threshold `|dx| > 0.20 * stageWidth || |vx| > 420px/s`.
3. **View Mode Switch (Grid ↔ Card)**:
   - Outgoing grid fades/scales subtly `scale: 0.985, opacity: 0` (`120ms`).
   - Incoming grid enters `scale: 0.99 -> 1, opacity: 0 -> 1` (`200ms EASE_INSTRUMENT`) with micro-stagger (`8ms` per tile, capped at `96ms` total) so 27-item categories (`在线工具`) stay locked at `60fps`.
4. **Pinned Dock Hover (Desktop Fine Pointer)**:
   - Replaces rubbery macOS wave magnification with crisp architectural focus: hovered Dock slot activates mini `4px` `┌ ┐ └ ┘` registration brackets, lifts icon `translateY(-2px)`, fires its SVG kinetic hook, and reveals a sharp `2px`-corner mono tooltip (`8px` above the Dock, `120ms`).

---

## 6. Responsive Desktop / Tablet / Mobile Matrix & Chrome Layout

Real production data contains `125` sites across `11` populated categories (`5` to `27` sites per category). Every breakpoint honors `Lumen Matrix 01` proportions, `safe-area-inset-*`, and `100dvh` with zero horizontal overflow.

### 6.1 Breakpoints & Grid Specification Matrix

| Viewport | Stage Max-Width & Padding | Grid Mode Columns (`compact` / `comfortable` / `spacious`) | Grid Tile Min-Height & Gap | Card Mode Columns (`compact` / `comfortable` / `spacious`) | Card Min-Height & Gap | Glyph Size (Grid / Card / Dock) |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| **Desktop Wide (`>= 1280px`)** | `max-w: 1240px`, `px: 36px` | `8` / `7` / `6` | `108px` / `122px` / `134px`, gap `10px` | `4` / `3` / `3` | `72px` / `78px` / `86px`, gap `10px` | `32px` / `28px` / `24px` |
| **Desktop (`1024–1279px`)** | `max-w: 1060px`, `px: 28px` | `7` / `6` / `5` | `106px` / `118px` / `130px`, gap `10px` | `3` / `3` / `2` | `72px` / `78px` / `84px`, gap `10px` | `32px` / `28px` / `24px` |
| **Tablet (`640–1023px`)** | `100%`, `px: 20px` | `6` / `5` / `4` | `102px` / `112px` / `122px`, gap `8px` | `3` / `2` / `2` | `70px` / `76px` / `80px`, gap `8px` | `30px` / `26px` / `22px` |
| **Mobile (`< 640px`)** | `100%`, `px: 14px` | `4` / `3` / `3` | `96px` / `106px` / `114px`, gap `8px` | `1` / `1` / `1` | `68px` / `72px` / `76px`, gap `8px` | `28px` / `24px` / `22px` |

> **Architectural Tightness**: Notice the `8px–10px` disciplined grid gap! Unlike mushy wide-gutter icon clouds, crisp `10px` gutters between `2px`-corner matte tiles create an unmistakable instrument console rhythm where the underlying `20px` dot-matrix canvas reads cleanly through every seam.

### 6.2 Top Instrument Header (`AmbientHeader.tsx` + `Omnibar.tsx`)

- **Desktop (`>= 1024px`) — Two-Line Precision Deck (or Compact Single-Deck)**:
  - **Row 1 (Telemetry & Controls Bar, `height: 44px`)**:
    - *Left*: `BrandMark` (`Matrix Reticle B`, `28×28px`) + `BOOTLY` uppercase wordmark (`14px`, `600`, tracking `0.08em`) + hairline divider `|` + compact live Clock & Date (`15:42:08 · 12.05 周六`, `Geist Mono`, `tabular-nums`, clickable to toggle seconds).
    - *Center*: **Instrument Omnibar** (`max-width: 480px`, `flex: 1`, `height: 38px`, `border-radius: 2px`, `--surface-input`, `1px solid var(--border-subtle)`):
      - Left: Engine Selector button (`2px` corner, crisp icon + caret, opens `4px`-corner dropdown).
      - Leading icon: `SearchViewfinderIcon` (brackets snap inward on focus).
      - Input: Clean placeholder `搜索 125 个站点或网页...` + anchored instant local results panel (`4px` outer corner, `2px` rows with `20×20px` inline `.lm-glyph`, category mono tag, LAN indicator).
      - Right: Crisp `2px`-corner `⌘K` keycap (`10px` mono, `border: 1px solid var(--border-subtle)`) or `×` clear button when typing.
      - Focus State: Border transitions cleanly to `--accent-primary` (`1px`) with subtle `2px` outer `--accent-primary-soft` focus frame.
    - *Right*: **Precision Utility Cluster** (`display: flex; gap: 6px;`):
      1. **View Mode Toggle** (`36×36px` or segmented `2px`-corner button with `ViewModeIcon`).
      2. **Theme/Preset Quick Dial** (`36×36px` `2px`-corner button with `ThemeDialIcon` — single click cycles light/dark or opens quick preset popover; tooltip shows active preset name).
      3. **Network `WAN/LAN` Switch** (`height: 36px`, `padding: 0 10px`, `2px`-corner button with `NetworkRadarIcon` + `WAN`/`LAN` mono label; tints `--lan-bg` / `--lan-border` when `LAN` is active).
      4. **Settings Trigger** (`36×36px` `2px`-corner button with `ApertureIcon`).
  - **Row 2 (Vernier Category Rail, `margin-top: 14px`)**: Full-width aligned to stage container.
- **Tablet (`640–1023px`)**:
  - Row 1: `BrandMark` + Clock/Date left, Utility Cluster right.
  - Row 2 (`margin-top: 10px`): Full-width `40px` Omnibar.
  - Row 3 (`margin-top: 10px`): Horizontally scrollable Vernier Category Rail.
- **Mobile (`< 640px`)**:
  - Row 1 (`height: 40px`): `BrandMark` + compact `HH:MM` mono clock left; compact `34×34px` `ViewModeIcon` + `NetworkRadarIcon` + `ApertureIcon` right.
  - Row 2 (`margin-top: 10px`): Full-width `40px` Omnibar (`font-size: 16px` to prevent iOS auto-zoom).
  - Row 3 (`margin-top: 10px`): Horizontally scrollable Vernier Category Rail (`36px` tall).

### 6.3 Pinned Bottom Dock (`PinnedDock.tsx`)
- Fixed bottom-center (`bottom: max(16px, env(safe-area-inset-bottom))`).
- Outer shell: `border-radius: var(--radius-panel)` (`4px`), `padding: 6px`, `background: var(--surface-chrome)`, `backdrop-filter: blur(16px)`, `border: 1px solid var(--border-strong)`, `box-shadow: var(--shadow-chrome)`.
- Inner slots (`className="lm-surface lm-dock-slot"`): `40×40px` (`38×38px` mobile), `border-radius: 2px`, transparent idle -> `--surface-active-fill` on hover with `4px` flush `┌ ┐ └ ┘` registration brackets + direct `24×24px` (`22×22px` mobile) `.lm-glyph` SVG.
- Right end: `1px × 20px` hairline vertical divider + `40×40px` `⌘K` Command Palette launch button (`SearchViewfinderIcon`).
- Mobile (`< 640px`): Max `5` pinned apps + `⌘K`, smoothly tucks down (`translateY(115%), opacity: 0, 160ms`) while Omnibar input is focused.

### 6.4 Overlays: Command Palette, Context Menu & Settings Drawer

1. **Command Palette (`CommandPalette.tsx` — `⌘K` / `/`)**:
   - Outer shell: `max-width: 580px`, `border-radius: 4px`, `--surface-panel`, `1px solid var(--border-strong)`, `--shadow-overlay`.
   - Top search bar with `SearchViewfinderIcon` + `ESC` `2px` keycap.
   - Result rows: `height: 44px`, `border-radius: 2px`, `20×20px` direct open-canvas `.lm-glyph`, title + description snippet + category mono tag + `● LAN` if applicable; active row highlighted with `--surface-active-fill` + `2px` left `--accent-primary` bar.
   - Footer keycap legend (`↑↓ 选择` · `↵ 打开` · `ESC 关闭`, `10px` mono).
2. **Context Menu (`ContextMenu.tsx`)**:
   - Desktop/Tablet: `width: 236px`, `border-radius: 4px`, `--surface-panel`, `padding: 6px`, compact header (`20×20px` glyph + title + full description + hostname) + hairline divider + `2px`-corner action rows (`新标签打开`, `内网/外网打开`, `复制链接`, `固定/取消固定到 Dock`).
   - Mobile (`< 640px`): Bottom action sheet (`border-radius: 4px 4px 0 0`, `28×3px` top drag bar, `padding-bottom: max(16px, env(safe-area-inset-bottom))`).
3. **Settings Drawer (`SettingsDrawer.tsx`)**:
   - Desktop/Tablet: Right-hand architectural drawer (`width: 360px`, `inset: 12px 12px 12px auto`, `border-radius: 4px`, `--surface-panel`, `1px solid var(--border-strong)`).
   - Mobile: Bottom sheet (`max-height: 82dvh`, `border-radius: 4px 4px 0 0`, swipe-down dismiss).
   - **Grouped Instrument Controls**:
     - **01 · 仪器表面预设 Instrument Surface**: `2×2` visual swatch grid for the 4 canonical presets (`observatory-slate`, `braun-ceramic`, `blueprint-cobalt`, `phosphor-obsidian`) — each swatch previews its real canvas color, mini `6px` dot-matrix texture, mini `2px` tile preview, and focal beacon dot, plus active `┌ ┐ └ ┘` selection lock!
     - **02 · 自定义壁纸 Custom Wallpaper (Optional)**: Collapsible/inline URL input + Blur (`0–32px`) & Scrim (`0–85%`) precision range sliders (`0px` track, `2px` square `--accent-primary` thumb).
     - **03 · 显示与密度 Display & Density**: `ViewModeIcon` segmented toggle (`grid` / `card`) + `DensityEqualizerIcon` 3-way selector (`compact` / `comfortable` / `spacious`).
     - **04 · 行为与遥测 Behavior**: `WAN/LAN` toggle, Open in New Tab, Show Clock / Show Seconds, Show Dock, Reduce Motion, Reset Category Order, Reset All Preferences.

### 6.5 Empty, Search & Error States
- **Empty Search Filter**: Centered `SearchViewfinderIcon` (`32px`, `--text-muted`), mono status `NO MATCHING NODES`, and a crisp `2px`-corner action button (`按 Enter 使用 [Bing] 搜索 "<query>"`).
- **Empty Category**: Minimal mono readout `EMPTY SECTOR // 00 ITEMS` + quiet CLI hint `bootly site add --group <id> ...`.
- **Data Load Error**: Centered `4px`-corner diagnostic panel on `observatory-slate` dot-matrix canvas with vermilion status dot, error detail, and `2px`-corner **重新加载 Retry** button.

---

## 7. Engineering & Schema Alignment Checklist

To build **Lumen Matrix 01** cleanly across frontend, schema, and CLI:

1. **Canonical Preset IDs** (`data/bootly.schema.json`, `cli/bootly.py`, `src/types/bootly.ts`, `src/lib/wallpapers.ts`):
   - `observatory-slate` *(Default, `dark`)*
   - `braun-ceramic` *(`light`)*
   - `blueprint-cobalt` *(`dark`)*
   - `phosphor-obsidian` *(`dark`)*
   - Runtime fallback aliases in `wallpapers.ts` map legacy `nocturne-aurora` / `obsidian-quiet` / `porcelain-daylight` / `solstice-sand` / `fjord-mist` / `alpine-dusk` seamlessly.
2. **Icon Schema Extension** (coordinated with `docs/ICON_SYSTEM.md`):
   - `icon.type`: `"svg" | "image" | "iconify" | "text"` (all 125 existing sites migrate to `type: "svg"`, `value: "/uploads/glyphs/<site-id>.svg"`).
   - `SiteIcon.tsx` fetches, validates/sanitizes (tag/attribute allowlist per `docs/ICON_SYSTEM.md`), caches, and renders inline `<svg class="lm-glyph">` directly on the tile/card surface with zero inner frame.
3. **HTML & Fonts (`index.html`, `public/favicon.svg`)**:
   - Replace `public/favicon.svg` with the `16×16` integer-grid **`Matrix Reticle B`** SVG.
   - Load `Geist` + `Geist Mono` (or `Inter` + `JetBrains Mono` + `Noto Sans SC` with fast CDN fallback) and set `<html lang="zh-CN" data-preset="observatory-slate" data-tone="dark">`.
   - Keep `<meta name="theme-color">` dynamically synced to active preset's `--surface-canvas` (`#0A0B0E`, `#F2F1EC`, `#090D16`, `#0B0A08`).
4. **Stylesheets**:
   - Replace `src/styles/optic-lens.css` with `src/styles/lumen-matrix.css` containing `.lm-surface`, `.lm-brackets`, `.lm-glyph`, `.lm-accent`, `.lm-muted`, and all 6 `.lm-k-*` kinetic hook rules.
   - Update `src/styles/tokens.css` with the exact 4 preset blocks from [Section 1.3](#13-complete-semantic-css-token-contract-srcstylestokenscss).
5. **Component Replacements & Upgrades**:
   - Replace `WallpaperStage.tsx` with `DotMatrixStage.tsx` (which also hosts optional custom URL/upload wallpaper + scrim underneath the `20px` dot-matrix `<canvas>`).
   - Add `BrandMark.tsx` (`Matrix Reticle B` animated header mark) and `src/components/icons/ChromeIcons.tsx` (all 8 kinetic UI control icons).
   - Refactor `AppTile.tsx`, `DetailCard.tsx`, `CategoryRail.tsx`, `AmbientHeader.tsx`, `Omnibar.tsx`, `PinnedDock.tsx`, `CommandPalette.tsx`, `ContextMenu.tsx`, and `SettingsDrawer.tsx` to enforce `2px`/`4px`/`0px` geometry and zero box-in-box rendering.
