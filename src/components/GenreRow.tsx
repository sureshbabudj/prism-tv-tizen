import { memo, useCallback, useMemo, useState } from 'react';
import {
  FocusContext,
  useFocusable,
} from '@noriginmedia/norigin-spatial-navigation';
import type { GenreId, GroupedChannel } from '../types/channel';
import {
  CHANNEL_CARD_HEIGHT,
  CHANNEL_CARD_WIDTH,
  ChannelCard,
} from './ChannelCard';

export const GENRE_ROW_HEIGHT = 276;
const CARD_GAP = 28;
const CARD_STEP = CHANNEL_CARD_WIDTH + CARD_GAP;
const VISIBLE_CARDS = 5;
const OVERSCAN_CARDS = 1;

interface GenreRowProps {
  genreId: GenreId;
  label: string;
  channels: GroupedChannel[];
  rowIndex: number;
  favoriteSet: Set<string>;
  onFocusChannel: (
    channel: GroupedChannel,
    rowIndex: number,
    focusKey: string
  ) => void;
  onSelectChannel: (channel: GroupedChannel, focusKey: string) => void;
}

export const GenreRow = memo(function GenreRow({
  genreId,
  label,
  channels,
  rowIndex,
  favoriteSet,
  onFocusChannel,
  onSelectChannel,
}: GenreRowProps) {
  const [focusedIndex, setFocusedIndex] = useState(0);

  const { ref, focusKey } = useFocusable({
    focusKey: `genre-row-${genreId}`,
    trackChildren: true,
    saveLastFocusedChild: true,
  });

  const maxScrollIndex = Math.max(0, channels.length - VISIBLE_CARDS);
  const scrollIndex = Math.max(0, Math.min(focusedIndex - 1, maxScrollIndex));

  const windowStart = Math.max(0, scrollIndex - OVERSCAN_CARDS);
  const windowEnd = Math.min(
    channels.length,
    scrollIndex + VISIBLE_CARDS + OVERSCAN_CARDS
  );

  const visibleSlice = useMemo(
    () => channels.slice(windowStart, windowEnd),
    [channels, windowStart, windowEnd]
  );

  const handleCardFocus = useCallback(
    (channel: GroupedChannel, cardFocusKey: string, index: number) => {
      setFocusedIndex(index);
      onFocusChannel(channel, rowIndex, cardFocusKey);
    },
    [onFocusChannel, rowIndex]
  );

  return (
    <FocusContext.Provider value={focusKey}>
      <section
        ref={ref}
        style={{ height: `${GENRE_ROW_HEIGHT}px` }}
        className="flex flex-col justify-start"
      >
        <div className="mb-4 flex items-baseline space-x-3">
          <h2 className="text-2xl font-semibold tracking-tight text-white">
            {label}
          </h2>
          <span className="text-sm font-medium text-prism-muted">
            {channels.length}
          </span>
        </div>

        <div
          className="relative w-full overflow-visible pt-2"
          style={{ height: `${CHANNEL_CARD_HEIGHT + 36}px` }}
        >
          <div
            className="relative w-full"
            style={{
              height: `${CHANNEL_CARD_HEIGHT}px`,
              transform: `translate3d(-${scrollIndex * CARD_STEP}px, 0, 0)`,
              transition: 'transform 120ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          >
            {visibleSlice.map((channel, offset) => {
              const absoluteIndex = windowStart + offset;
              return (
                <ChannelCard
                  key={channel.id}
                  channel={channel}
                  focusKey={`card-${genreId}-${channel.id}`}
                  isFavorite={favoriteSet.has(channel.id)}
                  cardIndex={absoluteIndex}
                  leftPx={absoluteIndex * CARD_STEP}
                  onFocusChannel={handleCardFocus}
                  onSelectChannel={onSelectChannel}
                />
              );
            })}
          </div>
        </div>
      </section>
    </FocusContext.Provider>
  );
});
