import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  GridDensity,
  NetworkMode,
  ThemeTone,
  UserPreferences,
  ViewMode,
  WallpaperConfig,
} from '@/types/bootly';
import { DEFAULT_USER_PREFERENCES, PREFS_STORAGE_KEY } from '@/lib/preferences';

export interface PreferencesState extends UserPreferences {
  setViewMode: (viewMode: ViewMode) => void;
  setDensity: (density: GridDensity) => void;
  setNetworkMode: (networkMode: NetworkMode) => void;
  toggleNetworkMode: () => void;
  setActiveGroupId: (groupId: string) => void;
  setGroupOrder: (groupOrder: string[]) => void;
  resetGroupOrder: () => void;
  toggleDockPin: (itemId: string, currentDockIds: string[]) => boolean;
  setDockIds: (dockIds: string[] | null) => void;
  setWallpaper: (wallpaper: WallpaperConfig | null) => void;
  updateWallpaperParams: (
    patch: Partial<WallpaperConfig>,
    currentEffective: WallpaperConfig,
  ) => void;
  setThemeTone: (themeTone: ThemeTone) => void;
  setClockShow: (show: boolean) => void;
  setClockShowSeconds: (showSeconds: boolean) => void;
  setShowDock: (showDock: boolean) => void;
  setDefaultEngineId: (engineId: string) => void;
  setOpenInNewTab: (openInNewTab: boolean) => void;
  setReducedMotion: (reducedMotion: boolean | null) => void;
  resetToDefaults: () => void;
}

export const usePreferencesStore = create<PreferencesState>()(
  persist(
    (set) => ({
      ...DEFAULT_USER_PREFERENCES,

      setViewMode: (viewMode) => set({ viewMode }),
      setDensity: (density) => set({ density }),
      setNetworkMode: (networkMode) => set({ networkMode }),
      toggleNetworkMode: () =>
        set((state) => ({
          networkMode: state.networkMode === 'wan' ? 'lan' : 'wan',
        })),
      setActiveGroupId: (activeGroupId) => set({ activeGroupId }),
      setGroupOrder: (groupOrder) => set({ groupOrder }),
      resetGroupOrder: () => set({ groupOrder: null }),

      toggleDockPin: (itemId, currentDockIds) => {
        const exists = currentDockIds.includes(itemId);
        const next = exists
          ? currentDockIds.filter((id) => id !== itemId)
          : [...currentDockIds, itemId];
        set({ dockIds: next });
        return !exists;
      },

      setDockIds: (dockIds) => set({ dockIds }),
      setWallpaper: (wallpaper) => set({ wallpaper }),
      updateWallpaperParams: (patch, currentEffective) =>
        set({
          wallpaper: {
            ...currentEffective,
            ...patch,
          },
        }),
      setThemeTone: (themeTone) => set({ themeTone }),
      setClockShow: (clockShow) => set({ clockShow }),
      setClockShowSeconds: (clockShowSeconds) => set({ clockShowSeconds }),
      setShowDock: (showDock) => set({ showDock }),
      setDefaultEngineId: (defaultEngineId) => set({ defaultEngineId }),
      setOpenInNewTab: (openInNewTab) => set({ openInNewTab }),
      setReducedMotion: (reducedMotion) => set({ reducedMotion }),

      resetToDefaults: () => set({ ...DEFAULT_USER_PREFERENCES }),
    }),
    {
      name: PREFS_STORAGE_KEY,
      version: 1,
    },
  ),
);
