# Bootly

> **光溯星河 · Precision Personal Navigation Instrument** — Built with the **Lumen Matrix 01** (*点阵精密仪*) design language, **Matrix Reticle B** (*点阵校准标*) brand identity, bespoke kinetic SVG glyphs, decoupled static delivery, and a zero-dependency Agent-first Python CLI.

Sibling product to [`timestarry-home`](https://tsio.top) (*System 01 Optical Grating*), **Bootly** (`https://nav.tsio.top`) presents websites as calm, tactile instrument cells resting on a pointer-reactive `20px` dot-matrix optical stage — combining Braun / Dieter Rams functionalism with instant keyboard navigation and zero-auth static performance.

---

## Design Philosophy: Lumen Matrix 01 & Matrix Reticle B

- **Matrix Reticle B Brand Identity**: A `3×3` optical dot matrix framed by hairline corner ticks and centered on a `45°` Braun Vermilion diamond beacon — pixel-grid sharp at `16×16` (`public/favicon.svg`) and diagonally animated on boot in the header (`BrandMark`).
- **Unified Architectural Corner System (Zero Clash)**: Strict `2px` micro-corners on tactile units (tiles, cards, inputs, buttons, keycaps), `4px` on floating outer panels (Dock, Command Palette, Settings Drawer), and `0px` on hairlines, scanlines, and flush `6px×6px` `┌ ┐ └ ┘` hover registration brackets — zero bubbly `9999px` pills.
- **Zero `框中有框` (Single-Surface Tactile Cells + Authentic Brand-Colored SVGs)**: Every App Tile (`32×32px` glyph) and Detail Card (`28×28px` glyph) is ONE continuous machined surface. All 125 built-in sites carry bespoke hand-crafted `Lumen Matrix 01` brand-tinted SVGs (`uploads/glyphs/<id>.svg`) preserving authentic brand silhouettes and mid-luminance `#RRGGBB` brand colors (with `fill-opacity` washes + `currentColor` neutrals, zero near-black/near-white hardcoding, and subtle `--tile-brand` hover resonance) rendered directly in open negative space with zero nested icon boxes.
- **Calm at Rest, Physically Kinetic on Intent**: `0%` idle CPU usage on the `60fps` `20px` dot-matrix + `100px` `+` reticle canvas, damped cursor radial illumination (`R=160px`), `420ms` directional luminous scanline sweeps on category transitions, `60ms` mechanical detent press (`scale(0.975)`), and purposeful `.lm-k-*` SVG kinetic hooks triggered only on hover/focus/press.
- **4 Calibrated Instrument Surface Presets**: `observatory-slate` (flagship dark, `#FF4D2E` vermilion beacon), `braun-ceramic` (flagship light Dieter Rams matte ceramic, `#E63E21`), `blueprint-cobalt` (`#66B3FF` drafting cobalt), and `phosphor-obsidian` (`#E5A93C` warm amber) — plus optional Custom Wallpaper URL/Upload mode with adaptive calibration scrim and dot-matrix overlay.
- **Zero Auth, Client-Local Preferences**: No login wall or runtime server daemon. Every device persists its own view mode, density, WAN/LAN mode, preset/wallpaper, blur/scrim, dock pins, and tab order in `localStorage` (`bootly:prefs:v1`) with one-click reset to site defaults.

---

## Key Features

- **Unified Omnibar & Command Palette (`⌘K` / `Ctrl+K` / `/`)**: Instant cross-category fuzzy site filtering + switchable external web search (Bing default, Google, DuckDuckGo, GitHub, and more).
- **Dual-Network Mode (`WAN` 外网 / `LAN` 内网)**: One-click toggle switching internal services seamlessly between public URLs and private/Tailscale `lanUrl` targets, with crisp `● LAN` mono micro-indicators.
- **4 Instrument Surface Presets + Custom Wallpapers**: `observatory-slate`, `braun-ceramic`, `blueprint-cobalt`, and `phosphor-obsidian` (with graceful legacy preset alias resolution) — zero network latency, live 1-click Dark/Light rotary toggle, and optional custom image URL/upload mode.
- **Right-Click / Long-Press Context Menu**: Open in new/current tab, jump directly to alternate WAN/LAN URL, copy URL, pin/unpin to Dock, or inspect full details.
- **Agent-First CLI (`bootly`)**: Pure Python 3.9+ standard-library CLI running identically on Windows/macOS/Linux dev, GitHub Actions, and directly on production (`deploy@your-server`) with `--json`, `--dry-run`, file locking, rolling backups, atomic writes, and built-in **Lumen Matrix 01 SVG spec + validator**.

---

## Project Structure

```text
bootly/
├── .github/workflows/deploy.yml       # CI (frontend + Python 3.9/3.11 CLI tests) + Releases + SSH CD
├── bin/                               # Cross-platform CLI launchers (bootly, bootly.cmd)
├── cli/
│   ├── bootly.py                      # Self-contained zero-dependency Python 3.9+ CLI
│   └── tests/                         # unittest suite (verified on Python 3.9 & 3.11+)
├── data/
│   ├── bootly.schema.json             # Canonical JSON Schema (Draft 2020-12)
│   └── bootly.json                    # Canonical navigation dataset (version 1)
├── deploy/openresty/
│   └── bootly.conf.example              # Annotated 1Panel OpenResty reference config
├── docs/
│   ├── PRD.md                         # Product Requirements Document
│   ├── DESIGN_SPEC.md                 # Lumen Matrix 01 Design & Motion Spec
│   ├── ICON_SYSTEM.md                 # Lumen Matrix 01 Custom SVG Icon & Sanitizer Spec
│   └── ARCHITECTURE.md                # Systems Architecture & Cutover Runbook
├── scripts/
│   └── deploy.mjs                     # Local one-command atomic SSH deploy + live healthcheck
├── src/                               # React 19 + TypeScript + Tailwind v4 + Motion SPA
├── uploads/
│   └── glyphs/                        # 125 bespoke Lumen Matrix 01 SVG glyphs (/uploads/glyphs/*.svg)
├── .env.deploy.example                # Deployment environment template
└── vite.config.ts                     # Dev/preview /data & /uploads mount; code-only dist/
```

---

## Quick Start

Requires **Node.js 22+**, **pnpm 9+**, and **Python 3.9+** (for the `bootly` CLI).

```bash
pnpm install
pnpm dev          # Local dev server (mounts ./data and ./uploads automatically)
pnpm typecheck    # Strict TypeScript check
pnpm test         # Vitest unit tests
pnpm build        # Production code-only static bundle -> dist/
pnpm preview      # Preview dist/ locally with /data and /uploads mounted
```

---

## Agent-First `bootly` CLI Quick Reference

`cli/bootly.py` uses **zero third-party Python dependencies** and resolves paths automatically in order: `--data` → `BOOTLY_DATA` → `./data/bootly.json` → `/var/www/bootly/shared/data/bootly.json` (and `/var/www/bootly/shared/data/bootly.json`).

Every mutating command acquires an advisory lock, validates the full schema, writes a rolling backup (30 retained in `data/backups/`), `fsync`s a temp file (`0644`), and atomically replaces `bootly.json`.

```bash
# Run locally via pnpm or python (or `bootly` directly on the server)
pnpm bootly status --json
pnpm bootly validate --json

# Manage sites
pnpm bootly site list --group quick-links --json
pnpm bootly site add \
  --group quick-links \
  --title "Grafana" \
  --url "https://grafana.tsio.top" \
  --lan-url "http://192.168.1.100:3000" \
  --desc "Server observability dashboards" \
  --fetch-icon \
  --json
pnpm bootly site update grafana --desc "Metrics & alerts" --json
pnpm bootly site move grafana --group cloud-network --json
pnpm bootly site rm grafana --json

# Manage groups, dock, presets, search engines & icons
pnpm bootly group list --json
pnpm bootly group add --title "AI Labs" --icon sparkles --json
pnpm bootly dock pin siyuan --json
pnpm bootly wallpaper list --json
pnpm bootly wallpaper set --preset braun-ceramic --blur 0 --scrim 0 --json
pnpm bootly search default bing --json
pnpm bootly icon audit --strict --json

# Backups & live server data sync
pnpm bootly backup list --json
pnpm bootly backup restore <backup-filename.json> --json
pnpm bootly sync pull --json
pnpm bootly sync push --dry-run --json
```

### Agent Authoring Custom Site Icons (Brand-Tinted Lumen Matrix 01)

Any AI Agent adding or updating a Bootly site can query the exact machine-readable brand-tinted SVG design spec, validate a bespoke `24×24` kinetic glyph (mid-luminance `#RRGGBB` brand strokes/washes + `currentColor` neutrals), and attach it atomically (with auto-detected or explicit `--brand-color #RRGGBB`) in one deterministic workflow:

```bash
# 1. Inspect the canonical Lumen Matrix 01 SVG rules, allowlists, kinetic hooks & 3 brand-colored examples
pnpm bootly icon spec --json

# 2. Add a new site with a validated brand-colored inline SVG (saved to uploads/glyphs/<id>.svg; auto-detects icon.color)
pnpm bootly site add \
  --group quick-links \
  --id grafana \
  --title "Grafana" \
  --url "https://grafana.tsio.top" \
  --desc "可观测性仪表盘" \
  --svg-inline '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="8" fill="#f97316" fill-opacity="0.2" stroke="#f97316" stroke-width="1.5"/><path d="M6.5 16.5A7.5 7.5 0 1 1 17.5 16.5" pathLength="1" stroke="#f97316" stroke-width="1.5" stroke-linecap="round" class="lm-k-draw"/><circle cx="12" cy="12" r="1.4" fill="#f97316" class="lm-k-pulse"/></svg>' \
  --brand-color "#f97316" \
  --strict \
  --json

# 3. Or validate & attach an SVG file to an existing site
pnpm bootly icon validate ./my-glyph.svg --strict --json
pnpm bootly icon set grafana --svg-file ./my-glyph.svg --strict --json

# 4. Audit all site icons & verify full catalog integrity
pnpm bootly icon audit --strict --json
pnpm bootly validate --check-files --strict --json
```

### Direct Remote Agent Execution (Zero Rebuild)

Because `bootly` is installed at `/usr/local/bin/bootly` on `your-server` (running on system Python 3.9.2) and OpenResty serves `/data/bootly.json` directly from `shared/data/` with `Cache-Control: no-cache` + `ETag`, an AI Agent can update the live site immediately without rebuilding the frontend:

```bash
ssh -p 22 deploy@your-server "bootly site add --group quick-links --title 'Status' --url 'https://uptime.tsio.top' --json"
```

---

## Production Decoupled Topology

Bootly strictly separates **immutable frontend releases** from the **mutable live data plane**:

| Layer | Host Path (`your-server`) | OpenResty Container Path | Caching & Ownership |
| :--- | :--- | :--- | :--- |
| **Frontend Release** | `/var/www/bootly/index` | `/var/www/bootly/index` | `index.html` `no-cache`; `/assets/*` 1y `immutable` |
| **Retained Releases** | `.../sites/nav.tsio.top/releases/<stamp>-<sha>` | `.../releases/*` | Last 5 immutable builds kept for instant rollback |
| **Live Data Plane** | `.../sites/nav.tsio.top/shared/data/` | `/var/www/bootly/shared/data/` | Served at `/data/*` (`no-cache` + `ETag`); `backups/` & dotfiles blocked |
| **Persistent Uploads** | `.../sites/nav.tsio.top/shared/uploads/` | `/var/www/bootly/shared/uploads/` | Served at `/uploads/*` (`public, max-age=31536000, immutable`) |
| **Server CLI** | `.../sites/nav.tsio.top/bin/bootly.py` | Symlinked to `/usr/local/bin/bootly` | Updated atomically by deploy scripts |

- `pnpm build` outputs **code only** into `dist/` — CI and `scripts/deploy.mjs` explicitly abort if `dist/data` or `dist/uploads` ever appear.
- Deploying a new frontend release **never** overwrites `shared/data/` or `shared/uploads/`.
- See [`deploy/openresty/bootly.conf.example`](deploy/openresty/bootly.conf.example) for the complete, annotated 1Panel OpenResty configuration.

---

## CI/CD & Deployment

### 1. GitHub Actions (`.github/workflows/deploy.yml`)

Runs automatically on every push/PR to `main` and on `v*` tags:

- **`frontend` job**: `pnpm install --frozen-lockfile`, `pnpm typecheck`, `pnpm test`, `pnpm build`, verifies `#bootly-root` and strict code/data separation, archives `release.tar.gz`, and publishes a GitHub Release (with `release.tar.gz` + `cli/bootly.py`) on `v*` tags.
- **`cli-and-data` job**: Python **`3.9` & `3.11`** matrix running `py_compile`, `python -m unittest discover -s cli/tests -v`, and `python cli/bootly.py validate --check-files --strict --json` against `data/bootly.json` and `uploads/`.
- **`deploy` job (optional cloud CD)**: Enabled when repository variable `ENABLE_SSH_DEPLOY=true` (on `main`) or triggered manually via `workflow_dispatch` with `deploy: true`. Supports optional Tailscale OAuth (`TAILSCALE_OAUTH_CLIENT_ID`, `TAILSCALE_OAUTH_SECRET`) and performs an atomic frontend swap + `/usr/local/bin/bootly` update.

| Secret / Variable | Kind | Description |
| :--- | :--- | :--- |
| `SSH_HOST` | Secret | Server hostname, IP, or Tailnet host |
| `SSH_PORT` | Secret | SSH port (defaults to `22`) |
| `SSH_USER` | Secret | SSH login user (e.g. `deploy`) |
| `SSH_KEY` | Secret | Dedicated Ed25519 private key authorized on the server |
| `DEPLOY_DIR` | Secret | Host site parent directory (`.../var/www/bootly`) |
| `TAILSCALE_OAUTH_CLIENT_ID` / `_SECRET` | Secret | Optional Tailscale OAuth credentials for private-mesh SSH |
| `ENABLE_SSH_DEPLOY` | Variable | Set to `true` to enable automatic cloud CD on pushes to `main` |
| `DEPLOY_HEALTHCHECK_URL` | Variable | Optional live URL (e.g. `https://nav.tsio.top/`) verified post-deploy |

### 2. Local One-Command Atomic Deploy (`scripts/deploy.mjs`)

Recommended when your server's SSH port is reachable only over a private Tailnet:

```bash
cp .env.deploy.example .env.deploy.local
# Edit .env.deploy.local (gitignored) with host, port, user, and DEPLOY_DIR
pnpm run deploy
```

Supported flags (when invoking `node scripts/deploy.mjs` directly):

- `--dry-run` — Validate `dist/` and print deployment plan without touching SSH.
- `--with-cli` / `--no-cli` — Override `DEPLOY_INSTALL_CLI` for syncing `cli/bootly.py` → `${DEPLOY_DIR}/bin/bootly.py` + `/usr/local/bin/bootly`.
- `--skip-healthcheck` — Skip live HTTP checks (useful when staging the first bundle prior to OpenResty cutover).

---

## Instant Rollback Runbook

### Frontend-Only Rollback (<10 seconds, preserves live `shared/` data)

```bash
DEPLOY_DIR=/var/www/bootly

# List retained releases (newest first)
ls -lt "$DEPLOY_DIR/releases"

# Atomically swap back to a previous release ID
RELEASE_ID=<previous-release-id>
sudo rm -rf "$DEPLOY_DIR/index.next" "$DEPLOY_DIR/index.prev" && \
sudo cp -a "$DEPLOY_DIR/releases/$RELEASE_ID" "$DEPLOY_DIR/index.next" && \
sudo mv "$DEPLOY_DIR/index" "$DEPLOY_DIR/index.prev" && \
sudo mv "$DEPLOY_DIR/index.next" "$DEPLOY_DIR/index" && \
sudo rm -rf "$DEPLOY_DIR/index.prev"
```

### Live Data Rollback (via `bootly` Rolling Backups)

```bash
bootly backup list
bootly backup restore <backup-filename.json>
```

### Full Cutover Rollback (Restore Legacy Sun-Panel Proxy)

```bash
sudo docker start sun-panel-nav
sudo cp -a /etc/nginx/conf.d/bootly.conf.sunpanel.bak \
           /etc/nginx/conf.d/bootly.conf
sudo docker exec 1Panel-openresty nginx -t && sudo docker exec 1Panel-openresty nginx -s reload
```

---

## License

[MIT](LICENSE) — Copyright (c) 2026 TimeStarry
