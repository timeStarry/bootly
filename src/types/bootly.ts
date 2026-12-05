export type ViewMode = 'grid' | 'card';
export type GridDensity = 'spacious' | 'comfortable' | 'compact';
export type ThemeTone = 'dark' | 'light' | 'auto';
export type ResolvedTone = 'dark' | 'light';
export type ResolvedGlassTone = ResolvedTone;
export type NetworkMode = 'wan' | 'lan';
export type IconType = 'svg' | 'image' | 'iconify' | 'text';
export type IconPlate = 'pearl' | 'full' | 'tinted' | 'dark-glass';
export type WallpaperType = 'preset' | 'url' | 'upload';

export type WallpaperPresetId =
  | 'observatory-slate'
  | 'braun-ceramic'
  | 'blueprint-cobalt'
  | 'phosphor-obsidian';

export interface BootlyMeta {
  title: string;
  brand: string;
  subtitle?: string;
  description?: string;
  footer?: string;
  favicon?: string | null;
}

export interface ClockConfig {
  show: boolean;
  showSeconds: boolean;
  format24h?: boolean;
}

export interface WallpaperConfig {
  type: WallpaperType;
  value: string;
  blur: number;
  scrim: number;
}

export interface BootlyAppearance {
  defaultViewMode: ViewMode;
  defaultDensity: GridDensity;
  themeTone: ThemeTone;
  clock: ClockConfig;
  wallpaper: WallpaperConfig;
  showDock?: boolean;
  showNetworkToggle: boolean;
  openInNewTab: boolean;
}

export interface SiteIconConfig {
  type: IconType;
  value: string;
  color?: string | null;
  bg?: string | null;
  plate?: IconPlate | null;
}

export type IconConfig = SiteIconConfig;

export interface SearchEngine {
  id: string;
  title: string;
  urlTemplate: string;
  shortcut?: string;
  icon?: SiteIconConfig | null;
}

export interface SearchConfig {
  show: boolean;
  defaultEngineId: string;
  openInNewTab: boolean;
  engines: SearchEngine[];
}

export interface BootlyGroup {
  id: string;
  title: string;
  icon?: string | null;
  description?: string;
  order: number;
}

export interface BootlyItem {
  id: string;
  groupId: string;
  title: string;
  url: string;
  lanUrl?: string | null;
  lanOnly?: boolean;
  description?: string;
  icon: SiteIconConfig;
  openInNewTab?: boolean;
  tags?: string[];
  order: number;
}

export interface BootlyData {
  $schema?: string;
  version: 1;
  updatedAt?: string;
  meta: BootlyMeta;
  appearance: BootlyAppearance;
  search: SearchConfig;
  dock: string[];
  groups: BootlyGroup[];
  items: BootlyItem[];
}

export interface UserPreferences {
  viewMode: ViewMode | null;
  density: GridDensity | null;
  networkMode: NetworkMode;
  activeGroupId: string | null;
  groupOrder: string[] | null;
  dockIds: string[] | null;
  wallpaper: WallpaperConfig | null;
  themeTone: ThemeTone | null;
  clockShow: boolean | null;
  clockShowSeconds: boolean | null;
  showDock: boolean | null;
  defaultEngineId: string | null;
  openInNewTab: boolean | null;
  reducedMotion: boolean | null;
}

export interface EffectivePreferences {
  viewMode: ViewMode;
  density: GridDensity;
  networkMode: NetworkMode;
  wallpaper: WallpaperConfig;
  themeTone: ThemeTone;
  clockShow: boolean;
  clockShowSeconds: boolean;
  clockFormat24h: boolean;
  showDock: boolean;
  showNetworkToggle: boolean;
  defaultEngineId: string;
  openInNewTab: boolean;
  reducedMotion: boolean | null;
}
