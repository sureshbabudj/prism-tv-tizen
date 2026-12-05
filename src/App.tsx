import {
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  FocusContext,
  init as initSpatialNavigation,
  setFocus,
  useFocusable,
} from '@noriginmedia/norigin-spatial-navigation';
import { ChannelCard } from './components/ChannelCard';
import { DevRemoteIndicator } from './components/DevRemoteIndicator';
import { EditorialSpotlight } from './components/EditorialSpotlight';
import { GENRE_ROW_HEIGHT, GenreRow } from './components/GenreRow';
import { OtherLanguagesModal } from './components/OtherLanguagesModal';
import { PlayerOverlay } from './components/PlayerOverlay';
import { SearchView } from './components/SearchView';
import { SettingsModal } from './components/SettingsModal';
import { TopNav } from './components/TopNav';
import {
  getDefaultDevBridgeHost,
  getStoredDevBridgeHost,
  setStoredDevBridgeHost,
  useDevRemote,
} from './hooks/useDevRemote';
import { useTizenKeys } from './hooks/useTizenKeys';
import { isTizenAvPlayAvailable } from './player/PlayerAdapter';
import {
  filterChannelsForTab,
  groupChannelsByGenre,
  useCatalogStore,
} from './store';
import type { GroupedChannel, NavTabId } from './types/channel';

initSpatialNavigation({
  debug: false,
  visualDebug: false,
  throttle: 95,
  throttleKeypresses: true,
  useGetBoundingClientRect: true,
});

const CANVAS_WIDTH = 1920;
const CANVAS_HEIGHT = 1080;
const VISIBLE_ROWS = 2;
const OVERSCAN_ROWS = 1;
const TAB_FOCUS_SETTLE_MS = 85;

function computeStageScale(): number {
  const scaleX = window.innerWidth / CANVAS_WIDTH;
  const scaleY = window.innerHeight / CANVAS_HEIGHT;
  return Math.min(scaleX, scaleY);
}

export function App() {
  const [scale, setScale] = useState<number>(() => computeStageScale());
  const [activeRowIndex, setActiveRowIndex] = useState(0);
  const [otherLangModalOpen, setOtherLangModalOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [playingChannel, setPlayingChannel] = useState<GroupedChannel | null>(
    null
  );
  const [devBridgeHost, setDevBridgeHost] = useState<string | null>(() =>
    getStoredDevBridgeHost()
  );
  const lastBrowseFocusKeyRef = useRef<string | null>(null);
  const tabSwitchTimerRef = useRef<number | null>(null);
  const hasAttemptedAutoResumeRef = useRef(false);

  const devRemote = useDevRemote(3001, devBridgeHost ?? undefined);
  const defaultBridgeHost = getDefaultDevBridgeHost();

  const channels = useCatalogStore((s) => s.channels);
  const availableLanguages = useCatalogStore((s) => s.availableLanguages);
  const isLoading = useCatalogStore((s) => s.isLoading);
  const isRefreshing = useCatalogStore((s) => s.isRefreshing);
  const lastUpdatedAt = useCatalogStore((s) => s.lastUpdatedAt);
  const activeTab = useCatalogStore((s) => s.activeTab);
  const favoriteIds = useCatalogStore((s) => s.favoriteIds);
  const enabledLanguages = useCatalogStore((s) => s.enabledLanguages);
  const selectedOtherLanguage = useCatalogStore((s) => s.selectedOtherLanguage);
  const hideGeoBlocked = useCatalogStore((s) => s.hideGeoBlocked);
  const hideFailedChannels = useCatalogStore((s) => s.hideFailedChannels);
  const failedChannelIds = useCatalogStore((s) => s.failedChannelIds);
  const lastWatchedChannelId = useCatalogStore((s) => s.lastWatchedChannelId);
  const resumeLastChannelOnLaunch = useCatalogStore(
    (s) => s.resumeLastChannelOnLaunch
  );
  const searchQuery = useCatalogStore((s) => s.searchQuery);

  const [highlightedTab, setHighlightedTab] = useState<NavTabId>(activeTab);

  const setFocusedChannel = useCatalogStore((s) => s.setFocusedChannel);
  const setActiveTab = useCatalogStore((s) => s.setActiveTab);
  const setSearchQuery = useCatalogStore((s) => s.setSearchQuery);
  const toggleFavorite = useCatalogStore((s) => s.toggleFavorite);
  const toggleLanguagePreset = useCatalogStore((s) => s.toggleLanguagePreset);
  const setEnabledLanguages = useCatalogStore((s) => s.setEnabledLanguages);
  const setSelectedOtherLanguage = useCatalogStore(
    (s) => s.setSelectedOtherLanguage
  );
  const setHideGeoBlocked = useCatalogStore((s) => s.setHideGeoBlocked);
  const setHideFailedChannels = useCatalogStore((s) => s.setHideFailedChannels);
  const markChannelFailed = useCatalogStore((s) => s.markChannelFailed);
  const unmarkChannelFailed = useCatalogStore((s) => s.unmarkChannelFailed);
  const resetFailedChannels = useCatalogStore((s) => s.resetFailedChannels);
  const setLastWatchedChannelId = useCatalogStore(
    (s) => s.setLastWatchedChannelId
  );
  const setResumeLastChannelOnLaunch = useCatalogStore(
    (s) => s.setResumeLastChannelOnLaunch
  );
  const initializeCatalog = useCatalogStore((s) => s.initializeCatalog);
  const refreshCatalog = useCatalogStore((s) => s.refreshCatalog);
  const clearCache = useCatalogStore((s) => s.clearCache);

  const { ref: rootRef, focusKey: rootFocusKey } = useFocusable({
    focusKey: 'app-root',
    trackChildren: true,
  });

  const isTizenRuntime =
    typeof window !== 'undefined' &&
    typeof (window as unknown as { tizen?: unknown }).tizen !== 'undefined';
  const isNative1080p = Math.abs(scale - 1) < 0.01;
  const stageTransform =
    isTizenRuntime && isNative1080p
      ? undefined
      : isNative1080p
        ? undefined
        : `scale(${scale})`;

  useEffect(() => {
    setFocus('nav-home');
    void initializeCatalog();
  }, [initializeCatalog]);

  useEffect(() => {
    const onResize = () => setScale(computeStageScale());
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      if (tabSwitchTimerRef.current !== null) {
        window.clearTimeout(tabSwitchTimerRef.current);
      }
    };
  }, []);

  const restoreBrowseFocus = useCallback(() => {
    const targetKey = lastBrowseFocusKeyRef.current ?? `nav-${activeTab}`;
    setFocus(targetKey);
  }, [activeTab]);

  const handleCloseModals = useCallback(() => {
    if (playingChannel) {
      setPlayingChannel(null);
      restoreBrowseFocus();
      return;
    }
    if (otherLangModalOpen) {
      setOtherLangModalOpen(false);
      setFocus('nav-other-languages');
      return;
    }
    if (settingsOpen) {
      setSettingsOpen(false);
      setFocus('nav-settings');
      return;
    }
    setFocus(`nav-${activeTab}`);
  }, [
    activeTab,
    otherLangModalOpen,
    playingChannel,
    restoreBrowseFocus,
    settingsOpen,
  ]);

  useTizenKeys({
    onBack: playingChannel ? undefined : handleCloseModals,
  });

  const favoriteSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);

  const visibleChannels = useMemo(
    () =>
      filterChannelsForTab({
        channels,
        activeTab,
        favoriteIds,
        enabledLanguages,
        selectedOtherLanguage,
        searchQuery,
        hideGeoBlocked,
        hideFailedChannels,
        failedChannelIds,
      }),
    [
      channels,
      activeTab,
      favoriteIds,
      enabledLanguages,
      selectedOtherLanguage,
      searchQuery,
      hideGeoBlocked,
      hideFailedChannels,
      failedChannelIds,
    ]
  );

  const genreRows = useMemo(
    () =>
      activeTab === 'search' || activeTab === 'favorites'
        ? []
        : groupChannelsByGenre(visibleChannels),
    [activeTab, visibleChannels]
  );

  // Preserve exact category-row tile order for Channel Up/Down & Quick Channel Surf
  const orderedChannelList = useMemo(
    () =>
      genreRows.length > 0
        ? genreRows.flatMap((row) => row.channels)
        : visibleChannels,
    [genreRows, visibleChannels]
  );

  const selectedOtherLanguageLabel = useMemo(() => {
    if (!selectedOtherLanguage) return null;
    return (
      availableLanguages.find((l) => l.code === selectedOtherLanguage)?.name ??
      selectedOtherLanguage.toUpperCase()
    );
  }, [availableLanguages, selectedOtherLanguage]);

  const handleFocusTab = useCallback(
    (tab: NavTabId) => {
      setHighlightedTab(tab);
      if (tabSwitchTimerRef.current !== null) {
        window.clearTimeout(tabSwitchTimerRef.current);
        tabSwitchTimerRef.current = null;
      }
      if (tab === activeTab) return;
      tabSwitchTimerRef.current = window.setTimeout(() => {
        tabSwitchTimerRef.current = null;
        lastBrowseFocusKeyRef.current = null;
        startTransition(() => {
          setActiveTab(tab);
          setActiveRowIndex(0);
          setFocusedChannel(null);
        });
      }, TAB_FOCUS_SETTLE_MS);
    },
    [activeTab, setActiveTab, setFocusedChannel]
  );

  const handleSelectTab = useCallback(
    (tab: NavTabId) => {
      if (tabSwitchTimerRef.current !== null) {
        window.clearTimeout(tabSwitchTimerRef.current);
        tabSwitchTimerRef.current = null;
      }
      setHighlightedTab(tab);
      if (tab !== activeTab) {
        lastBrowseFocusKeyRef.current = null;
        setActiveTab(tab);
        setActiveRowIndex(0);
        setFocusedChannel(null);
      }
      if (tab === 'other-languages') {
        setOtherLangModalOpen(true);
      } else if (tab === 'search') {
        setFocus('kb-A');
      }
    },
    [activeTab, setActiveTab, setFocusedChannel]
  );

  const handleFocusChannel = useCallback(
    (channel: GroupedChannel, rowIndex: number, cardFocusKey?: string) => {
      if (cardFocusKey) {
        lastBrowseFocusKeyRef.current = cardFocusKey;
      }
      setFocusedChannel(channel);
      setActiveRowIndex((prev) => (prev === rowIndex ? prev : rowIndex));
    },
    [setFocusedChannel]
  );

  const handleFocusSingleCard = useCallback(
    (channel: GroupedChannel, cardFocusKey: string) => {
      lastBrowseFocusKeyRef.current = cardFocusKey;
      setFocusedChannel(channel);
    },
    [setFocusedChannel]
  );

  // Restore last watched channel automatically once catalog loads on app launch
  useEffect(() => {
    if (hasAttemptedAutoResumeRef.current) return;
    if (channels.length === 0) return;
    hasAttemptedAutoResumeRef.current = true;

    if (!resumeLastChannelOnLaunch || !lastWatchedChannelId) return;
    if (hideFailedChannels && failedChannelIds.includes(lastWatchedChannelId)) {
      return;
    }

    const match =
      orderedChannelList.find((c) => c.id === lastWatchedChannelId) ??
      channels.find((c) => c.id === lastWatchedChannelId);
    if (!match) return;

    const rowIdx = genreRows.findIndex((row) =>
      row.channels.some((c) => c.id === match.id)
    );
    if (rowIdx >= 0) {
      setActiveRowIndex(rowIdx);
      const row = genreRows[rowIdx];
      if (row) {
        const colIdx = row.channels.findIndex((c) => c.id === match.id);
        lastBrowseFocusKeyRef.current =
          colIdx >= 0 && colIdx <= 5
            ? `card-${row.id}-${match.id}`
            : `genre-row-${row.id}`;
      }
    }
    setFocusedChannel(match);
    setPlayingChannel(match);
  }, [
    channels,
    failedChannelIds,
    genreRows,
    hideFailedChannels,
    lastWatchedChannelId,
    orderedChannelList,
    resumeLastChannelOnLaunch,
    setFocusedChannel,
  ]);

  const handlePlayChannel = useCallback(
    (channel: GroupedChannel, cardFocusKey?: string) => {
      if (cardFocusKey) {
        lastBrowseFocusKeyRef.current = cardFocusKey;
      }
      setLastWatchedChannelId(channel.id);
      setPlayingChannel(channel);
    },
    [setLastWatchedChannelId]
  );

  const handleToggleDevBridge = useCallback(() => {
    setDevBridgeHost((prev) => {
      const next = prev ? null : defaultBridgeHost || '192.168.2.118';
      setStoredDevBridgeHost(next);
      return next;
    });
  }, [defaultBridgeHost]);

  // Vertical virtualization window (+/- 2 rows overscan)
  const maxScrollRow = Math.max(0, genreRows.length - VISIBLE_ROWS);
  const clampedRowScroll = Math.max(0, Math.min(activeRowIndex, maxScrollRow));
  const rowWindowStart = Math.max(0, clampedRowScroll - OVERSCAN_ROWS);
  const rowWindowEnd = Math.min(
    genreRows.length,
    clampedRowScroll + VISIBLE_ROWS + OVERSCAN_ROWS
  );
  const visibleGenreRows = useMemo(
    () => genreRows.slice(rowWindowStart, rowWindowEnd),
    [genreRows, rowWindowStart, rowWindowEnd]
  );

  const lastWatchedChannelName = useMemo(() => {
    if (!lastWatchedChannelId) return null;
    return channels.find((c) => c.id === lastWatchedChannelId)?.name ?? null;
  }, [channels, lastWatchedChannelId]);

  const isSimulatedTizen =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('tizenSim') === '1';
  const showDevRemote =
    (import.meta.env.DEV && (!isTizenRuntime || isSimulatedTizen)) ||
    devRemote.bridgeConnected;
  const avPlayTransparent = Boolean(playingChannel) && isTizenAvPlayAvailable();

  return (
    <FocusContext.Provider value={rootFocusKey}>
      <div
        className="prism-tv-viewport"
        style={avPlayTransparent ? { backgroundColor: 'transparent' } : undefined}
      >
        <main
          ref={rootRef}
          className="prism-tv-stage flex flex-col px-safe-x py-safe-y"
          style={{
            ...(stageTransform ? { transform: stageTransform } : {}),
            ...(avPlayTransparent ? { background: 'transparent' } : {}),
          }}
        >
          {/* Top Floating Glass Nav (kept laid out during playback for instant Back) */}
          <header
            className={`relative z-20 flex items-center justify-between space-x-6 ${
              playingChannel ? 'invisible pointer-events-none opacity-0' : ''
            }`}
          >
            <div className="flex flex-1 items-center space-x-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl overflow-hidden">
                <img src="./logo.svg" alt="Prism logo" width="48" height="48" />
              </div>
              <div>
                <h1 className="text-3xl font-semibold tracking-tight text-prism-text">
                  Prism
                </h1>
                <p className="whitespace-nowrap text-sm text-prism-muted">
                  {isRefreshing
                    ? 'Syncing iptv-org...'
                    : `${visibleChannels.length.toLocaleString()} live channels`}
                </p>
              </div>
            </div>

            <TopNav
              activeTab={highlightedTab}
              selectedOtherLanguageLabel={selectedOtherLanguageLabel}
              settingsOpen={settingsOpen}
              onFocusTab={handleFocusTab}
              onSelectTab={handleSelectTab}
              onOpenSettings={() => setSettingsOpen(true)}
            />

            <div className="flex flex-1 justify-end">
              {showDevRemote && <DevRemoteIndicator remote={devRemote} />}
            </div>
          </header>

          {/* Apple tvOS-style Borderless Editorial Spotlight (isolated subscriber) */}
          <EditorialSpotlight
            activeTab={activeTab}
            selectedOtherLanguageLabel={selectedOtherLanguageLabel}
            hidden={Boolean(playingChannel)}
          />

          {/* Main Content Area (negative horizontal margin gives scale(1.08) tiles bleed room without clipping) */}
          <div
            className={`relative z-10 -mx-6 flex-1 overflow-hidden px-6 pt-3 pb-4 ${
              playingChannel ? 'invisible pointer-events-none opacity-0' : ''
            }`}
          >
            {activeTab === 'search' ? (
              <SearchView
                query={searchQuery}
                results={visibleChannels}
                favoriteSet={favoriteSet}
                onQueryChange={setSearchQuery}
                onFocusChannel={handleFocusSingleCard}
                onSelectChannel={handlePlayChannel}
              />
            ) : activeTab === 'favorites' ? (
              visibleChannels.length === 0 ? (
                <div className="prism-card-plate flex h-80 flex-col items-center justify-center rounded-3xl text-center">
                  <div className="text-3xl font-semibold text-white">
                    No Favorite Channels Yet
                  </div>
                  <p className="mt-2 text-lg text-prism-muted">
                    While watching a channel, press Favorite in the player OSD
                    to pin it here.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-5 gap-7 pt-2">
                  {visibleChannels.slice(0, 15).map((channel) => (
                    <ChannelCard
                      key={channel.id}
                      channel={channel}
                      focusKey={`fav-card-${channel.id}`}
                      isFavorite={true}
                      onFocusChannel={handleFocusSingleCard}
                      onSelectChannel={handlePlayChannel}
                    />
                  ))}
                </div>
              )
            ) : isLoading && genreRows.length === 0 ? (
              <div className="grid grid-cols-5 gap-7 pt-8">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div
                    key={i}
                    className="prism-card-plate h-[180px] w-[320px] animate-pulse rounded-2xl"
                  />
                ))}
              </div>
            ) : genreRows.length === 0 ? (
              <div className="prism-card-plate flex h-80 flex-col items-center justify-center rounded-3xl text-center">
                <div className="text-3xl font-semibold text-white">
                  No Channels Found
                </div>
                <p className="mt-2 text-lg text-prism-muted">
                  Try another language tab or adjust Home presets in Settings.
                </p>
              </div>
            ) : (
              <div
                className="relative h-full w-full"
                style={{
                  transform: `translate3d(0, -${clampedRowScroll * GENRE_ROW_HEIGHT}px, 0)`,
                  transition: 'transform 130ms cubic-bezier(0.22, 1, 0.36, 1)',
                }}
              >
                {visibleGenreRows.map((row, offset) => {
                  const absoluteRowIndex = rowWindowStart + offset;
                  return (
                    <div
                      key={row.id}
                      className="absolute left-0 right-0"
                      style={{ top: `${absoluteRowIndex * GENRE_ROW_HEIGHT}px` }}
                    >
                      <GenreRow
                        genreId={row.id}
                        label={row.label}
                        channels={row.channels}
                        rowIndex={absoluteRowIndex}
                        favoriteSet={favoriteSet}
                        onFocusChannel={handleFocusChannel}
                        onSelectChannel={handlePlayChannel}
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Modals */}
          {otherLangModalOpen && (
            <OtherLanguagesModal
              languages={availableLanguages}
              selectedLanguage={selectedOtherLanguage}
              onSelectLanguage={(code) => {
                setSelectedOtherLanguage(code);
                setActiveRowIndex(0);
              }}
              onClose={() => {
                setOtherLangModalOpen(false);
                setFocus('nav-other-languages');
              }}
            />
          )}

          {settingsOpen && (
            <SettingsModal
              enabledLanguages={enabledLanguages}
              totalChannels={channels.length}
              lastUpdatedAt={lastUpdatedAt}
              isRefreshing={isRefreshing}
              hideGeoBlocked={hideGeoBlocked}
              hideFailedChannels={hideFailedChannels}
              failedChannelCount={failedChannelIds.length}
              resumeLastChannelOnLaunch={resumeLastChannelOnLaunch}
              lastWatchedChannelName={lastWatchedChannelName}
              devBridgeHost={devBridgeHost}
              defaultBridgeHost={defaultBridgeHost}
              bridgeConnected={devRemote.bridgeConnected}
              onToggleLanguagePreset={toggleLanguagePreset}
              onSetAllLanguages={() => setEnabledLanguages([])}
              onToggleHideGeoBlocked={() => setHideGeoBlocked(!hideGeoBlocked)}
              onToggleHideFailedChannels={() =>
                setHideFailedChannels(!hideFailedChannels)
              }
              onResetFailedChannels={resetFailedChannels}
              onToggleResumeLastChannel={() =>
                setResumeLastChannelOnLaunch(!resumeLastChannelOnLaunch)
              }
              onRefreshCatalog={() => void refreshCatalog()}
              onClearCache={() => void clearCache()}
              onToggleDevBridge={handleToggleDevBridge}
              onClose={() => {
                setSettingsOpen(false);
                setFocus('nav-settings');
              }}
            />
          )}

          {playingChannel && (
            <PlayerOverlay
              channel={playingChannel}
              channelList={orderedChannelList}
              isFavorite={favoriteSet.has(playingChannel.id)}
              hideFailedChannels={hideFailedChannels}
              onSelectChannel={(next) => {
                setLastWatchedChannelId(next.id);
                setPlayingChannel(next);
              }}
              onToggleFavorite={toggleFavorite}
              onChannelAllStreamsFailed={markChannelFailed}
              onChannelPlayable={unmarkChannelFailed}
              onClose={() => {
                setPlayingChannel(null);
                restoreBrowseFocus();
              }}
            />
          )}
        </main>
      </div>
    </FocusContext.Provider>
  );
}

export default App;
