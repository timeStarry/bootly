# Bootly — Product Requirements Document (PRD)

- **Product**: Bootly (`https://nav.tsio.top`)
- **Owner / Brand**: 光溯星河 (TimeStarry)
- **Status**: Draft v1.0 (Aligned for Design & Architecture)
- **Repository**: `d:\Project\bootly`

---

## 1. Product Positioning & First Principles

### 1.1 Why Bootly Exists
Personal navigation stations typically collapse into one of two failure modes:
1. **Bookmark Dumps**: dense, flat lists or cramped tables with zero spatial identity, forcing users to visually scan 100+ items on every visit.
2. **Bloated Admin Portals**: heavy dashboards packed with widgets, login walls, CPU gauges, and gimmicky animations (falling snow, neon glows) that get in the way of launching a destination.

**Bootly** is a **Spatial Personal Launchpad** built from first principles: websites are presented as calm, tactile applications resting on a modular atmospheric canvas — delivering the physical clarity and spatial muscle memory of a tablet OS while adapting idiomatically to Desktop, Tablet, and Mobile.

### 1.2 Core Design & Product Principles
1. **Spatial Muscle Memory + Instant Collapse**: Categorized pages + a persistent Pinned Dock let frequent destinations live in fixed physical coordinates. When a site isn't in immediate memory, the unified Omnibar / Command Palette (`⌘K` or `/`) collapses any of 125+ sites to `< 2 seconds`.
2. **Dual Density Without Compromise**: Users switch fluidly between **App Icon Mode** (fast visual recognition, tablet-grid calm) and **Detail Card Mode** (high information scent with full descriptions for exploratory categories).
3. **Idiomatic Across Surfaces**: Desktop (`>=1024px`), Tablet (`640–1023px`), and Mobile (`<640px`) share one visual language, never forcing literal tablet mimicry onto a 27" monitor or a 390px phone.
4. **Restrained Tactile Craft**: Every motion has a physical purpose — spring press feedback, directional page transitions, magnetic tab reordering, morphing active pills. Zero decorative gimmicks, zero visual clutter.
5. **Public Static Speed, Agent-Native Management**: Zero frontend login/auth wall. Visitors and owner get instant static delivery with local browser preferences in `localStorage`, while all data administration is driven by an **Agent-first CLI (`bootly`)** that works seamlessly in the repo and live on the server.

---

## 2. Real-World Data Audit (Sun-Panel Production Baseline)

Audited from the live Sun-Panel snapshot (`exported_data.json` + `uploads/`):

| Metric | Production Value | Product Implication |
| :--- | :--- | :--- |
| **Active Sites** | **125** | Too large for a single unstructured page; demands strong spatial grouping + instant search. |
| **Categories (Groups)** | **11 populated** (+ 1 empty legacy `APP`) | Drop empty `APP` during migration; Category Rail must gracefully navigate 11+ tabs without wrapping into visual noise. |
| **Descriptions** | **125 / 125 (100%) populated** (avg 11.7 chars, max 58 chars) | **Detail Card Mode** carries genuine everyday value; 1–2 line clamping fits >95% of descriptions cleanly. |
| **Title Lengths** | 2–20 chars (avg 7.3 chars), mixed CJK & Latin | App Icon labels need crisp 2-line clamp + full title tooltip on hover; Detail Cards use 1-line title truncation. |
| **Icon Sources** | 85 local uploads (84 unique files, 0 missing), 18 remote HTTP(S) URLs, 1 inline base64 PNG (`favicon.io`, decoded to local upload on migration), 19 Iconify names, 2 text monograms (`ESP`, `Z`) | Unified squircle icon vessel must normalize mixed transparency/resolutions and provide crisp monogram fallbacks + CLI favicon localization. |
| **Dual Network URLs** | 2 sites with `lan_url`: `思源笔记` (WAN + Tailscale `192.168.1.100:6806`), `ESPHome(内网)` (LAN-only `192.168.1.100:6052`) | First-class WAN/LAN toggle with subtle LAN badges and per-item alternate-URL quick action. |
| **Open Target** | 125 / 125 (`100%`) open in new tab | Default `openInNewTab: true` globally, overridable per user in Appearance Drawer or per item. |
| **Owner Preferences** | Default search: **Bing** (new window); Clock with seconds enabled; WAN/LAN button visible; Brand: **光溯星河** | Preserve Bing default & clock-with-seconds preference out of the box; modernize brand to `Bootly · 光溯星河`. |

### Category Distribution & Spatial Insights

| Order | Category | Sites | Character & Navigation Pattern |
| :---: | :--- | :---: | :--- |
| 1 | **快速链接** | 10 | Owner's self-hosted ecosystem (`*.tsio.top`: Blog, Home, Memos, Uptime Kuma, Umami, Nezha, Siyuan, Markr, DulLane, ESPHome). Primary daily drivers — top items seed the **Pinned Dock**. |
| 2 | **网络/云服务** | 11 | Cloud consoles, DNS, analytics, Tailscale. |
| 3 | **大型导航站** | 7 | Meta-directories & discovery portals. |
| 4 | **社区论坛** | 13 | Developer communities & IndieWeb blogrings (`十年之约`, `开往`, `博友圈`). |
| 5 | **在线工具** | **27** | Largest category (IP/DNS, compilers, AST, diff, LaTeX, Iconify). Stress-tests vertical grid rhythm, card scanning, and instant filter. |
| 6 | **工具项目** | 15 | Open-source self-hosted & dev projects (1Panel, Halo, FRP, Syncthing, LifeOS, etc.). |
| 7 | **课程与练习** | 10 | CS study & competitive programming (LeetCode, Nowcoder, Luogu, CS自学指南). |
| 8 | **美术设计** | 5 | Color, quick design, fonts. |
| 9 | **资源聚合** | 12 | Books, papers, drive search engines. |
| 10 | **个人兴趣** | 10 | Rail transit maps/EMU, astronomy (`SKY-MAP`), Factorio/Minecraft/Tuxun. |
| 11 | **信息中心** | 5 | Intelligence, Polymarket, Overpass Turbo, DeepWiki. |

---

## 3. Information Architecture

Bootly organizes the workspace into **five layered spatial zones** on top of an adaptive atmospheric wallpaper canvas:

```text
┌─────────────────────────────────────────────────────────────────────────┐
│  1. AMBIENT HEADER & UTILITY BAR                                        │
│     [Brand / Clock & Date]          [WAN/LAN] [App|Card] [⌘K] [Settings]│
├─────────────────────────────────────────────────────────────────────────┤
│  2. UNIFIED OMNIBAR                                                     │
│     [Engine Pill ▾]  Search web or filter 125 sites...          [⌘K /]  │
├─────────────────────────────────────────────────────────────────────────┤
│  3. INTERACTIVE CATEGORY RAIL (Morphing Glass Pill + Drag Reorder)      │
│     ( 全部 ) [ 快速链接 ]  网络/云服务  大型导航站  社区论坛  在线工具 ... │
├─────────────────────────────────────────────────────────────────────────┤
│  4. SPATIAL CANVAS (Swipeable / Flippable Category Pages)               │
│     • App Icon Mode: Modular Squircle App Grid                          │
│     • Detail Card Mode: Compact Optical Glass Cards (Icon+Title+Desc)   │
│     • Active Filter State: Instant Cross-Category Ranked Results        │
├─────────────────────────────────────────────────────────────────────────┤
│  5. PINNED QUICK-LAUNCH DOCK (Floating Bottom Glass Pill)               │
│     [Blog] [Home] [Memos] [Siyuan] [Uptime] [Markr] [DulLane]           │
│     Footer (subtle, below scroll): © 2024–2026 光溯星河 · Bootly         │
└─────────────────────────────────────────────────────────────────────────┘
```

### Navigation Mechanics
- **Landing State**: Opens on the user's last active category (persisted in `localStorage`), defaulting to the first populated category (`快速链接`) on first visit.
- **"全部" (All) Virtual View**: Positioned as an optional first tab (`全部`) showing grouped category sections in one scrollable canvas for users who prefer scanning everything at once, while individual tabs preserve the crisp, distraction-free tablet home-screen feel.
- **Category Page Switching**:
  - Click/tap any tab in the Category Rail (active pill morphs smoothly across tabs).
  - Horizontal swipe gesture on the canvas (touch / trackpad) flips to previous/next category with directional spatial motion.
  - Keyboard shortcuts: `[` / `]` or `Shift + ←/→` step between categories; `1`–`9` jump directly to tabs 1–9 (when no text input is focused).
- **Local Tab Reordering**: Dragging a tab in the Category Rail smoothly displaces neighbors and saves the custom order to `localStorage` (non-destructive; resettable to `bootly.json` defaults inside Appearance Drawer).
- **Persistent Pinned Dock**: Anchors the owner's highest-frequency personal apps (`快速链接` core `tsio.top` services by default, configurable via `bootly dock`). Always accessible across category switches so daily apps never require tab hunting.

---

## 4. Feature Specification

### 4.1 P0 — MVP Launch Requirements (Required for `nav.tsio.top` Cutover)

| ID | Feature | Detailed Behavior | Persistence |
| :--- | :--- | :--- | :--- |
| **P0-1** | **Dual Display Modes** | Toggle seamlessly between **App Icon Mode** (`grid`: squircle icon + 1–2 line title) and **Detail Card Mode** (`card`: icon + title + 1–2 line description + subtle domain/LAN cue) with choreographed layout transition. | `localStorage` (`bootly:prefs:v1`, default from `bootly.json` `appearance.defaultViewMode`) |
| **P0-2** | **Spatial Category Pages & Rail** | Horizontal scrollable glass Category Rail with morphing active indicator, directional page-flip/slide transitions on switch, horizontal touch swipe on canvas, and **drag-to-reorder tabs locally**. Supports `全部` (All) view + all 11 categories. | Active tab & custom tab order in `localStorage` |
| **P0-3** | **Unified Omnibar (Filter + Web Search)** | Single clean input bar supporting **dual intent**:<br>• **Typing** immediately filters all 125 sites across all categories (matching title, description, URL host, tags, and case-insensitive substring/multi-token/alias). Matching sites appear directly below (or in-place) ranked by relevance (title prefix > title match > tag/alias > host/desc).<br>• **Arrow keys (`↑`/`↓`) + `Enter`** launches the highlighted local site.<br>• **Pressing `Enter` with no local selection (or `Shift+Enter` anytime)** dispatches query to the active search engine.<br>• **Engine Switcher Pill**: Click or press `Tab` (when empty/at engine trigger) to switch between configured engines (default **Bing**, plus Google, DuckDuckGo, GitHub, Perplexity, Bilibili, Baidu). | Selected search engine in `localStorage` |
| **P0-4** | **Command Palette (`⌘K` / `Ctrl+K` / `/`)** | Pressing `⌘K` / `Ctrl+K` (or `/` when unfocused) opens a focused floating Command Palette modal with backdrop blur. Supports instant fuzzy site launch, quick actions (`Switch to App/Card Mode`, `Toggle LAN/WAN`, `Open Appearance`, `Jump to Category`), and web search fallback. `Esc` closes cleanly. | Session only |
| **P0-5** | **Network Mode Toggle (WAN 外网 / LAN 内网)** | One-click pill in Header (and keyboard shortcut `L` when unfocused, plus Command Palette action).<br>• **WAN Mode (default)**: Opens `url`. Sites that are LAN-only (where `url` is private/local or `lanOnly: true`) show a subtle `LAN` micro-badge as visual cue without blocking click.<br>• **LAN Mode**: Sites with `lanUrl` route to `lanUrl` and surface a subtle emerald/teal `LAN` indicator dot/pill; sites without `lanUrl` seamlessly fall back to `url`. | `localStorage` |
| **P0-6** | **Pinned Quick-Launch Dock** | Floating translucent dock displaying curated pinned sites (`dock` array in `bootly.json`, seeded with 6–7 core `tsio.top` services). Supports tactile hover magnification/lift (desktop) and crisp tap feedback (touch). Users can also locally pin/unpin sites via Context Menu. | Site defaults in `bootly.json`; local overrides in `localStorage` |
| **P0-7** | **Ambient Clock & Restrained Header** | Clean tabular-numeral digital clock (`HH:MM` or `HH:MM:SS` toggleable, defaulting to seconds ON per owner baseline) + concise date/weekday (`12月5日 周六`). Zero heavy widgets or noisy greeting copy — keeps focus on the launchpad. | `clockShowSeconds` in `localStorage` |
| **P0-8** | **Context Menu / Quick Actions** | Right-click (Desktop) or long-press `~450ms` (Tablet/Mobile) on any App Tile or Detail Card opens a restrained optical menu:<br>• Open in New Tab / Open in Current Tab<br>• Open LAN URL / Open WAN URL *(shown only when item has distinct `lanUrl`)*<br>• Copy URL (with subtle toast confirmation)<br>• Pin to Dock / Unpin from Dock *(local override)*<br>• Inspect Details (mini popover showing full title, full description, WAN/LAN URLs, category, tags) | Local dock override in `localStorage` |
| **P0-9** | **Appearance & Preferences Drawer** | Slide-over glass panel (Desktop/Tablet) / bottom sheet (Mobile) with zero auth required:<br>• **Wallpaper**: 6 curated built-in atmospheric presets (`nocturne-aurora` default, `alpine-dusk`, `fjord-mist`, `obsidian-quiet`, `porcelain-daylight`, `solstice-sand`) + Custom Image URL input.<br>• **Atmosphere**: Background Blur slider (`0–32px`), Scrim/Dimming slider (`0–65%`).<br>• **Glass Tone**: `Auto` / `Dark` / `Light` surface styling.<br>• **Layout**: View Mode (`grid` App Icon / `card` Detail Card), Grid Density (`compact` / `comfortable` / `spacious`).<br>• **Behavior**: Network Mode (`WAN` / `LAN`), Open Links in New Tab, Show Clock Seconds, Show Dock (`appearance.showDock`).<br>• **Reset**: One-click "Reset to Site Defaults" clearing local overrides cleanly. | All user overrides in `localStorage` under single versioned key (`bootly:prefs:v1`) |
| **P0-10** | **Heterogeneous Icon Resilience** | Crisp squircle vessel rendering: local `/uploads/*` images, remote `https://*` icons, Iconify icons, and text monograms (`ESP`, `Z`). Automatic graceful fallback to a color-harmonized monogram tile if any remote icon fails or times out — never showing a broken image icon. | N/A |
| **P0-11** | **Agent-First CLI (`bootly`)** | Full CLI to manage sites, groups, dock, search engines, wallpapers, icons, validation, Sun-Panel migration, and live sync (see Section 5). | Canonical `data/bootly.json` + `uploads/` |
| **P0-12** | **Accessibility & Motion Safety** | Full keyboard navigation, visible focus rings, WCAG AA text contrast over *any* wallpaper via adaptive scrim, and full `prefers-reduced-motion` support (replaces spring/slide choreography with crisp opacity fades). | Respects OS media query |

### 4.2 P1 — Fast-Follow Polish (Post-Cutover Enhancements)

| ID | Feature | Value |
| :--- | :--- | :--- |
| **P1-1** | **Search History & Recent Launches** | Show last 4 recently launched sites inside empty Command Palette for instant repeat access (stored locally in `localStorage`, clearable). |
| **P1-2** | **Pinyin Initials Search** | Built-in lightweight Chinese pinyin/initial matching (`bk` -> `博客`, `sy` -> `思源笔记`) without heavy dictionary bundles, complementing explicit `tags`/aliases in `bootly.json`. |
| **P1-3** | **Local Dock Reordering** | Drag icons within the Dock to customize personal order locally. |
| **P1-4** | **Keyboard Shortcut Cheatsheet (`?`)** | Minimalist glass overlay triggered by `?` displaying all navigation shortcuts. |
| **P1-5** | **PWA Manifest & Add-to-Home-Screen** | Clean web app manifest + apple-touch-icon so Bootly feels genuinely native when pinned to an iPad/iPhone home screen. |

### 4.3 Explicit Non-Goals (Scope Discipline)
- **No frontend login, user accounts, or web admin CRUD forms**: All canonical edits happen via `bootly` CLI or Git (`data/bootly.json`).
- **No server telemetry / CPU / RAM / weather / news feed bloat**: Keep the canvas calm, static, and fast.
- **No gimmicky particle effects** (snow, rain, matrix rain, floating bubbles).

---

## 5. Agent-First CLI Product Requirements (`bootly`)

### 5.1 Primary Users & Operating Modes
1. **Human Owner**: Quick terminal edits from Windows dev machine or SSH session on `deploy@your-server`.
2. **AI Agents**: Autonomous management of bookmarks, categories, favicons, wallpapers, and deployments — either inside the local Git workspace OR directly against the live production data directory on `your-server` (Python 3.9+, zero Node dependency required on server).

### 5.2 Non-Negotiable Agent Ergonomics
- **Structured JSON Output (`--json`)**: Every command supports `--json` returning a stable envelope `{ "ok": true, "command": "...", "data": ... }` (or `{ "ok": false, "error": { "code": "...", "message": "..." } }`).
- **Non-Interactive by Default**: Never hang on TTY prompts; destructive actions support `--yes` / `--force` and safe `--dry-run` preview.
- **Deterministic Exit Codes**:
  - `0`: Success
  - `1`: General / I/O / Network error
  - `2`: Usage or schema validation error
  - `3`: Resource not found (site/group/engine ID)
  - `4`: Conflict (duplicate ID/slug)
- **Atomic & Recoverable Writes**: Every write validates against `bootly.schema.json`, creates a timestamped backup snapshot, writes to temp file + `fsync`, and atomically renames into place.
- **Flexible Data Targeting**: Auto-detects target data directory via `--data-dir <path>` -> `BOOTLY_DATA_DIR` env -> production path `/var/www/bootly/shared` (on server) -> local `./data` (in repo).
- **Human-Friendly & Slug/ID Resolution**: Commands accept either exact `id` (e.g. `siyuan-note`) or exact unique `title` / group slug where unambiguous.

### 5.3 Command Surface & User/Agent Intents

| Domain | Commands | Key Capabilities & Flags |
| :--- | :--- | :--- |
| **Sites** | `bootly site list` | Filter by `--group <id>`, `--lan-only`, `--has-lan`, `--query <q>`, `--json` |
| | `bootly site get <id>` | Full site record details |
| | `bootly site search <query>` | Search across title, description, url, lanUrl, tags |
| | `bootly site add` | `--title`, `--url`, `--group`, `--desc`, `--lan-url`, `--tags`, `--icon <path\|url\|iconify:...\|text:...>`, `--fetch-icon`, `--open-in-new-tab`, `--pin` |
| | `bootly site update <id>` | Patch any field selectively (`--title`, `--url`, `--lan-url`, `--clear-lan-url`, `--desc`, `--group`, `--icon`, `--tags`) |
| | `bootly site rm <id>` | Delete site (auto-removes from `dock` if pinned); supports `--dry-run` |
| | `bootly site move <id> --group <gid> [--index <n>]` | Move site across groups or reposition within group |
| **Groups** | `bootly group list` | Lists groups in display order with site counts |
| | `bootly group add` | `--title`, `--id` (optional slug), `--icon`, `--desc`, `--index` |
| | `bootly group update <id>` | Rename, update icon or description |
| | `bootly group rm <id>` | Fails safely if non-empty unless `--move-to <target-group>` or `--force` |
| | `bootly group reorder <id1> <id2> ...` | Deterministic full or partial reorder |
| **Dock** | `bootly dock list` | List pinned sites in dock order |
| | `bootly dock pin <site-id> [--index <n>]` | Pin site to dock |
| | `bootly dock unpin <site-id>` | Unpin site from dock |
| | `bootly dock reorder <id1> <id2> ...` | Reorder pinned dock items |
| **Icons** | `bootly icon fetch <site-id>` | Auto-discover favicon/apple-touch-icon from site's URL, download to `uploads/`, update site's icon reference |
| | `bootly icon set <site-id> <source>` | Set from local file (copied to `uploads/`), URL, `iconify:<name>`, or `text:<glyph>` |
| | `bootly icon audit` | Check all sites for missing local files or unreachable remote icon URLs (`--localize` option to mirror remote icons locally) |
| **Search** | `bootly search list` | List search engines and active default |
| | `bootly search add` | `--id`, `--title`, `--url-template` (must contain `%s`), `--icon` |
| | `bootly search rm <id>` | Remove engine (cannot delete current default without reassigning) |
| | `bootly search default <id>` | Set site default search engine |
| **Appearance & Meta** | `bootly wallpaper list` | List built-in presets + current active wallpaper |
| | `bootly wallpaper set <preset\|url\|file>` | Set default wallpaper (`--blur`, `--dim`, `--tone`) |
| | `bootly meta set` | Update site `title`, `brand`, `footer`, `clockShowSeconds`, `defaultViewMode` |
| **Ops & Sync** | `bootly validate` | Validate `bootly.json` against schema, check referential integrity (all `item.groupId` and `dock` IDs exist, local `/uploads/*` files exist) |
| | `bootly stats` | Concise summary (groups, sites, LAN sites, icon breakdown, dock count) |
| | `bootly backup list / restore <id>` | List or roll back to any automatic pre-mutation backup |
| | `bootly migrate-sunpanel <export.json> --uploads <dir>` | Deterministic migration from Sun-Panel snapshot into canonical Bootly format |
| | `bootly sync pull / push / diff` | Sync live server `/shared/data` & `/shared/uploads` with local workspace cleanly over SSH/rsync/scp |

---

## 6. Responsive Behavior Matrix

| Dimension | Desktop (`>= 1024px`) | Tablet (`640px – 1023px`) | Mobile (`< 640px`) |
| :--- | :--- | :--- | :--- |
| **Overall Posture** | Calm widescreen spatial desktop; max-width centered canvas (`~1160–1240px`) with generous outer wallpaper breathing room. | Signature tactile tablet home-screen feel; full-bleed edge padding (`24–32px`), touch-first swipeable canvas. | Single-hand ergonomic app launcher; thumb-friendly targets (`>= 44×44px`), edge padding (`16px`), zero horizontal overflow. |
| **Header & Clock** | Compact top bar: Clock + Date centered or balanced with subtle brand on left, compact glass control pills (WAN/LAN, View Mode, `⌘K`, Settings) on right. | Balanced top bar with prominent clock and streamlined icon-only utility pills. | Compact stacked header: clean clock + date above Omnibar; utility controls condensed into top-right pill cluster (LAN, View, Settings). |
| **Omnibar** | Centered floating glass bar (`max-width: 560–620px`) with Engine Pill + `⌘K` hint badge. | Centered full-width glass bar (`max-width: 520px`) with Engine Pill. | Full-width glass search pill; tapping focuses seamlessly with clean cancel button and quick engine chip bar. |
| **Category Rail** | Centered scrollable frosted pill bar with subtle edge-fade masks, hover states, mouse-drag reorder, and `[` `]` navigation. | Full-width horizontal scrollable glass pill rail with momentum scroll, tap-to-jump, and long-press drag reorder. | Compact horizontal scrollable pill strip with sticky active centering (`scrollIntoView`), swipe canvas left/right to flip pages smoothly. |
| **App Icon Grid** | **6–8 columns** (depending on density: Compact 8, Comfortable 7, Spacious 6). Squircle `64–72px` icon vessel + 2-line label. | **5–6 columns** (portrait 5, landscape 6). Squircle `60–64px` icon vessel + 2-line label. | **4 columns** (spacious 3–4). Squircle `54–58px` icon vessel + concise label. |
| **Detail Card Grid** | **3–4 columns** (Comfortable 3, Compact 4, Spacious 3 wider). `44–48px` icon + 1-line title + 2-line description. | **2–3 columns** (portrait 2, landscape 3). `44px` icon + title + 2-line description. | **1 column** (or compact 2-col optional, default 1-column full-clarity cards) for effortless reading without text cramping. |
| **Pinned Dock** | Floating bottom glass capsule (`6–8` icons) with subtle spring hover lift & tooltip labels. | Floating bottom glass capsule (`5–7` icons) with crisp tap spring. | Streamlined floating bottom bar (`4–5` icons visible or gentle horizontal scroll) with safe-area bottom inset (`env(safe-area-inset-bottom)`), auto-tucks cleanly during search input focus. |
| **Context Menu** | Right-click opens anchored optical popover near cursor. | Long-press opens optical popover with subtle haptic-style scale cue. | Long-press opens bottom action sheet (thumb-reachable, never clipped by screen edge). |
| **Appearance Drawer** | Right-side frosted glass slide-over sheet (`360–400px` wide) with live canvas preview behind. | Right-side frosted sheet (`360px` wide) with translucent backdrop. | Bottom draggable glass sheet (`max-height: 82dvh`) with rounded top corners and safe-area padding. |

---

## 7. Keyboard Navigation Reference (Desktop Power-User Contract)

| Shortcut | Context | Action |
| :--- | :--- | :--- |
| `⌘K` / `Ctrl+K` | Global | Open / toggle Command Palette |
| `/` | Unfocused | Focus Omnibar (or open Command Palette) |
| `Esc` | Overlay / Search active | Close popover/drawer/palette, or clear search filter |
| `[` / `]` | Unfocused | Previous / Next Category Page |
| `1` – `9` | Unfocused | Jump to Category Tab 1–9 |
| `V` | Unfocused | Toggle App Icon Mode ↔ Detail Card Mode |
| `L` | Unfocused | Toggle WAN ↔ LAN Network Mode |
| `↑` / `↓` + `Enter` | Omnibar / Command Palette | Navigate filtered site results & launch |
| `Shift + Enter` | Omnibar / Command Palette | Force web search with active search engine |

---

## 8. Acceptance Criteria & Verification Checklist

### 8.1 Data & Migration Parity
- [ ] All **125 active sites** from `exported_data.json` are present, accurately grouped across the **11 populated categories** (empty `APP` group cleanly omitted).
- [ ] All **125 descriptions** are preserved intact and cleanly readable in Detail Card Mode and Inspect popover.
- [ ] All **85 local uploaded icon references** (plus the decoded `favicon.io` PNG = **86 local assets**) load cleanly (legacy `//` double-slash paths normalized), all **19 Iconify icons** render crisply, both **text monograms (`ESP`, `Z`)** render cleanly, and any failing remote icon degrades cleanly to a stylized monogram (zero broken `<img>` icons).
- [ ] Both LAN-enabled entries (`思源笔记`, `ESPHome(内网)`) switch URLs accurately when toggling WAN ↔ LAN mode, and expose alternate-URL launch in Context Menu.
- [ ] Default search engine is **Bing** (`https://www.bing.com/search?q=%s`), opening in a new tab.
- [ ] Pinned Dock is pre-populated with high-frequency personal services (`快速链接` core `tsio.top` items).

### 8.2 Interactive UX, Motion & Visual Quality
- [ ] Switching between **App Icon Mode** and **Detail Card Mode** is instant, smooth, and persists across page reloads.
- [ ] Switching categories via tab click, horizontal swipe, and `[` / `]` keys triggers directional page transition without layout jitter.
- [ ] Dragging category tabs smoothly reorders them with live neighbor displacement and persists locally; "Reset to Site Defaults" restores canonical order cleanly.
- [ ] Omnibar filters all 125 sites in real time (`< 50ms` response) and cleanly dispatches web search on `Enter` / `Shift+Enter` with switchable engines.
- [ ] Command Palette (`⌘K`) launches sites and executes view/network/drawer commands via keyboard alone.
- [ ] Right-click (desktop) and long-press (touch) open Context Actions without triggering accidental navigation.
- [ ] Appearance Drawer changes (wallpaper preset/URL, blur, dimming, glass tone, density, clock seconds, open-in-new-tab) apply live and persist in `localStorage`.
- [ ] Text remains WCAG AA legible across light, dark, and high-contrast wallpapers via adaptive scrim/surface contrast.
- [ ] `prefers-reduced-motion: reduce` disables spring/slide motion cleanly while preserving full functionality.

### 8.3 Responsive & Performance Verification
- [ ] Verified visually and interactively at **Desktop (`1440×900`)**, **Tablet (`820×1180` & `1024×768`)**, and **Mobile (`390×844`)** with zero horizontal overflow and zero clipped overlays.
- [ ] Initial page load is fast and static (zero login screen, zero blocking auth API calls); live data loads from `/data/bootly.json` with `no-cache` freshness.

### 8.4 Agent-First CLI Verification
- [ ] `bootly validate` passes cleanly on migrated `data/bootly.json`.
- [ ] End-to-end CLI tests verify `site add/update/move/rm`, `group add/reorder/rm`, `dock pin/unpin`, `search default`, `wallpaper set`, `--json` output, deterministic exit codes, atomic write + backup recovery, and `migrate-sunpanel`.
- [ ] Editing `/var/www/bootly/shared/data/bootly.json` via `bootly` CLI on production reflects immediately on `https://nav.tsio.top` upon refresh without rebuilding the frontend.
