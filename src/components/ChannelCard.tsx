import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFocusable } from '@noriginmedia/norigin-spatial-navigation';
import type { GroupedChannel } from '../types/channel';

export const CHANNEL_CARD_WIDTH = 320;
export const CHANNEL_CARD_HEIGHT = 180;

const MAX_LOGO_PIXELS = 300_000;
const TARGET_LOGO_MAX_W = 240;
const TARGET_LOGO_MAX_H = 88;
const MAX_COMPACT_CACHE = 80;
const compactLogoCache = new Map<string, string>();
const nonCorsUrls = new Set<string>();

function shrinkOversizedLogo(
  url: string,
  onShrunk: (dataUrl: string) => void
): void {
  const cached = compactLogoCache.get(url);
  if (cached) {
    onShrunk(cached);
    return;
  }
  if (nonCorsUrls.has(url) || typeof document === 'undefined') return;

  const probe = new Image();
  probe.crossOrigin = 'anonymous';
  probe.onload = () => {
    try {
      const nw = probe.naturalWidth;
      const nh = probe.naturalHeight;
      if (!nw || !nh) return;
      const scale = Math.min(TARGET_LOGO_MAX_W / nw, TARGET_LOGO_MAX_H / nh, 1);
      const w = Math.max(1, Math.round(nw * scale));
      const h = Math.max(1, Math.round(nh * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(probe, 0, 0, w, h);
      const dataUrl = canvas.toDataURL('image/png');
      if (compactLogoCache.size >= MAX_COMPACT_CACHE) {
        const oldestKey = compactLogoCache.keys().next().value;
        if (oldestKey) compactLogoCache.delete(oldestKey);
      }
      compactLogoCache.set(url, dataUrl);
      onShrunk(dataUrl);
    } catch {
      nonCorsUrls.add(url);
    }
  };
  probe.onerror = () => {
    nonCorsUrls.add(url);
  };
  probe.src = url;
}

interface ChannelCardProps {
  channel: GroupedChannel;
  focusKey: string;
  isFavorite: boolean;
  cardIndex?: number;
  leftPx?: number;
  onFocusChannel?: (
    channel: GroupedChannel,
    focusKey: string,
    cardIndex: number
  ) => void;
  onSelectChannel: (channel: GroupedChannel, focusKey: string) => void;
}

function getInitials(name: string): string {
  const words = name.trim().split(/\s+/);
  if (words.length >= 2) {
    return `${words[0]?.[0] ?? ''}${words[1]?.[0] ?? ''}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

function formatQualityBadge(bestQuality: GroupedChannel['bestQuality']): string {
  if (bestQuality === '1080p') return '1080p';
  if (bestQuality === '720p') return 'HD';
  return bestQuality;
}

export const ChannelCard = memo(function ChannelCard({
  channel,
  focusKey,
  isFavorite,
  cardIndex = 0,
  leftPx,
  onFocusChannel,
  onSelectChannel,
}: ChannelCardProps) {
  const [logoFailed, setLogoFailed] = useState(false);
  const [compactLogo, setCompactLogo] = useState<string | null>(() =>
    channel.logo ? (compactLogoCache.get(channel.logo) ?? null) : null
  );
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const latestRef = useRef({
    channel,
    focusKey,
    cardIndex,
    onFocusChannel,
    onSelectChannel,
  });
  latestRef.current = {
    channel,
    focusKey,
    cardIndex,
    onFocusChannel,
    onSelectChannel,
  };

  const handleFocus = useCallback(() => {
    const cur = latestRef.current;
    cur.onFocusChannel?.(cur.channel, cur.focusKey, cur.cardIndex);
  }, []);

  const handleSelect = useCallback(() => {
    const cur = latestRef.current;
    cur.onSelectChannel(cur.channel, cur.focusKey);
  }, []);

  const { ref, focused } = useFocusable({
    focusKey,
    onFocus: handleFocus,
    onEnterPress: handleSelect,
  });

  const cardStyle = useMemo(
    () =>
      leftPx !== undefined
        ? {
            width: `${CHANNEL_CARD_WIDTH}px`,
            height: `${CHANNEL_CARD_HEIGHT}px`,
            position: 'absolute' as const,
            left: `${leftPx}px`,
            top: 0,
          }
        : {
            width: `${CHANNEL_CARD_WIDTH}px`,
            height: `${CHANNEL_CARD_HEIGHT}px`,
          },
    [leftPx]
  );

  const logoSrc = compactLogo ?? channel.logo;
  const showLogo = Boolean(logoSrc) && !logoFailed;

  return (
    <div
      ref={ref}
      role="button"
      tabIndex={0}
      style={cardStyle}
      onClick={handleSelect}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleSelect();
        }
      }}
      className={`prism-card-plate group relative flex shrink-0 flex-col justify-between overflow-hidden rounded-2xl p-4 text-left cursor-pointer focus:outline-none ${
        focused ? 'prism-card-focused z-10' : ''
      }`}
    >
      {/* Top Badges Row */}
      <div className="flex w-full items-center justify-between space-x-2">
        {focused ? (
          <span className="inline-flex items-center space-x-1.5 rounded-full bg-black/50 px-2.5 py-1 text-xs font-semibold tracking-wider text-white">
            <span className="h-2 w-2 rounded-full bg-prism-live" />
            <span>LIVE</span>
          </span>
        ) : (
          <span />
        )}

        <div className="flex items-center space-x-1.5">
          {isFavorite && (
            <span
              aria-label="Favorited"
              className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-amber-400/20 text-xs text-amber-300"
            >
              ★
            </span>
          )}
          <span className="rounded-md border border-white/15 bg-black/45 px-2 py-0.5 text-xs font-semibold tracking-wide text-prism-text">
            {formatQualityBadge(channel.bestQuality)}
          </span>
        </div>
      </div>

      {/* Centered Padded Logo / Fallback Monogram */}
      <div className="flex flex-1 items-center justify-center px-6 py-2">
        {showLogo ? (
          <img
            src={logoSrc}
            alt={channel.name}
            decoding="async"
            onLoad={(e) => {
              if (compactLogo || !channel.logo) return;
              const img = e.currentTarget;
              if (img.naturalWidth * img.naturalHeight > MAX_LOGO_PIXELS) {
                shrinkOversizedLogo(channel.logo, (dataUrl) => {
                  if (mountedRef.current) setCompactLogo(dataUrl);
                });
              }
            }}
            onError={() => setLogoFailed(true)}
            className="max-h-16 max-w-[180px] object-contain"
          />
        ) : (
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-xl font-bold tracking-tight text-white">
            {getInitials(channel.name)}
          </div>
        )}
      </div>

      {/* Channel Name & Stream Tier Count */}
      <div className="flex w-full items-baseline justify-between space-x-3">
        <span className="truncate text-lg font-semibold tracking-tight text-white">
          {channel.name}
        </span>
        {channel.streams.length > 1 && (
          <span className="shrink-0 text-xs font-medium text-prism-muted">
            {channel.streams.length} feeds
          </span>
        )}
      </div>
    </div>
  );
});
