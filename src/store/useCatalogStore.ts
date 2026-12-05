import { create } from 'zustand';
import {
  createJSONStorage,
  persist,
  subscribeWithSelector,
} from 'zustand/middleware';
import { clearCatalogCache } from '../api/catalogCache';
import { loadCatalogWithSWR } from '../api/iptvOrgService';
import type {
  CategoryInfo,
  GenreId,
  GroupedChannel,
  LanguageSummary,
  NavTabId,
} from '../types/channel';

export interface CatalogState {
  channels: GroupedChannel[];
  availableLanguages: LanguageSummary[];
  categories: CategoryInfo[];
  isLoading: boolean;
  isRefreshing: boolean;
  hasInitialized: boolean;
  error: string | null;
  lastUpdatedAt: number | null;

  // Runtime-only focus state (isolated from App re-renders)
  focusedChannel: GroupedChannel | null;

  // Persisted user preferences & navigation state
  favoriteIds: string[];
  enabledLanguages: string[]; // Empty array means all languages enabled in Home
  selectedOtherLanguage: string | null;
  hideGeoBlocked: boolean;
  hideFailedChannels: boolean;
  failedChannelIds: string[];
  lastWatchedChannelId: string | null;
  resumeLastChannelOnLaunch: boolean;
  activeTab: NavTabId;
  searchQuery: string;
}

export interface CatalogActions {
  initializeCatalog: (forceRefresh?: boolean) => Promise<void>;
  refreshCatalog: () => Promise<void>;
  clearCache: () => Promise<void>;
  toggleFavorite: (channelId: string) => void;
  setEnabledLanguages: (languages: string[]) => void;
  toggleLanguagePreset: (code: string) => void;
  setSelectedOtherLanguage: (code: string | null) => void;
  setHideGeoBlocked: (enabled: boolean) => void;
  setHideFailedChannels: (enabled: boolean) => void;
  markChannelFailed: (channelId: string) => void;
  unmarkChannelFailed: (channelId: string) => void;
  resetFailedChannels: () => void;
  setLastWatchedChannelId: (channelId: string | null) => void;
  setResumeLastChannelOnLaunch: (enabled: boolean) => void;
  setFocusedChannel: (channel: GroupedChannel | null) => void;
  setActiveTab: (tab: NavTabId) => void;
  setSearchQuery: (query: string) => void;
}

export type CatalogStore = CatalogState & CatalogActions;

const memoryStorageFallback: Storage = {
  length: 0,
  clear: () => {},
  getItem: () => null,
  key: () => null,
  removeItem: () => {},
  setItem: () => {},
};

let activeInitPromise: Promise<void> | null = null;

export const useCatalogStore = create<CatalogStore>()(
  subscribeWithSelector(
    persist(
      (set, get) => ({
        channels: [],
        availableLanguages: [],
        categories: [],
        isLoading: false,
        isRefreshing: false,
        hasInitialized: false,
        error: null,
        lastUpdatedAt: null,

        focusedChannel: null,

        favoriteIds: [],
        enabledLanguages: ['tam', 'eng'],
        selectedOtherLanguage: null,
        hideGeoBlocked: true,
        hideFailedChannels: true,
        failedChannelIds: [],
        lastWatchedChannelId: null,
        resumeLastChannelOnLaunch: true,
        activeTab: 'home',
        searchQuery: '',

        initializeCatalog: async (forceRefresh = false) => {
          if (activeInitPromise && !forceRefresh) {
            return activeInitPromise;
          }

          const hasCachedInMemory = get().channels.length > 0;
          set({
            isLoading: !hasCachedInMemory,
            isRefreshing: hasCachedInMemory || forceRefresh,
            error: null,
          });

          const run = loadCatalogWithSWR(
            {
              onCached: (snapshot) => {
                set({
                  channels: snapshot.channels,
                  availableLanguages: snapshot.availableLanguages,
                  categories: snapshot.categories,
                  lastUpdatedAt: snapshot.updatedAt,
                  isLoading: false,
                  hasInitialized: true,
                });
              },
              onRefreshed: (snapshot) => {
                set({
                  channels: snapshot.channels,
                  availableLanguages: snapshot.availableLanguages,
                  categories: snapshot.categories,
                  lastUpdatedAt: snapshot.updatedAt,
                  isLoading: false,
                  isRefreshing: false,
                  hasInitialized: true,
                  error: null,
                });
              },
              onRefreshError: (err) => {
                set((state) => ({
                  isLoading: false,
                  isRefreshing: false,
                  hasInitialized: true,
                  error: state.channels.length > 0 ? null : err.message,
                }));
              },
            },
            { forceRefresh }
          ).finally(() => {
            if (activeInitPromise === run) {
              activeInitPromise = null;
            }
            set((state) => ({
              isLoading: false,
              isRefreshing: false,
              hasInitialized: state.hasInitialized || state.channels.length > 0,
            }));
          });

          activeInitPromise = run;
          return run;
        },

        refreshCatalog: async () => {
          await get().initializeCatalog(true);
        },

        clearCache: async () => {
          await clearCatalogCache();
          set({ lastUpdatedAt: null });
          await get().initializeCatalog(true);
        },

        toggleFavorite: (channelId) => {
          set((state) => {
            const exists = state.favoriteIds.includes(channelId);
            return {
              favoriteIds: exists
                ? state.favoriteIds.filter((id) => id !== channelId)
                : [...state.favoriteIds, channelId],
            };
          });
        },

        setEnabledLanguages: (languages) => {
          set({ enabledLanguages: languages });
        },

        toggleLanguagePreset: (code) => {
          set((state) => {
            const exists = state.enabledLanguages.includes(code);
            return {
              enabledLanguages: exists
                ? state.enabledLanguages.filter((c) => c !== code)
                : [...state.enabledLanguages, code],
            };
          });
        },

        setSelectedOtherLanguage: (code) => {
          set({ selectedOtherLanguage: code });
        },

        setHideGeoBlocked: (enabled) => {
          set({ hideGeoBlocked: enabled });
        },

        setHideFailedChannels: (enabled) => {
          set({ hideFailedChannels: enabled });
        },

        markChannelFailed: (channelId) => {
          set((state) => {
            if (state.failedChannelIds.includes(channelId)) return state;
            return {
              failedChannelIds: [...state.failedChannelIds, channelId],
            };
          });
        },

        unmarkChannelFailed: (channelId) => {
          set((state) => {
            if (!state.failedChannelIds.includes(channelId)) return state;
            return {
              failedChannelIds: state.failedChannelIds.filter(
                (id) => id !== channelId
              ),
            };
          });
        },

        resetFailedChannels: () => {
          set({ failedChannelIds: [] });
        },

        setLastWatchedChannelId: (channelId) => {
          set((state) =>
            state.lastWatchedChannelId === channelId
              ? state
              : { lastWatchedChannelId: channelId }
          );
        },

        setResumeLastChannelOnLaunch: (enabled) => {
          set({ resumeLastChannelOnLaunch: enabled });
        },

        setFocusedChannel: (channel) => {
          set((state) =>
            state.focusedChannel === channel ? state : { focusedChannel: channel }
          );
        },

        setActiveTab: (tab) => {
          set({ activeTab: tab });
        },

        setSearchQuery: (query) => {
          set({ searchQuery: query });
        },
      }),
      {
        name: 'prism-tv-preferences-v1',
        storage: createJSONStorage(() =>
          typeof localStorage !== 'undefined' ? localStorage : memoryStorageFallback
        ),
        partialize: (state) => ({
          favoriteIds: state.favoriteIds,
          enabledLanguages: state.enabledLanguages,
          selectedOtherLanguage: state.selectedOtherLanguage,
          hideGeoBlocked: state.hideGeoBlocked,
          hideFailedChannels: state.hideFailedChannels,
          failedChannelIds: state.failedChannelIds,
          lastWatchedChannelId: state.lastWatchedChannelId,
          resumeLastChannelOnLaunch: state.resumeLastChannelOnLaunch,
        }),
      }
    )
  )
);

const searchHaystackCache = new WeakMap<GroupedChannel, string>();

function getSearchHaystack(ch: GroupedChannel): string {
  let cached = searchHaystackCache.get(ch);
  if (cached === undefined) {
    cached = `${ch.name} ${ch.categories.join(' ')} ${ch.country ?? ''}`.toLowerCase();
    searchHaystackCache.set(ch, cached);
  }
  return cached;
}

/**
 * Pure selector helpers for UI views & genre swimlanes.
 */
export function filterChannelsForTab(state: {
  channels: GroupedChannel[];
  activeTab: NavTabId;
  favoriteIds: string[];
  enabledLanguages: string[];
  selectedOtherLanguage: string | null;
  searchQuery: string;
  hideGeoBlocked?: boolean;
  hideFailedChannels?: boolean;
  failedChannelIds?: string[];
}): GroupedChannel[] {
  const {
    channels,
    activeTab,
    favoriteIds,
    enabledLanguages,
    selectedOtherLanguage,
    searchQuery,
    hideGeoBlocked = true,
    hideFailedChannels = true,
    failedChannelIds = [],
  } = state;

  const failedSet =
    hideFailedChannels && failedChannelIds.length > 0
      ? new Set(failedChannelIds)
      : null;

  let filtered: GroupedChannel[];
  switch (activeTab) {
    case 'tamil':
      filtered = channels.filter((ch) => ch.languages.includes('tam'));
      break;
    case 'english':
      filtered = channels.filter((ch) => ch.languages.includes('eng'));
      break;
    case 'other-languages':
      if (!selectedOtherLanguage) {
        filtered = channels.filter(
          (ch) => !ch.languages.includes('tam') && !ch.languages.includes('eng')
        );
      } else {
        filtered = channels.filter((ch) =>
          ch.languages.includes(selectedOtherLanguage)
        );
      }
      break;
    case 'favorites': {
      const favSet = new Set(favoriteIds);
      filtered = channels.filter((ch) => favSet.has(ch.id));
      break;
    }
    case 'search': {
      const q = searchQuery.trim().toLowerCase();
      if (!q) {
        filtered = channels.slice(0, 24);
      } else {
        filtered = channels.filter((ch) => getSearchHaystack(ch).includes(q));
      }
      break;
    }
    case 'home':
    default: {
      if (enabledLanguages.length === 0) {
        filtered = channels;
      } else {
        const presetSet = new Set(enabledLanguages);
        filtered = channels.filter((ch) =>
          ch.languages.some((lang) => presetSet.has(lang))
        );
      }
      break;
    }
  }

  if (!failedSet && !hideGeoBlocked) {
    return filtered;
  }

  const playable: GroupedChannel[] = [];
  for (const ch of filtered) {
    if (failedSet?.has(ch.id)) continue;

    if (hideGeoBlocked && ch.streams.some((s) => s.isGeoBlocked)) {
      const openStreams = ch.streams.filter((s) => !s.isGeoBlocked);
      const bestOpen = openStreams[0];
      if (!bestOpen) continue;
      playable.push({
        ...ch,
        streams: openStreams,
        bestQuality: bestOpen.quality,
        bestQualityScore: bestOpen.qualityScore,
      });
      continue;
    }

    playable.push(ch);
  }

  return playable;
}

export const GENRE_ORDER: Array<{ id: GenreId; label: string }> = [
  { id: 'news', label: 'News' },
  { id: 'music', label: 'Music' },
  { id: 'entertainment', label: 'Entertainment' },
  { id: 'movies', label: 'Movies' },
  { id: 'sports', label: 'Sports' },
  { id: 'kids', label: 'Kids' },
  { id: 'documentary', label: 'Documentary' },
  { id: 'general', label: 'General' },
];

export function groupChannelsByGenre(
  channels: GroupedChannel[]
): Array<{ id: GenreId; label: string; channels: GroupedChannel[] }> {
  const buckets = new Map<GenreId, GroupedChannel[]>();
  for (const ch of channels) {
    const existing = buckets.get(ch.primaryGenre);
    if (existing) {
      existing.push(ch);
    } else {
      buckets.set(ch.primaryGenre, [ch]);
    }
  }

  return GENRE_ORDER.map((genre) => ({
    id: genre.id,
    label: genre.label,
    channels: buckets.get(genre.id) ?? [],
  })).filter((row) => row.channels.length > 0);
}
