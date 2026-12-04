import { useEffect } from 'react';
import {
  FocusContext,
  setFocus,
  useFocusable,
} from '@noriginmedia/norigin-spatial-navigation';
import type { GroupedChannel } from '../types/channel';

interface ChannelDetailModalProps {
  channel: GroupedChannel;
  isFavorite: boolean;
  onToggleFavorite: (channelId: string) => void;
  onPlayChannel: (channel: GroupedChannel, streamIndex: number) => void;
  onClose: () => void;
}

export function ChannelDetailModal({
  channel,
  isFavorite,
  onToggleFavorite,
  onPlayChannel,
  onClose,
}: ChannelDetailModalProps) {
  const { ref, focusKey } = useFocusable({
    focusKey: 'channel-detail-modal',
    trackChildren: true,
    isFocusBoundary: true,
    focusBoundaryDirections: ['up', 'down', 'left', 'right'],
    saveLastFocusedChild: true,
  });

  useEffect(() => {
    setFocus('detail-play-btn');
  }, []);

  const { ref: playRef, focused: playFocused } = useFocusable({
    focusKey: 'detail-play-btn',
    onEnterPress: () => onPlayChannel(channel, 0),
  });

  const { ref: favRef, focused: favFocused } = useFocusable({
    focusKey: 'detail-fav-btn',
    onEnterPress: () => onToggleFavorite(channel.id),
  });

  const { ref: closeRef, focused: closeFocused } = useFocusable({
    focusKey: 'detail-close-btn',
    onEnterPress: onClose,
  });

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={channel.name}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-12"
    >
      <FocusContext.Provider value={focusKey}>
        <div
          ref={ref}
          className="prism-glass-bar flex w-[840px] flex-col space-y-6 rounded-3xl p-8"
        >
          <div className="flex items-center justify-between space-x-6">
            <div className="flex items-center space-x-5">
              {channel.logo && (
                <div className="flex h-20 w-32 items-center justify-center rounded-2xl bg-black/40 p-3">
                  <img
                    src={channel.logo}
                    alt={channel.name}
                    className="max-h-14 max-w-28 object-contain"
                  />
                </div>
              )}
              <div>
                <h2 className="text-3xl font-bold text-white">
                  {channel.name}
                </h2>
                <p className="mt-1 text-base text-prism-muted">
                  {channel.primaryGenre.toUpperCase()} ·{' '}
                  {channel.languages.join(', ').toUpperCase() || 'GLOBAL'} · Best:{' '}
                  {channel.bestQuality}
                </p>
              </div>
            </div>

            <button
              ref={closeRef}
              type="button"
              onClick={onClose}
              className={`rounded-full px-5 py-2 text-base font-semibold transition-transform duration-150 cursor-pointer ${
                closeFocused
                  ? 'scale-105 bg-white text-black'
                  : 'bg-white/10 text-white'
              }`}
            >
              Close
            </button>
          </div>

          <div className="flex flex-wrap -mr-2 -mb-2 [&>span]:mr-2 [&>span]:mb-2">
            {channel.streams.map((stream, index) => (
              <span
                key={`${stream.url}-${index}`}
                className="rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-sm font-medium text-prism-text"
              >
                Tier {index + 1}: {stream.quality}
              </span>
            ))}
          </div>

          <div className="flex items-center space-x-4">
            <button
              ref={playRef}
              type="button"
              onClick={() => onPlayChannel(channel, 0)}
              className={`rounded-full px-7 py-3 text-lg font-semibold transition-transform duration-150 cursor-pointer ${
                playFocused
                  ? 'scale-105 bg-white text-black'
                  : 'bg-blue-600 text-white'
              }`}
            >
              Watch Live ({channel.bestQuality})
            </button>

            <button
              ref={favRef}
              type="button"
              onClick={() => onToggleFavorite(channel.id)}
              className={`rounded-full px-6 py-3 text-lg font-semibold transition-transform duration-150 cursor-pointer ${
                favFocused
                  ? 'scale-105 bg-white text-black'
                  : 'bg-white/10 text-white'
              }`}
            >
              {isFavorite ? '★ Favorited' : '☆ Add to Favorites'}
            </button>
          </div>
        </div>
      </FocusContext.Provider>
    </div>
  );
}
