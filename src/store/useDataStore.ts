import { create } from 'zustand';
import type { BootlyData } from '@/types/bootly';
import { validateAndNormalizeBootlyData } from '@/lib/validation';

const DATA_CACHE_KEY = 'bootly:data-cache:v1';
const DATA_URL = '/data/bootly.json';

function readCachedData(): BootlyData | null {
  try {
    const raw = window.localStorage.getItem(DATA_CACHE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return validateAndNormalizeBootlyData(parsed);
  } catch {
    return null;
  }
}

function writeCachedData(data: BootlyData): void {
  try {
    window.localStorage.setItem(DATA_CACHE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota or private mode failures
  }
}

export interface DataState {
  data: BootlyData | null;
  isLoading: boolean;
  isRevalidating: boolean;
  error: string | null;
  lastFetchedAt: number | null;
  hydrateFromCache: () => void;
  fetchData: (options?: { silent?: boolean }) => Promise<void>;
}

export const useDataStore = create<DataState>((set, get) => ({
  data: null,
  isLoading: true,
  isRevalidating: false,
  error: null,
  lastFetchedAt: null,

  hydrateFromCache: () => {
    if (get().data) return;
    const cached = readCachedData();
    if (cached) {
      set({ data: cached, isLoading: false, error: null });
    }
  },

  fetchData: async (options) => {
    const hasExisting = get().data !== null;
    if (hasExisting) {
      if (!options?.silent) {
        set({ isRevalidating: true });
      }
    } else {
      set({ isLoading: true, error: null });
    }

    try {
      const response = await fetch(DATA_URL, {
        cache: 'no-cache',
        headers: {
          Accept: 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error(`数据加载失败 (HTTP ${response.status})`);
      }

      const raw: unknown = await response.json();
      const normalized = validateAndNormalizeBootlyData(raw);
      if (!normalized) {
        throw new Error('bootly.json 格式不符合 v1 规范');
      }

      writeCachedData(normalized);
      set({
        data: normalized,
        isLoading: false,
        isRevalidating: false,
        error: null,
        lastFetchedAt: Date.now(),
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : '无法加载导航数据';
      set((state) => ({
        isLoading: false,
        isRevalidating: false,
        // Keep cached data visible if already hydrated
        error: state.data ? null : message,
      }));
    }
  },
}));
