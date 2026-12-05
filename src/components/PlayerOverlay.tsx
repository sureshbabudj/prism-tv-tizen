import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FocusContext,
  setFocus,
  useFocusable,
} from '@noriginmedia/norigin-spatial-navigation';
import { useTizenKeys } from '../hooks/useTizenKeys';
import {
  getNextFailoverIndex,
  selectPreferredStreamIndex,
  type PlayerAdapter,
  type PlayerStatus,
} from '../player/PlayerAdapter';
import {
  createPlayerEngine,
  isTizenAvPlayAvailable,
} from '../player/createPlayerEngine';
import type { GroupedChannel } from '../types/channel';

interface PlayerOverlayProps {
  channel: GroupedChannel;
  channelList: GroupedChannel[];
  isFavorite: boolean;
  hideFailedChannels?: boolean;
  onSelectChannel: (channel: GroupedChannel) => void;
  onToggleFavorite: (channelId: string) => void;
  onChannelAllStreamsFailed?: (channelId: string) => void;
  onChannelPlayable?: (channelId: string) => void;
  onClose: () => void;
}

interface OsdButtonProps {
  focusKey: string;
  label: string;
  active?: boolean;
  onPress: () => void;
}

function OsdButton({ focusKey, label, active = false, onPress }: OsdButtonProps) {
  const { ref, focused } = useFocusable({
    focusKey,
    onEnterPress: onPress,
  });

  return (
    <button
      ref={ref}
      type="button"
      onClick={onPress}
      className={`shrink-0 whitespace-nowrap rounded-full border px-4 py-2 text-base font-semibold transition-transform duration-150 cursor-pointer ${
        focused
          ? 'scale-105 border-white bg-white text-black'
          : active
            ? 'border-blue-400 bg-blue-500/30 text-white'
            : 'border-white/15 bg-white/10 text-prism-text'
      }`}
    >
      {label}
    </button>
  );
}

interface SurfChannelChipProps {
  channel: GroupedChannel;
  isCurrent: boolean;
  onSelect: (channel: GroupedChannel) => void;
}

function SurfChannelChip({
  channel,
  isCurrent,
  onSelect,
}: SurfChannelChipProps) {
  const { ref, focused } = useFocusable({
    focusKey: `surf-${channel.id}`,
    onEnterPress: () => onSelect(channel),
  });

  return (
    <div
      ref={ref}
      role="button"
      tabIndex={0}
      onClick={() => onSelect(channel)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(channel);
        }
      }}
      className={`flex w-64 shrink-0 items-center space-x-3 rounded-2xl border px-4 py-3 text-left transition-transform duration-150 cursor-pointer ${
        focused
          ? 'scale-105 border-white bg-white text-black'
          : isCurrent
            ? 'border-blue-400 bg-blue-500/20 text-white'
            : 'border-white/10 bg-white/5 text-prism-text'
      }`}
    >
      <div className="min-w-0 flex-1">
        <div className="truncate text-lg font-bold tracking-tight">
          {channel.name}
        </div>
        <div
          className={`mt-0.5 text-sm font-medium ${
            focused ? 'text-black/75' : 'text-prism-muted'
          }`}
        >
          {channel.bestQuality} · {channel.primaryGenre}
        </div>
      </div>
    </div>
  );
}

export function PlayerOverlay({
  channel,
  channelList,
  isFavorite,
  hideFailedChannels = true,
  onSelectChannel,
  onToggleFavorite,
  onChannelAllStreamsFailed,
  onChannelPlayable,
  onClose,
}: PlayerOverlayProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const engineRef = useRef<PlayerAdapter | null>(null);
  const failedIndicesRef = useRef<Set<number>>(new Set());
  const osdHideTimerRef = useRef<number | null>(null);
  const channelIdRef = useRef(channel.id);
  const channelStreamsRef = useRef(channel.streams);
  const onFailedRef = useRef(onChannelAllStreamsFailed);
  const onPlayableRef = useRef(onChannelPlayable);
  channelIdRef.current = channel.id;
  channelStreamsRef.current = channel.streams;
  onFailedRef.current = onChannelAllStreamsFailed;
  onPlayableRef.current = onChannelPlayable;

  const [streamIndex, setStreamIndex] = useState<number>(() =>
    selectPreferredStreamIndex(channel.streams)
  );
  const [autoMode, setAutoMode] = useState<boolean>(true);
  const [status, setStatus] = useState<PlayerStatus>('loading');
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [allFailed, setAllFailed] = useState<boolean>(false);
  const [osdVisible, setOsdVisible] = useState<boolean>(true);

  const useHardwareAvPlay = isTizenAvPlayAvailable();

  const { ref, focusKey } = useFocusable({
    focusKey: 'player-overlay',
    trackChildren: true,
    isFocusBoundary: true,
    focusBoundaryDirections: ['up', 'down', 'left', 'right'],
    saveLastFocusedChild: true,
  });

  const revealOsd = useCallback(() => {
    setOsdVisible(true);
    if (osdHideTimerRef.current !== null) {
      window.clearTimeout(osdHideTimerRef.current);
    }
    osdHideTimerRef.current = window.setTimeout(() => {
      setOsdVisible(false);
    }, 5000);
  }, []);

  // Reset to highest <= 1080p stream whenever channel changes
  useEffect(() => {
    failedIndicesRef.current = new Set();
    setAllFailed(false);
    setErrorBanner(null);
    setAutoMode(true);
    setStreamIndex(selectPreferredStreamIndex(channel.streams));
    revealOsd();
  }, [channel, revealOsd]);

  // Initialize playback engine once on mount and destroy cleanly on unmount
  useEffect(() => {
    const engine = createPlayerEngine(videoRef.current);
    engineRef.current = engine;

    const unsubStatus = engine.onStatusChange((nextStatus) => {
      setStatus(nextStatus);
      if (nextStatus === 'playing') {
        setErrorBanner(null);
        setAllFailed(false);
        onPlayableRef.current?.(channelIdRef.current);
      }
    });

    const unsubError = engine.onError((msg) => {
      const streams = channelStreamsRef.current;
      setStreamIndex((currentIdx) => {
        failedIndicesRef.current.add(currentIdx);
        const nextIdx = getNextFailoverIndex(
          streams,
          currentIdx,
          failedIndicesRef.current
        );
        if (nextIdx !== null) {
          const nextQuality = streams[nextIdx]?.quality ?? 'next tier';
          setErrorBanner(
            `Feed unavailable (${msg}) — switching to ${nextQuality}...`
          );
          revealOsd();
          return nextIdx;
        }
        setAllFailed(true);
        setErrorBanner(`All streams failed (${msg})`);
        setOsdVisible(true);
        onFailedRef.current?.(channelIdRef.current);
        return currentIdx;
      });
    });

    return () => {
      if (osdHideTimerRef.current !== null) {
        window.clearTimeout(osdHideTimerRef.current);
      }
      unsubStatus();
      unsubError();
      engine.destroy({ deferTeardown: true });
      engineRef.current = null;
    };
  }, [revealOsd]);

  // Load selected stream URL whenever channel or streamIndex changes
  useEffect(() => {
    const targetStream = channel.streams[streamIndex];
    if (!targetStream || !engineRef.current) return;
    setAllFailed(false);
    void engineRef.current.load(targetStream.url);
  }, [channel, streamIndex]);

  useEffect(() => {
    if (osdVisible) {
      setFocus('player-play-pause');
    }
  }, [osdVisible]);

  const stepChannel = useCallback(
    (delta: 1 | -1) => {
      if (channelList.length <= 1) return;
      const idx = channelList.findIndex((c) => c.id === channel.id);
      const nextIdx =
        idx === -1
          ? 0
          : (idx + delta + channelList.length) % channelList.length;
      const nextChannel = channelList[nextIdx];
      if (nextChannel) {
        onSelectChannel(nextChannel);
      }
    },
    [channel.id, channelList, onSelectChannel]
  );

  const togglePlayPause = useCallback(() => {
    if (!engineRef.current) return;
    if (status === 'paused') {
      engineRef.current.play();
    } else {
      engineRef.current.pause();
    }
    revealOsd();
  }, [revealOsd, status]);

  useTizenKeys({
    onBack: onClose,
    onPlayPause: togglePlayPause,
    onStop: onClose,
    onChannelUp: () => stepChannel(1),
    onChannelDown: () => stepChannel(-1),
  });

  // Reveal OSD on Up/Down/Enter when hidden
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        !osdVisible &&
        (e.key === 'ArrowUp' ||
          e.key === 'ArrowDown' ||
          e.key === 'Enter' ||
          e.keyCode === 38 ||
          e.keyCode === 40 ||
          e.keyCode === 13)
      ) {
        e.preventDefault();
        e.stopPropagation();
        revealOsd();
      } else if (osdVisible) {
        revealOsd();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [osdVisible, revealOsd]);

  const activeStream = channel.streams[streamIndex] ?? channel.streams[0];

  const surfChannels = useMemo(() => {
    if (channelList.length === 0) return [channel];
    const idx = Math.max(
      0,
      channelList.findIndex((c) => c.id === channel.id)
    );
    const start = Math.max(0, idx - 2);
    return channelList.slice(start, start + 7);
  }, [channel, channelList]);

  const handleSelectQuality = (index: number, isAuto = false) => {
    failedIndicesRef.current.clear();
    setAllFailed(false);
    setErrorBanner(null);
    setAutoMode(isAuto);
    setStreamIndex(index);
    revealOsd();
  };

  const handleRetry = () => {
    failedIndicesRef.current.clear();
    setAllFailed(false);
    setErrorBanner(null);
    const preferred = selectPreferredStreamIndex(channel.streams);
    setStreamIndex(preferred);
    const target = channel.streams[preferred];
    if (target && engineRef.current) {
      void engineRef.current.load(target.url);
    }
    revealOsd();
  };

  return (
    <div
      className={`fixed inset-0 z-40 flex flex-col justify-between ${
        useHardwareAvPlay ? 'bg-transparent' : 'bg-black'
      }`}
      onMouseMove={revealOsd}
      onClick={() => {
        if (!osdVisible) revealOsd();
      }}
    >
      {/* Web / Simulator Video Surface */}
      {!useHardwareAvPlay && (
        <video
          ref={videoRef}
          playsInline
          autoPlay
          className="h-full w-full object-contain bg-black"
        />
      )}

      {/* Loading / Error Center Indicator */}
      {(status === 'loading' || status === 'buffering' || allFailed) && (
        <div className="pointer-events-none fixed inset-0 flex items-center justify-center">
          <div className="pointer-events-auto flex max-w-xl flex-col items-center space-y-3 rounded-3xl border border-white/15 bg-[#14161e]/95 px-8 py-6 text-center">
            {allFailed ? (
              <>
                <div className="text-2xl font-bold text-white">
                  Unable to Play {channel.name}
                </div>
                <p className="text-sm text-prism-muted">
                  {errorBanner ?? 'All available stream feeds failed to load.'}
                </p>
                {hideFailedChannels && (
                  <p className="text-xs text-blue-300">
                    Hidden from guide automatically (Settings can restore hidden channels).
                  </p>
                )}
              </>
            ) : (
              <>
                <div className="h-8 w-8 animate-spin rounded-full border-2 border-white/25 border-t-white" />
                <div className="text-lg font-semibold text-white">
                  {status === 'buffering' ? 'Buffering' : 'Tuning'}{' '}
                  {channel.name} ({activeStream?.quality ?? 'Auto'})
                </div>
                {errorBanner && (
                  <p className="text-sm text-amber-300">{errorBanner}</p>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* Translucent Glass OSD + Quality Switcher + Quick Channel Surf Dock */}
      <FocusContext.Provider value={focusKey}>
        <div
          ref={ref}
          className={`pointer-events-auto fixed inset-x-0 bottom-0 z-50 px-safe-x pb-safe-y transition-opacity duration-200 ${
            osdVisible || allFailed
              ? 'opacity-100'
              : 'pointer-events-none opacity-0'
          }`}
        >
          <div className="prism-glass-bar flex flex-col space-y-5 rounded-3xl p-6">
            {/* Top Row: Channel Metadata & Primary Controls */}
            <div className="flex items-center justify-between space-x-6">
              <div className="min-w-0">
                <div className="flex items-center space-x-3">
                  <span className="inline-flex items-center space-x-1.5 rounded-full bg-red-500/25 px-2.5 py-0.5 text-xs font-semibold tracking-wider text-red-300">
                    <span className="h-2 w-2 rounded-full bg-prism-live animate-pulse" />
                    <span>LIVE</span>
                  </span>
                  <span className="text-xs font-semibold uppercase tracking-wider text-blue-300">
                    {channel.primaryGenre}
                  </span>
                  <span className="rounded bg-white/10 px-2 py-0.5 text-xs font-semibold text-white">
                    Playing: {activeStream?.quality ?? 'SD'}
                  </span>
                  {errorBanner && !allFailed && (
                    <span className="text-xs text-amber-300">
                      {errorBanner}
                    </span>
                  )}
                </div>
                <h2 className="mt-1 truncate text-3xl font-bold text-white">
                  {channel.name}
                </h2>
              </div>

              <div className="flex shrink-0 items-center space-x-2.5">
                <OsdButton
                  focusKey="player-play-pause"
                  label={status === 'paused' ? 'Play' : 'Pause'}
                  onPress={togglePlayPause}
                />
                <OsdButton
                  focusKey="player-favorite"
                  label={isFavorite ? '★ Favorited' : '☆ Favorite'}
                  active={isFavorite}
                  onPress={() => onToggleFavorite(channel.id)}
                />
                {allFailed && (
                  <OsdButton
                    focusKey="player-retry"
                    label="Retry"
                    active={true}
                    onPress={handleRetry}
                  />
                )}
                <OsdButton
                  focusKey="player-back"
                  label="Back"
                  onPress={onClose}
                />
              </div>
            </div>

            {/* Quality Selector Row (Best <= 1080p + available lower tiers) */}
            <div className="flex items-center space-x-3">
              <span className="text-sm font-semibold uppercase tracking-wider text-prism-muted">
                Quality
              </span>
              <div className="flex flex-wrap items-center -mr-2 -mb-2 [&>button]:mr-2 [&>button]:mb-2">
                <OsdButton
                  focusKey="player-quality-auto"
                  label={`Auto (${
                    channel.streams[selectPreferredStreamIndex(channel.streams)]
                      ?.quality ?? 'Best'
                  })`}
                  active={autoMode}
                  onPress={() =>
                    handleSelectQuality(
                      selectPreferredStreamIndex(channel.streams),
                      true
                    )
                  }
                />
                {channel.streams.map((stream, index) => (
                  <OsdButton
                    key={`${stream.url}-${index}`}
                    focusKey={`player-quality-${index}`}
                    label={
                      channel.streams.filter(
                        (s) => s.quality === stream.quality
                      ).length > 1
                        ? `${stream.quality} #${index + 1}`
                        : stream.quality
                    }
                    active={!autoMode && streamIndex === index}
                    onPress={() => handleSelectQuality(index, false)}
                  />
                ))}
              </div>
            </div>

            {/* Quick Channel Surf Strip */}
            <div className="flex flex-col space-y-2">
              <span className="text-sm font-semibold uppercase tracking-wider text-prism-muted">
                Quick Channel Surf
              </span>
              <div className="flex items-center space-x-3 overflow-hidden">
                {surfChannels.map((ch) => (
                  <SurfChannelChip
                    key={ch.id}
                    channel={ch}
                    isCurrent={ch.id === channel.id}
                    onSelect={(next) => {
                      onSelectChannel(next);
                      revealOsd();
                    }}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </FocusContext.Provider>
    </div>
  );
}
