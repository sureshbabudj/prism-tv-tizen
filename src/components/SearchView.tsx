import { useMemo } from 'react';
import {
  FocusContext,
  useFocusable,
} from '@noriginmedia/norigin-spatial-navigation';
import type { GroupedChannel } from '../types/channel';
import { ChannelCard } from './ChannelCard';

interface SearchViewProps {
  query: string;
  results: GroupedChannel[];
  favoriteSet: Set<string>;
  onQueryChange: (next: string) => void;
  onSelectChannel: (channel: GroupedChannel, focusKey: string) => void;
  onFocusChannel: (channel: GroupedChannel, focusKey: string) => void;
}

const KEYBOARD_ROWS = [
  ['A', 'B', 'C', 'D', 'E', 'F', 'G'],
  ['H', 'I', 'J', 'K', 'L', 'M', 'N'],
  ['O', 'P', 'Q', 'R', 'S', 'T', 'U'],
  ['V', 'W', 'X', 'Y', 'Z', '0', '1'],
  ['2', '3', '4', '5', '6', '7', '8'],
  ['9', 'SPACE', 'DEL', 'CLEAR'],
] as const;

interface VirtualKeyProps {
  label: string;
  onPress: () => void;
}

function VirtualKey({ label, onPress }: VirtualKeyProps) {
  const { ref, focused } = useFocusable({
    focusKey: `kb-${label}`,
    onEnterPress: onPress,
  });

  const isWide = label === 'SPACE' || label === 'DEL' || label === 'CLEAR';

  return (
    <button
      ref={ref}
      type="button"
      onClick={onPress}
      className={`rounded-xl border px-3 py-3 text-base font-semibold transition-transform duration-150 cursor-pointer ${
        isWide ? 'col-span-2' : ''
      } ${
        focused
          ? 'scale-105 border-white bg-white text-black'
          : 'border-white/10 bg-white/10 text-white'
      }`}
    >
      {label === 'SPACE' ? 'Space' : label === 'DEL' ? '⌫' : label}
    </button>
  );
}

export function SearchView({
  query,
  results,
  favoriteSet,
  onQueryChange,
  onSelectChannel,
  onFocusChannel,
}: SearchViewProps) {
  const { ref, focusKey } = useFocusable({
    focusKey: 'search-view',
    trackChildren: true,
    saveLastFocusedChild: true,
  });

  const displayedResults = useMemo(() => results.slice(0, 12), [results]);

  const handleVirtualKey = (key: string) => {
    if (key === 'SPACE') {
      onQueryChange(`${query} `);
    } else if (key === 'DEL') {
      onQueryChange(query.slice(0, -1));
    } else if (key === 'CLEAR') {
      onQueryChange('');
    } else {
      onQueryChange(`${query}${key.toLowerCase()}`);
    }
  };

  return (
    <FocusContext.Provider value={focusKey}>
      <div ref={ref} className="grid grid-cols-12 gap-10 pt-2">
        {/* D-Pad On-Screen Keyboard */}
        <div className="col-span-4 flex flex-col space-y-5">
          <div className="prism-glass-bar rounded-2xl px-5 py-4">
            <label htmlFor="prism-search-input" className="sr-only">
              Search channels
            </label>
            <input
              id="prism-search-input"
              type="text"
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              placeholder="Search channels or genres..."
              className="w-full bg-transparent text-2xl font-medium text-white placeholder-prism-muted focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-7 gap-2">
            {KEYBOARD_ROWS.flat().map((key) => (
              <VirtualKey
                key={key}
                label={key}
                onPress={() => handleVirtualKey(key)}
              />
            ))}
          </div>
        </div>

        {/* Search Results Grid */}
        <div className="col-span-8 flex flex-col">
          <div className="mb-4 flex items-baseline justify-between">
            <h2 className="text-2xl font-semibold text-white">
              {query.trim() ? `Results for "${query}"` : 'Suggested Channels'}
            </h2>
            <span className="text-sm text-prism-muted">
              Showing {displayedResults.length} of {results.length}
            </span>
          </div>

          {displayedResults.length === 0 ? (
            <div className="prism-card-plate flex h-64 items-center justify-center rounded-2xl text-xl text-prism-muted">
              No matching channels found.
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-6">
              {displayedResults.map((channel) => (
                <ChannelCard
                  key={channel.id}
                  channel={channel}
                  focusKey={`search-card-${channel.id}`}
                  isFavorite={favoriteSet.has(channel.id)}
                  onFocusChannel={onFocusChannel}
                  onSelectChannel={onSelectChannel}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </FocusContext.Provider>
  );
}
