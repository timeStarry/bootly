# Bootly — Systems Architecture Specification

> **Domain**: `https://nav.tsio.top` · **Repository**: `git@github.com:timeStarry/bootly.git`
> **Target Server**: `deploy@your-server` (SSH `:22`, 1Panel OpenResty, Python 3.9.2, no Node.js)
> **Design Mandate**: Static App Shell + Decoupled Mutable Data Plane + First-Class Zero-Dependency Agent CLI

---

## 1. First-Principles Architectural Overview

Bootly replaces a containerized Go/SQLite web application (`sun-panel-nav` proxied on `127.0.0.1:13002`) with a **pure static frontend served directly by OpenResty** coupled to a **decoupled, file-backed live data plane** managed by a zero-dependency CLI (`bootly`).

### Why This Architecture
1. **Zero Auth & Zero Runtime Attack Surface**: No login routes, no session middleware, no running application server daemon, and zero idle RAM usage on the host. Browser-local display preferences live in `localStorage`.
2. **Code / Data Decoupling**: Frontend releases are immutable static bundles swapped atomically (`/var/www/bootly/index`). Live navigation data and uploaded icons live outside release directories (`/var/www/bootly/shared/{data,uploads}`).
   - Deploying a frontend update **never** overwrites live CLI-edited data or icons.
   - Running `bootly` directly on the server updates `/data/bootly.json` atomically and reflects on `https://nav.tsio.top` immediately—with **zero frontend rebuild**.
3. **True Agent-First Operability**: Because `your-server` runs **Python 3.9.2** and has **no Node.js**, writing `cli/bootly.py` in pure Python 3.9+ standard library means the **exact same executable** runs locally on Windows (`Python 3.11+`), in GitHub Actions (`Linux`), and directly on production (`deploy@your-server`) via `/usr/local/bin/bootly`.

### System Topology

```mermaid
flowchart LR
    subgraph Local["Local Dev / AI Agent (Windows/macOS/Linux)"]
        Repo["bootly repo\n(src/, cli/, data/, uploads/)"]
        LocalCLI["pnpm bootly / cli/bootly.py"]
        DeployScript["scripts/deploy.mjs"]
    end

    subgraph CI["GitHub Actions"]
        BuildJob["Build + Typecheck + Vitest\n+ Python 3.9/3.11 CLI Tests"]
        CDJob["Optional Atomic SSH Deploy\n(Tailscale / SSH)"]
    end

    subgraph Server["Production: deploy@your-server (OpenResty + Python 3.9.2)"]
        OR["1Panel OpenResty\nhttps://nav.tsio.top (TLS/HSTS)"]
        IndexDir["/var/www/bootly/index\n(Immutable Frontend Release)"]
        ReleasesDir["/var/www/bootly/releases/*\n(Last 5 Retained)"]
        SharedData["/var/www/bootly/shared/data/\nbootly.json + backups/"]
        SharedUploads["/var/www/bootly/shared/uploads/\nicons & wallpapers"]
        ServerCLI["/usr/local/bin/bootly\n(Python 3.9 stdlib)"]
    end

    Browser["Desktop / Tablet / Mobile Browser\n(React SPA + localStorage Prefs)"]

    Repo --> DeployScript
    Repo --> BuildJob --> CDJob
    DeployScript -->|"Atomic Release Swap\n(Code Only)"| IndexDir
    CDJob -->|"Atomic Release Swap"| IndexDir
    IndexDir -.->|"Retain 5"| ReleasesDir

    LocalCLI <-->|"bootly sync pull / push\n(SSH/SCP + atomic swap)"| SharedData
    LocalCLI <-->|"Uploads sync"| SharedUploads
    ServerCLI -->|"Lock -> Validate -> Backup\n-> fsync -> Atomic Rename"| SharedData
    ServerCLI -->|"icon fetch"| SharedUploads

    OR -->|"/ , /assets/* (immutable)"| IndexDir
    OR -->|"/data/* (no-cache + ETag)"| SharedData
    OR -->|"/uploads/* (immutable)"| SharedUploads
    Browser <-->|"HTTPS"| OR
```

---

## 2. Frontend Architecture

### 2.1 Technology Stack

| Concern | Choice | Rationale |
| :--- | :--- | :--- |
| **Build & Bundler** | **Vite 6** | Sub-second HMR, clean Rollup code-splitting, tiny middleware API for serving repo `data/` & `uploads/` in dev. |
| **UI Framework** | **React 19 + TypeScript 5.8** (`strict: true`) | Mature ecosystem, clean concurrent rendering, strong schema-to-UI type safety. |
| **Styling** | **Tailwind CSS v4** (`@tailwindcss/vite`) + **CSS Custom Property Tokens** | Zero-runtime compiled utility classes paired with layered CSS tokens (`tokens.css`, `glass.css`, `wallpapers.css`) for optical rim lighting, adaptive luminance scrims, and superellipse masks. |
| **Motion Engine** | **`motion` (`motion/react` v12)** with `LazyMotion` | Hardware-accelerated spring physics for tactile press magnification, `layoutId` floating glass active pills, and `AnimatePresence` directional spatial page transitions between categories. |
| **Tab Reordering** | **`@dnd-kit/core` + `@dnd-kit/sortable` + `@dnd-kit/modifiers`** | Reliable horizontal drag-to-reorder inside overflow-scrolling tab rails across mouse, trackpad, and touch (`PointerSensor` distance `6px` + `TouchSensor` delay `180ms`, `restrictToHorizontalAxis`) without hijacking clicks or page swipes (~11 KB gzip). |
| **State Management** | **`zustand` v5** (~1.1 KB gzip) | Clean separation between `useDataStore` (runtime server dataset) and `usePreferencesStore` (`localStorage`-persisted client overrides). |
| **Icons** | **`lucide-react`** + **`@iconify/react`** | Tree-shaken SVGs for UI chrome & category tabs (`lucide-react`); on-demand cached SVG rendering for the 19 migrated + future Agent-added Iconify site icons (`@iconify/react`), backed by deterministic monogram fallback. |
| **Testing** | **Vitest** + **Testing Library** | Fast unit tests for search ranking, preference merging, URL/network resolution, and icon fallback logic. |

**Performance & Bundle Budget**:
- Initial JS + CSS payload: **< 130 KB gzipped** (code-split non-critical drawers/settings lazily).
- 60fps interaction rule: animate **only** GPU-composited properties (`transform`, `opacity`). Avoid animating `backdrop-filter` blur radius directly; fade pre-blurred layers via `opacity` instead.
- Respect `prefers-reduced-motion: reduce` (plus optional in-drawer override) by collapsing springs to instant/cross-fade transitions.

### 2.2 Repository Directory Structure

```text
bootly/
├── .github/
│   └── workflows/
│       └── deploy.yml              # CI (frontend + Python 3.9/3.11 CLI tests) + Releases + optional SSH CD
├── bin/
│   └── bootly                      # Thin POSIX executable wrapper -> cli/bootly.py
├── cli/
│   ├── bootly.py                   # Self-contained zero-dependency Python 3.9+ CLI
│   └── tests/
│       └── test_bootly_cli.py      # unittest suite (runs on Python 3.9 & 3.11+)
├── data/
│   ├── bootly.schema.json          # Canonical JSON Schema (Draft 2020-12)
│   └── bootly.json                 # Canonical site dataset (migrated from Sun-Panel)
├── uploads/                        # Local site icons & custom wallpapers (served at /uploads/*)
│   ├── 2024/...                    # Migrated Sun-Panel assets (84 normalized files)
│   └── icons/...                   # Decoded base64 + `bootly icon fetch` assets
├── docs/
│   ├── PRD.md                      # Product Requirements (@pm)
│   ├── DESIGN_SPEC.md              # Visual & Motion System (@designer)
│   └── ARCHITECTURE.md             # Systems Architecture (@architect)
├── scripts/
│   ├── deploy.mjs                  # Local one-command atomic SSH deploy (code-only + optional CLI install)
│   └── openresty/
│       └── bootly.conf.example       # Reference OpenResty static + shared data/uploads config
├── src/
│   ├── main.tsx
│   ├── App.tsx
│   ├── types/
│   │   └── bootly.ts               # TypeScript types mirrored 1:1 with bootly.schema.json
│   ├── stores/
│   │   ├── useDataStore.ts         # /data/bootly.json loader + stale-while-revalidate cache
│   │   └── usePreferencesStore.ts  # localStorage `bootly:prefs:v1` client overrides & reset
│   ├── lib/
│   │   ├── search.ts               # Instant local fuzzy/token search + web search URL builder
│   │   ├── url.ts                  # WAN/LAN URL resolver & safe protocol guard
│   │   ├── monogram.ts             # Deterministic initials + harmonious gradient generator
│   │   └── wallpapers.ts           # Built-in curated procedural/mesh wallpaper preset registry
│   ├── hooks/
│   │   ├── useClock.ts             # Drift-corrected clock tick (1s or 1m)
│   │   ├── useKeyboardShortcuts.ts # ⌘K / `/`, `[` `]` category step, Esc, arrows
│   │   └── useSwipeNavigation.ts   # Pointer/touch horizontal swipe between category pages
│   ├── components/
│   │   ├── BackgroundCanvas.tsx    # Curated presets / custom URL + adaptive blur & luminance scrim
│   │   ├── HeaderBar.tsx           # Brand mark, subtle ambient clock, network toggle, mode switcher, settings trigger
│   │   ├── Omnibar.tsx             # Dual-mode instant site filter + switchable web search bar
│   │   ├── CommandPalette.tsx      # ⌘K modal quick launcher with keyboard navigation
│   │   ├── CategoryTabRail.tsx     # Scrollable pill rail with layoutId glass indicator & dnd-kit reorder
│   │   ├── SiteStage.tsx           # AnimatePresence directional page container
│   │   ├── AppTile.tsx             # App Icon Mode squircle vessel + tactile spring press + sheen
│   │   ├── DetailCard.tsx          # Detail Card Mode optical glass card + description + LAN badge
│   │   ├── SiteIcon.tsx            # 4-tier resilient icon rendering pipeline
│   │   ├── SiteContextMenu.tsx     # Right-click / long-press quick actions (copy URL, open LAN/WAN, inspect)
│   │   ├── FloatingDock.tsx        # Pinned quick-launch dock
│   │   └── SettingsDrawer.tsx      # Client-side appearance/wallpaper/layout overrides + Reset
│   └── styles/
│       ├── tokens.css              # Design tokens, typography, elevation, motion curves
│       ├── glass.css               # Optical acrylic/glass material, rim speculars, squircle clip
│       └── wallpapers.css          # Curated procedural atmospheric gradients & mesh layers
├── index.html                      # Includes `<div id="bootly-root">` healthcheck marker
├── package.json
├── tsconfig.json
├── vite.config.ts                  # Dev/preview `/data` & `/uploads` mount + code-only dist build
├── .env.deploy.example
└── README.md
```

### 2.3 Data Loading, Caching & Dev/Prod Parity

1. **Production Fetch Strategy (`useDataStore`)**:
   - On mount, hydrate immediately from `localStorage` key `bootly:data-cache:v1` (if valid schema v1) so returning visitors get **0 ms blank paint**.
   - Simultaneously issue `fetch('/data/bootly.json', { cache: 'no-cache' })`.
   - OpenResty serves `/data/bootly.json` with `Cache-Control: no-cache, must-revalidate` and strong `ETag`.
     - If unchanged, OpenResty responds `304 Not Modified` (bytes transferred: ~200 B).
     - If an Agent updated the file via `bootly`, OpenResty returns `200 OK` with fresh JSON; `useDataStore` swaps state smoothly and updates the local cache.
   - Revalidate automatically on `visibilitychange` (when tab becomes visible after > 60s) and expose a manual refresh trigger.
   - If network fails with no cached data, render a clean, atmospheric offline/error card with retry button.

2. **Dev/Prod Separation in `vite.config.ts`**:
   - Repo-root `data/` and `uploads/` are **NOT** placed in `public/`.
   - A lightweight Vite plugin (`bootlyDataMountPlugin`) serves `/data/*` from `./data/` and `/uploads/*` from `./uploads/` during `vite dev` and `vite preview`, and triggers a lightweight HMR/custom event when `data/bootly.json` changes on disk while running `pnpm bootly ...` locally!
   - During `pnpm build`, `dist/` contains **only** frontend assets (`index.html`, `assets/*`). It never contains `data/` or `uploads/`, making it structurally impossible for a frontend deploy to overwrite live server data.
   - Optional escape hatch: setting `BOOTLY_EMBED_DATA=true` copies `data/bootly.json` and `uploads/` into `dist/` for standalone static previews (e.g., GitHub Pages or offline zip).

### 2.4 Resilient 4-Tier Icon Rendering Pipeline (`SiteIcon.tsx`)

Audit of the real Sun-Panel snapshot revealed heterogeneous icon formats (85 local `/uploads` PNG/ICO/SVG files, 18 remote HTTP(S) favicons, 1 base64 PNG, 19 Iconify glyphs across 15 collections, and 2 text badges). `SiteIcon` renders all of them uniformly inside a consistent optical squircle vessel:

1. **Tier 1 — Image (`icon.type === 'image'`)**:
   - Renders `<img src={icon.value} loading="lazy" decoding="async" referrerPolicy="no-referrer" />` inside a squircle optical vessel styled according to `icon.plate` (default `'pearl'` with 18% optical padding & tiny-ICO `<=24px` upscale cap, or `'full'` / `'tinted'` / `'dark-glass'` per `DESIGN_SPEC.md` Optic Lens 02) and optional `icon.bg`.
   - `onError` immediately transitions the tile to Tier 4 (Monogram Fallback) with zero broken-image icon flash.
2. **Tier 2 — Iconify (`icon.type === 'iconify'`)**:
   - Renders via `@iconify/react` (`<Icon icon={icon.value} />`). Iconify caches fetched vector paths in `localStorage`.
   - If the icon name is invalid or Iconify CDN is unreachable (detected via `loadIcon` / fallback timer), transitions cleanly to Tier 4.
3. **Tier 3 — Explicit Text Badge (`icon.type === 'text'`)**:
   - Renders `icon.value` (e.g., `ESP`, `Z`, max 4 chars) with optical font-size scaling and either `icon.bg` or a deterministic harmonious gradient.
4. **Tier 4 — Automatic Deterministic Monogram Fallback**:
   - Extracts first meaningful CJK character or up to 2 Latin uppercase initials from `item.title` (or domain label).
   - Computes a deterministic muted atmospheric gradient from `hash(item.id)` so fallback tiles look intentional and visually harmonious alongside real app icons.

---

## 3. Canonical Data Model & JSON Schema

### 3.1 Schema Structure (`data/bootly.json`, `version: 1`)

```json
{
  "$schema": "./bootly.schema.json",
  "version": 1,
  "updatedAt": "2026-12-05T09:00:00Z",
  "meta": {
    "title": "Bootly · 光溯星河",
    "brand": "光溯星河",
    "subtitle": "Bootly",
    "description": "个人空间导航站",
    "footer": "© 2026 光溯星河",
    "favicon": "/uploads/2024/2/21/116abe4bbc963e4ae4787c913c0bd5f9.ico"
  },
  "appearance": {
    "defaultViewMode": "grid",
    "defaultDensity": "comfortable",
    "themeTone": "dark",
    "clock": {
      "show": true,
      "showSeconds": true,
      "format24h": true
    },
    "wallpaper": {
      "type": "preset",
      "value": "nocturne-aurora",
      "blur": 0,
      "scrim": 0.25
    },
    "showDock": true,
    "showNetworkToggle": true,
    "openInNewTab": true
  },
  "search": {
    "show": true,
    "defaultEngineId": "bing",
    "openInNewTab": true,
    "engines": [
      {
        "id": "bing",
        "title": "Bing",
        "urlTemplate": "https://www.bing.com/search?q=%s",
        "shortcut": "b",
        "icon": { "type": "iconify", "value": "simple-icons:microsoftbing" }
      },
      {
        "id": "google",
        "title": "Google",
        "urlTemplate": "https://www.google.com/search?q=%s",
        "shortcut": "g",
        "icon": { "type": "iconify", "value": "devicon:google" }
      },
      {
        "id": "github",
        "title": "GitHub",
        "urlTemplate": "https://github.com/search?q=%s",
        "shortcut": "gh",
        "icon": { "type": "iconify", "value": "simple-icons:github" }
      },
      {
        "id": "duckduckgo",
        "title": "DuckDuckGo",
        "urlTemplate": "https://duckduckgo.com/?q=%s",
        "shortcut": "ddg",
        "icon": { "type": "iconify", "value": "simple-icons:duckduckgo" }
      }
    ]
  },
  "dock": [
    "blog-tsio",
    "tsio-home",
    "memos",
    "siyuan",
    "uptime-kuma",
    "nezha"
  ],
  "groups": [
    {
      "id": "quick-links",
      "title": "快速链接",
      "icon": "zap",
      "description": "",
      "order": 0
    }
  ],
  "items": [
    {
      "id": "siyuan",
      "groupId": "quick-links",
      "title": "思源笔记",
      "url": "https://siyuan.tsio.top",
      "lanUrl": "http://192.168.1.100:6806",
      "lanOnly": false,
      "description": "自部署思源笔记",
      "icon": {
        "type": "image",
        "value": "https://cdn-1.webcatalog.io/catalog/siyuan/siyuan-icon-filled-256.png?v=1675597648693",
        "bg": null,
        "plate": "pearl"
      },
      "openInNewTab": true,
      "tags": ["notes", "self-hosted"],
      "order": 6
    }
  ]
}
```

### 3.2 Field Contracts & Validation Invariants

All mutations (via `bootly` CLI or manual PR edits) MUST satisfy `data/bootly.schema.json` plus semantic integrity checks enforced by `bootly validate`:

| Entity | Rules & Invariants |
| :--- | :--- |
| **Identifiers (`id`)** | Kebab-case slug matching `^[a-z0-9][a-z0-9_-]{0,63}$`. Unique within `groups`, `items`, and `search.engines`. Reserved group ID `"all"` is forbidden (used by UI for the virtual All-Sites view). |
| **URLs (`url`, `lanUrl`)** | Must parse with scheme `http` or `https` and non-empty host. `javascript:`, `data:`, `file:` schemes are strictly rejected to prevent XSS. `lanUrl` is `string \| null`. |
| **`icon`** | `{ type: "image" \| "iconify" \| "text", value: string (non-empty), bg?: string \| null, plate?: "pearl" \| "full" \| "tinted" \| "dark-glass" }`. When `type === "image"` and `value` starts with `/uploads/`, path must not contain `..`, `//`, or backslashes. `bg` when non-null must be valid CSS hex (`#rgb`, `#rrggbb`, `#rrggbbaa`) or `rgba(...)`. `plate` defaults to `"pearl"` for images and `"tinted"` for Iconify/text icons. |
| **`groups`** | Ordered by `order` ascending (0-indexed integers). `icon` is a Lucide icon name (e.g. `zap`, `cloud`, `compass`) or Iconify identifier (`prefix:name`). |
| **`items`** | Every `item.groupId` MUST reference an existing `groups[].id`. Within each group, items are ordered by `(order, id)`. Optional `lanOnly?: boolean` (default `false`; `true` for LAN-only targets such as `ESPHome(内网)` so UI displays a clear `LAN` cue in WAN mode without URL regex heuristics). `tags` is an array of lowercase strings (0–10 tags). `openInNewTab` defaults to `true`. |
| **`dock`** | Ordered list of `item.id` references (0–12 items, no duplicates). Every ID MUST exist in `items[]`. Removing a site via CLI automatically unpins it from `dock`. Controlled globally by `appearance.showDock` (default `true`). |
| **`appearance.wallpaper`** | `type: "preset" \| "url" \| "upload"`. When `type === "preset"`, `value` MUST be one of the 6 canonical Optic Lens 02 presets: `nocturne-aurora` (default, dark), `alpine-dusk` (dark), `fjord-mist` (dark), `obsidian-quiet` (dark), `porcelain-daylight` (light), `solstice-sand` (light). `blur`: `0..40` (px). `scrim`: `0..0.85` (alpha). |
| **`search`** | `defaultEngineId` MUST exist in `search.engines[].id`. Every `urlTemplate` MUST be `http(s)://` and contain `%s`. |

### 3.3 Canonical Site Defaults vs. Client Preferences (`localStorage`)

To avoid any login/auth layer while giving every device (desktop workstation, iPad, phone) a tailored feel, preferences follow a strict two-layer override model:

```text
Effective Setting = Client Override (localStorage `bootly:prefs:v1`) ?? Site Default (`bootly.json`)
```

Client-overridable fields (all nullable/optional in `bootly:prefs:v1`):
- `viewMode`: `'grid' | 'card' | null`
- `density`: `'compact' | 'comfortable' | 'spacious' | null`
- `networkMode`: `'wan' | 'lan'` (default `'wan'`)
- `activeGroupId`: `string | 'all'` (remembered per browser)
- `tabOrderOverride`: `string[] | null` (persists drag-to-reorder tab order locally; gracefully appends new server groups and drops removed ones on merge!)
- `dockIdsOverride`: `string[] | null` (allows local Pin/Unpin overrides from the item Context Menu; gracefully filters out deleted site IDs on merge)
- `showDockOverride`: `boolean | null`
- `wallpaperOverride`: `WallpaperConfig | null`
- `themeToneOverride`: `'dark' | 'light' | 'auto' | null`
- `clockShowOverride` / `clockSecondsOverride`: `boolean | null`
- `openInNewTabOverride`: `boolean | null`
- `defaultSearchEngineIdOverride`: `string | null`
- `reducedMotionOverride`: `boolean | null`

A single **"Reset to Site Defaults"** action in `SettingsDrawer` clears `bootly:prefs:v1` cleanly.

---

## 4. Production Server Layout & OpenResty Decoupling

### 4.1 Directory Layout on `deploy@your-server`

```text
/var/www/bootly/
├── index/                          # Atomic active frontend release (dist/ ONLY)
│   ├── index.html
│   └── assets/
├── releases/                       # Retained immutable frontend releases (last 5)
│   ├── 20261205120000-a1b2c3d/
│   └── ...
├── shared/                         # PERSISTENT LIVE DATA PLANE (never wiped by deploys!)
│   ├── data/
│   │   ├── bootly.json             # Canonical live dataset (chmod 0644)
│   │   ├── .bootly.lock            # Advisory lock file for concurrent CLI runs
│   │   └── backups/                # Rolling 30 timestamped JSON backups
│   └── uploads/                    # Persistent local icons & custom wallpapers (chmod 0755/0644)
│       ├── 2024/...
│       └── icons/...
├── ssl/                            # Existing 1Panel TLS certificates (UNTOUCHED)
├── log/                            # Existing OpenResty access/error logs (UNTOUCHED)
└── proxy/                          # Backed up Sun-Panel proxy config (retained for rollback)
    └── root.conf.sunpanel.bak
```

### 4.2 OpenResty Configuration Design

Existing file: `/etc/nginx/conf.d/bootly.conf`.
We preserve **all existing 1Panel TLS/SSL, HSTS, HTTP→HTTPS redirect, logging, and WAF directives**, replacing only the reverse-proxy include (`include /var/www/bootly/proxy/*.conf;`) with static serving + shared data/uploads aliases:

```nginx
    # Static Frontend Shell (atomic release directory)
    root /var/www/bootly/index;
    index index.html;

    # Compression
    gzip on;
    gzip_vary on;
    gzip_min_length 256;
    gzip_types text/plain text/css application/json application/javascript image/svg+xml;

    # Security Headers
    add_header X-Content-Type-Options "nosniff" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;

    # 1. Live Mutable Data Plane (instant CLI updates via ETag revalidation)
    location ^~ /data/ {
        alias /var/www/bootly/shared/data/;
        # Block backups and lockfiles from HTTP exposure
        location ~ ^/data/(backups/|\.) {
            deny all;
            return 404;
        }
        etag on;
        add_header Cache-Control "no-cache, must-revalidate" always;
        add_header X-Content-Type-Options "nosniff" always;
        try_files $uri =404;
    }

    # 2. Persistent Local Uploads (content-addressed / hashed icons & wallpapers)
    location ^~ /uploads/ {
        alias /var/www/bootly/shared/uploads/;
        add_header Cache-Control "public, max-age=31536000, immutable" always;
        add_header X-Content-Type-Options "nosniff" always;
        try_files $uri =404;
    }

    # 3. Immutable Vite Hashed Assets
    location ^~ /assets/ {
        add_header Cache-Control "public, max-age=31536000, immutable" always;
        try_files $uri =404;
    }

    # 4. SPA Entrypoint (always revalidate so new releases activate immediately)
    location = /index.html {
        add_header Cache-Control "no-cache, must-revalidate" always;
    }

    # 5. SPA Fallback
    location / {
        try_files $uri $uri/ /index.html;
    }
```

**Security highlight**: Explicitly denying `^/data/(backups/|\.)` ensures backup snapshots and `.bootly.lock` are never publicly served over HTTPS!

---

## 5. First-Class Agent CLI (`bootly`) Architecture

### 5.1 Design Rationale: Pure Python 3.9+ Stdlib Single-File Core
- **Zero external dependencies**: Uses only Python stdlib (`argparse`, `json`, `pathlib`, `urllib.request`, `urllib.parse`, `ipaddress`, `socket`, `hashlib`, `shutil`, `tempfile`, `os`, `sys`, `subprocess`, `re`, `base64`, `datetime`, `html.parser`, plus `fcntl` on POSIX / `msvcrt` on Windows).
- **Universal execution**:
  - **On `deploy@your-server`**: Installed at `/usr/local/bin/bootly` (`chmod 755`, `#!/usr/bin/env python3`), running directly on system `Python 3.9.2`.
  - **On Windows / macOS / Linux dev**: Run via `pnpm bootly <args>` or `python cli/bootly.py <args>`.
  - **Remote Agent Invocation**: An Agent with SSH access can execute `ssh -p 22 deploy@your-server "bootly site add ... --json"` directly, OR edit locally and run `bootly sync push`.

### 5.2 Smart Zero-Config Path Resolution
When `--data` is omitted, `bootly` resolves paths automatically:
1. `--data <path>` CLI flag
2. `BOOTLY_DATA` environment variable
3. `./data/bootly.json` (or walking up to repo root if inside git repo)
4. `/var/www/bootly/shared/data/bootly.json` (server default—so `bootly status` works from any cwd on `your-server`)

Uploads directory resolves symmetrically: `--uploads` → `BOOTLY_UPLOADS` → `<data_dir>/../uploads`.

### 5.3 Concurrency, Atomicity & Write Safety
Every mutating command executes inside a strict transactional pipeline:
1. **Acquire advisory file lock** on `<data_dir>/.bootly.lock`.
2. **Load & mutate** in memory; update top-level `updatedAt` to current UTC ISO-8601 timestamp.
3. **Validate** full document against schema & referential integrity rules (abort with exit code `2` on any violation; nothing written).
4. If `--dry-run` is set, output the planned change and exit `0` without writing.
5. **Auto-backup** existing `bootly.json` to `<data_dir>/backups/bootly-<YYYYMMDD-HHMMSS>-<ms>.json` and prune backups older than the newest 30.
6. **Atomic write**: Write canonical UTF-8 JSON (`indent=2`, `ensure_ascii=False`, trailing `\n`) to a temp file in `<data_dir>`, `flush()` + `os.fsync()`, `chmod 0644` (ensuring OpenResty read permission), then `os.replace(tmp, target)`.
7. **Release lock**.

### 5.4 Global Flags, JSON Envelope & Exit Codes

- Global flags (accepted before or after subcommand):
  - `--json`: Structured machine-readable JSON output (zero ANSI codes or decorative tables).
  - `--dry-run`: Validate and preview mutations without modifying disk.
  - `--data <path>` / `--uploads <path>`: Explicit path overrides.
- JSON output contract:
  - Success: `{"ok": true, "command": "site.add", "data": { ... }, "warnings": []}`
  - Error: `{"ok": false, "error": {"code": "VALIDATION_ERROR", "message": "...", "details": [...]}}`
- Deterministic exit codes:
  - `0`: Success
  - `1`: Runtime / I/O / network / SSH error
  - `2`: Invalid CLI usage or schema validation failure
  - `3`: Resource not found (site, group, engine, backup)
  - `4`: Conflict (duplicate ID, non-empty group delete without `--move-to`/`--cascade`)

### 5.5 Complete Subcommand Surface

| Group | Subcommand & Arguments | Behavior |
| :--- | :--- | :--- |
| **System** | `bootly status` (alias `stats`) | Print resolved paths, group/site/dock counts, `updatedAt`, and validation health. |
| | `bootly validate [--check-files] [--strict]` | Validate JSON schema, referential integrity, URL safety, and (with `--check-files`) verify every `/uploads/...` reference exists on disk. |
| | `bootly export [--out <file>]` | Export normalized `bootly.json` to stdout or file. |
| **Sites** | `bootly site list [--group <gid>] [--query <q>] [--lan-only]` | List sites filtered by group, substring query, or LAN availability. |
| | `bootly site get <id>` | Show complete site object + resolved group info + dock status. |
| | `bootly site add --group <gid> --title <t> --url <u> [--id <id>] [--lan-url <lu>] [--lan-only] [--desc <d>] [--icon-type image\|iconify\|text] [--icon <val>] [--icon-bg <hex>] [--icon-plate pearl\|full\|tinted\|dark-glass] [--fetch-icon] [--tags a,b] [--same-tab] [--pin]` | Add a site (auto-generating a unique slug ID if `--id` omitted; optionally fetching & localizing favicon via `--fetch-icon` and pinning via `--pin`). |
| | `bootly site update <id> [--title ...] [--url ...] [--lan-url ...] [--clear-lan-url] [--lan-only true\|false] [--desc ...] [--group <gid>] [--icon-type ...] [--icon ...] [--icon-bg ...] [--clear-icon-bg] [--icon-plate ...] [--tags ...] [--open-new-tab true\|false]` | Partial update of an existing site. |
| | `bootly site rm <id>` | Remove site (and automatically unpin from `dock` if present). |
| | `bootly site move <id> --group <gid> [--index <n>]` | Move site to another group and/or exact 0-based position, renormalizing `order` integers cleanly. |
| **Groups** | `bootly group list` | List all groups with item counts and order. |
| | `bootly group add --title <t> [--id <id>] [--icon <name>] [--desc <d>] [--index <n>]` | Create a new category group. |
| | `bootly group update <id> [--title ...] [--icon ...] [--desc ...]` | Rename or update group metadata. |
| | `bootly group rm <id> [--move-to <target-gid> \| --cascade]` | Safe delete: fails with exit `4` if non-empty unless `--move-to` (reassign items) or `--cascade` (delete items + unpin) is passed. |
| | `bootly group reorder <id1> <id2> ...` | Set canonical group order (must include all existing group IDs). |
| **Dock** | `bootly dock list` | List pinned dock items with resolved titles and URLs. |
| | `bootly dock pin <site-id> [--index <n>]` | Pin a site to the dock (idempotent if already pinned, or moves to `--index`). |
| | `bootly dock unpin <site-id>` | Remove a site from the dock. |
| | `bootly dock set <site-id1> <site-id2> ...` | Replace dock list atomically. |
| **Appearance** | `bootly wallpaper get` / `list` (alias `presets`) | Show current wallpaper config or list the 6 built-in curated Optic Lens 02 presets (`nocturne-aurora`, `alpine-dusk`, `fjord-mist`, `obsidian-quiet`, `porcelain-daylight`, `solstice-sand`). |
| | `bootly wallpaper set --type preset\|url\|upload --value <v> [--blur <0-40>] [--scrim <0-0.85>]` | Update default wallpaper (for `upload`, can copy a local image file into `<uploads>/wallpapers/<sha16>.<ext>`). |
| | `bootly appearance get` / `set [--view-mode grid\|card] [--density compact\|comfortable\|spacious] [--theme dark\|light\|auto] [--clock-show true\|false] [--clock-seconds true\|false] [--dock-show true\|false] [--network-toggle true\|false] [--open-new-tab true\|false]` | Get/update default frontend appearance settings. |
| | `bootly meta get` / `set [--title ...] [--brand ...] [--subtitle ...] [--description ...] [--footer ...] [--favicon ...]` | Get/update site identity and footer metadata. |
| **Search** | `bootly search list` | List search engines and highlight default. |
| | `bootly search add --id <id> --title <t> --url-template <tpl> [--shortcut <s>] [--icon-type ...] [--icon ...]` | Add a search engine (`%s` required in template). |
| | `bootly search rm <id>` | Remove a non-default search engine (or specify `--new-default`). |
| | `bootly search default <id>` | Switch default search engine. |
| **Icons** | `bootly icon fetch <url-or-site-id> [--apply <site-id>] [--allow-private]` | Discover best favicon (`apple-touch-icon` → SVG/PNG `<link rel="icon">` → `/favicon.ico`), download safely (SSRF guard, max 2 MB, 10s timeout, `image/*` check), save to `<uploads>/icons/<sha256[:16]>.<ext>`, and optionally apply to `--apply <site-id>`. |
| **Backups** | `bootly backup list` / `restore <filename>` | List or restore any rolling backup atomically (creating a pre-restore backup first). |
| **Migration** | `bootly migrate-sunpanel --input <exported_data.json> --uploads-src <dir> [--keep-empty-groups] [--no-decode-data-uris] [--dock-top <n>]` | Deterministically convert Sun-Panel export + uploads into canonical `bootly.json` + clean `uploads/`. |
| **Sync** | `bootly sync pull [--host ...] [--port ...] [--user ...] [--remote-dir ...]` | Pull production `shared/data/bootly.json` + `shared/uploads/` into local repo (reads defaults from `.env.deploy.local`), validating locally. |
| | `bootly sync push [--host ...] [--port ...] [--user ...] [--remote-dir ...] [--dry-run]` | Validate local data + files, back up remote `bootly.json`, upload additive `uploads/`, and atomically replace remote `shared/data/bootly.json`. |

---

## 6. Sun-Panel Migration & Zero-Downtime Cutover Plan

### 6.1 Ground-Truth Audit of Production Snapshot

Audited `sunpanel-backup/exported_data.json` + `uploads/`:
- **Groups**: 12 active groups — **11 populated** + **1 empty (`id=8, title="APP", sort=0, items=0`)**.
- **Items**: **125 active sites** (0 soft-deleted; 117 `https://`, 8 `http://`; **0 empty descriptions**, max title 20 chars, max desc 58 chars; **0 duplicate URLs**; 3 duplicate titles—`Uptime Kuma`, `Umami`, `哪吒监控`—representing self-hosted vs. upstream project sites).
- **Icons**:
  - 85 items reference 84 unique local `/uploads/...` files (**83 contain legacy `//` double-slashes**; **0 missing on disk**; 2.0 MB total across 92 disk files; 8 unreferenced disk files left behind by prior icon edits).
  - 18 remote HTTP(S) favicon URLs.
  - 1 inline base64 PNG data URI (`id=114`, `favicon.io`, ~6 KB).
  - 19 Iconify icons (`itemType=3`, across 15 Iconify collections; 3 carry stale legacy `src` fields that must be ignored).
  - 2 text icons (`itemType=1`: `ESPHome(内网)` → `"ESP"`, `Z-library` → `"Z"`).
- **LAN URLs**: 2 sites (`思源笔记` has `lan_url: http://192.168.1.100:6806`; `ESPHome(内网)` is LAN-only `http://192.168.1.100:6052`).
- **Config**: Brand `光溯星河`, footer `© 2024 光溯星河`, search default `Bing`, `clockShowSecond: true`, `netModeChangeButtonShow: true`.

### 6.2 Deterministic Migration Rules (`bootly migrate-sunpanel`)

1. **Groups**:
   - Filter out `deleted_at != null`. Drop empty groups (such as `APP`) by default unless `--keep-empty-groups` is specified.
   - Sort by `(sort, id)` and assign sequential `order: 0..10`.
   - Assign clean semantic kebab-case IDs & Lucide icons via deterministic mapping:
     - `快速链接` → `quick-links` (`zap`)
     - `网络/云服务` → `cloud-network` (`cloud`)
     - `大型导航站` → `directories` (`compass`)
     - `社区论坛` → `communities` (`message-square`)
     - `在线工具` → `online-tools` (`wrench`)
     - `工具项目` → `projects` (`box`)
     - `课程与练习` → `learning` (`graduation-cap`)
     - `美术设计` → `design` (`palette`)
     - `资源聚合` → `resources` (`layers`)
     - `个人兴趣` → `interests` (`sparkles`)
     - `信息中心` → `info-hub` (`radio`)
     - Fallback for unknown groups: `group-<legacyId>` (`folder`).
2. **Items**:
   - Group items by `item_icon_group_id`, sort within each group by `(sort, id)`, assign sequential `order: 0..N-1`.
   - Generate deterministic readable kebab-case IDs from URL hostname + disambiguation suffix when titles/hosts collide (e.g., `uptime-tsio-top` vs `uptime-kuma-github`, guaranteeing zero collisions for the 3 duplicate titles).
   - Strictly branch icon normalization on `icon_parsed.itemType` (normalizing legacy Sun-Panel default `backgroundColor: "#2a2a2a6b"` to `null` so icons inherit Optic Lens 02 vessels cleanly):
     - `1` → `{ type: "text", value: text || title[:2], bg: null, plate: "tinted" }`
     - `2` → normalize `//` → `/` for `/uploads/...` paths; decode `data:image/<ext>;base64,...` (`favicon.io`) into `/uploads/icons/<sha256[:16]>.<ext>`; keep `https://` URLs as-is; set `plate: "pearl"`.
     - `3` → `{ type: "iconify", value: text, bg: null, plate: "tinted" }` (explicitly discarding stale Sun-Panel `src`).
   - Copy **only referenced active upload files** (84 normalized files + 1 decoded base64 = **85 clean files**) into `uploads/`, leaving 8 orphaned legacy files out of the new repo.
   - Map `lan_url` empty string `""` → `null`; set `lanOnly: true` when `url === lan_url` (e.g., `ESPHome(内网)`); preserve `open_method == 2` → `openInNewTab: true`.
3. **Dock & Defaults**:
   - Seed `dock` with the top 6 items from `quick-links` (`--dock-top 6`, configurable) and `appearance.showDock: true`.
   - Seed `search.engines` with Bing (default, preserving Sun-Panel config), Google, GitHub, DuckDuckGo.
   - Seed `appearance` with `wallpaper: { type: "preset", value: "nocturne-aurora", blur: 0, scrim: 0.25 }` (avoiding flaky third-party random wallpaper APIs while keeping URL wallpaper support intact), `clock.showSeconds: true`, `showNetworkToggle: true`.
   - Run `bootly validate --check-files` automatically at the end of migration; fail non-zero if any check fails.

### 6.3 Zero-Downtime Production Cutover Runbook (`nav.tsio.top`)

Every step is designed for **zero downtime** and **<10 second rollback**:

1. **Step 1 — Pre-flight Backup on `deploy@your-server`**:
   ```bash
   sudo cp -a /etc/nginx/conf.d/bootly.conf \
              /etc/nginx/conf.d/bootly.conf.sunpanel.bak
   sudo cp -a /var/www/bootly/proxy/root.conf \
              /var/www/bootly/proxy/root.conf.sunpanel.bak
   ```
   *(Keep `sun-panel-nav` Docker container running untouched on `127.0.0.1:13002` throughout Steps 2–6!)*

2. **Step 2 — Provision Shared Data Plane & CLI**:
   ```bash
   sudo mkdir -p /var/www/bootly/shared/data/backups \
                 /var/www/bootly/shared/uploads \
                 /var/www/bootly/releases
   sudo chown -R deploy:deploy /var/www/bootly/shared
   sudo chmod -R a+rX /var/www/bootly/shared
   ```
   - Install `cli/bootly.py` to `/usr/local/bin/bootly` (`chmod 755`).
   - Run `bootly sync push` from local repo to populate `/var/www/bootly/shared/{data/bootly.json,uploads/*}`.
   - Verify directly on server: `ssh -p 22 deploy@your-server "bootly validate --check-files --json"`.

3. **Step 3 — Deploy Frontend Bundle Atomically**:
   - Run `pnpm run deploy` locally (builds pure frontend `dist/`, deploys into `/var/www/bootly/releases/<stamp>-<sha>`, atomically swaps `/var/www/bootly/index`).

4. **Step 4 — Switch OpenResty Config & Reload**:
   - Update `/etc/nginx/conf.d/bootly.conf` (removing `include /var/www/bootly/proxy/*.conf;` and adding the Section 4.2 static + `/data/` + `/uploads/` blocks while keeping all existing SSL/HSTS/WAF/log directives intact).
   - Validate & reload inside 1Panel OpenResty container:
     ```bash
     sudo docker exec 1Panel-openresty nginx -t
     sudo docker exec 1Panel-openresty nginx -s reload
     ```

5. **Step 5 — Live Production Verification**:
   - `curl -fsSI https://nav.tsio.top/` → HTTP 200, `Cache-Control: no-cache`, contains `#bootly-root`.
   - `curl -fsSI https://nav.tsio.top/data/bootly.json` → HTTP 200, `Cache-Control: no-cache`, `ETag` present, valid JSON with 11 groups & 125 items.
   - `curl -fsSI https://nav.tsio.top/data/backups/` → HTTP 404 (denied!).
   - Spot-check `/uploads/...` icon returns HTTP 200 + `immutable`.
   - Open `https://nav.tsio.top` in desktop & mobile browsers: verify App Grid & Detail Card modes, icon rendering, search, LAN/WAN toggle, tab drag-reorder, page transitions, and zero console errors.
   - Smoke-test live Agent CLI update on server (`bootly meta set ...` + refresh browser + revert).

6. **Step 6 — Retire `sun-panel-nav` Safely**:
   - Only after Step 5 passes 100%, stop the container without removing its data volume:
     ```bash
     sudo docker stop sun-panel-nav
     ```
   - Retain stopped container + backup config for 30 days before final pruning.

7. **Instant Rollback (<10 seconds)**:
   - **Full rollback to Sun-Panel**:
     ```bash
     sudo docker start sun-panel-nav
     sudo cp -a /etc/nginx/conf.d/bootly.conf.sunpanel.bak \
                /etc/nginx/conf.d/bootly.conf
     sudo docker exec 1Panel-openresty nginx -t && sudo docker exec 1Panel-openresty nginx -s reload
     ```
   - **Frontend-only rollback (preserving live `shared/` data)**:
     ```bash
     DEPLOY_DIR=/var/www/bootly
     ls -lt "$DEPLOY_DIR/releases"
     sudo rm -rf "$DEPLOY_DIR/index.next" && \
     sudo cp -a "$DEPLOY_DIR/releases/<RELEASE_ID>" "$DEPLOY_DIR/index.next" && \
     sudo mv "$DEPLOY_DIR/index" "$DEPLOY_DIR/index.prev" && \
     sudo mv "$DEPLOY_DIR/index.next" "$DEPLOY_DIR/index" && \
     sudo rm -rf "$DEPLOY_DIR/index.prev"
     ```

---

## 7. CI/CD & Repository Hygiene

### 7.1 GitHub Actions (`.github/workflows/deploy.yml`)
Modeled directly on `timestarry-home`'s proven workflow, extended with CLI and data validation gates:

1. **`frontend` job** (`ubuntu-latest`, Node 22, pnpm 9):
   - `pnpm install --frozen-lockfile`
   - `pnpm typecheck` (`tsc --noEmit`)
   - `pnpm test` (`vitest run`)
   - `pnpm build`
   - Verify `dist/index.html` (`#bootly-root`), `dist/assets/`, and verify **`dist/data` and `dist/uploads` do NOT exist** (enforcing strict code/data separation!).
   - Package `release.tar.gz` and upload artifact (14-day retention); on `v*` tag push, publish GitHub Release with `release.tar.gz` + `cli/bootly.py`.
2. **`cli-and-data` job** (`ubuntu-latest`, matrix Python `["3.9", "3.11"]`):
   - **Python 3.9 matrix leg guarantees zero compatibility regressions with `your-server`'s Python 3.9.2!**
   - Run `python -m unittest discover -s cli/tests -v`.
   - Run `python cli/bootly.py validate --check-files --strict --json` against repo `data/bootly.json` and `uploads/`.
3. **`deploy` job** (optional cloud CD, gated by `vars.ENABLE_SSH_DEPLOY == 'true'` or `workflow_dispatch` with `inputs.deploy == true`):
   - Needs `frontend` and `cli-and-data`.
   - Optional Tailscale OAuth step for private-mesh SSH.
   - Uploads `release.tar.gz` and performs atomic swap into `${DEPLOY_DIR}/releases/${RELEASE_ID}` → `${DEPLOY_DIR}/index` (retaining 5 releases, never touching `${DEPLOY_DIR}/shared/`).
   - Also atomically updates `/usr/local/bin/bootly` from `cli/bootly.py` if present.

### 7.2 Local One-Command Atomic Deploy (`scripts/deploy.mjs`)
Mirrors `timestarry-home/scripts/deploy.mjs` with Bootly-specific enhancements:
- Reads `.env.deploy.local` (gitignored; template in `.env.deploy.example`):
  ```dotenv
  DEPLOY_SSH_HOST=your-server
  DEPLOY_SSH_PORT=22
  DEPLOY_SSH_USER=deploy
  DEPLOY_DIR=/var/www/bootly
  DEPLOY_HEALTHCHECK_URL=https://nav.tsio.top/
  DEPLOY_INSTALL_CLI=true
  ```
- Builds `dist/`, creates `bootly-<timestamp>-<sha>.tar.gz`, SCPs to `/tmp/`, executes atomic swap into `${DEPLOY_DIR}/index`, retains last 5 releases, **never touches `${DEPLOY_DIR}/shared/`**.
- When `DEPLOY_INSTALL_CLI=true`, also atomically updates `/usr/local/bin/bootly` (`install -m 755`).
- Runs live healthchecks against BOTH `DEPLOY_HEALTHCHECK_URL` (`#bootly-root`) AND `${DEPLOY_HEALTHCHECK_URL}data/bootly.json` (valid JSON + `version === 1`).

### 7.3 Repository Hygiene (`.gitignore` & Secrets)
- Gitignore: `node_modules/`, `dist/`, `.env.deploy.local`, `data/backups/`, `data/.bootly.lock`, `__pycache__/`, `*.pyc`, `.DS_Store`.
- Never commit server credentials, SSH keys, or backup snapshots.
- Keep `data/bootly.json` formatted deterministically (`indent=2`, sorted or canonical order) so Git diffs remain clean and reviewable.
