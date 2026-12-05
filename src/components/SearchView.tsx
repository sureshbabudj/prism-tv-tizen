import {
  memo,
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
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

const SEARCH_RESULTS_LIMIT = 9;
const SEARCH_DEBOUNCE_MS = 140;

interface VirtualKeyProps {
  label: string;
  onPressKey: (label: string) => void;
}

const VirtualKey = memo(function VirtualKey({
  label,
  onPressKey,
}: VirtualKeyProps) {
  const latestRef = useRef({ label, onPressKey });
  latestRef.current = { label, onPressKey };

  const handlePress = useCallback(() => {
    latestRef.current.onPressKey(latestRef.current.label);
  }, []);

  const { ref, focused } = useFocusable({
    focusKey: `kb-${label}`,
    onEnterPress: handlePress,
  });

  const isWide = label === 'SPACE' || label === 'DEL' || label === 'CLEAR';

  return (
    <button
      ref={ref}
      type="button"
      onClick={handlePress}
      className={`rounded-xl border px-3 py-3 text-base font-semibold cursor-pointer ${
        isWide ? 'col-span-2' : ''
      } ${
        focused
          ? 'border-white bg-white text-black'
          : 'border-white/10 bg-white/10 text-white'
      }`}
    >
      {label === 'SPACE' ? 'Space' : label === 'DEL' ? '⌫' : label}
    </button>
  );
});

export const SearchView = memo(function SearchView({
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

  const [draftQuery, setDraftQuery] = useState(query);
  const debounceTimerRef = useRef<number | null>(null);
  const draftRef = useRef(draftQuery);
  draftRef.current = draftQuery;

  useEffect(() => {
    setDraftQuery(query);
  }, [query]);

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  const displayedResults = useMemo(
    () => results.slice(0, SEARCH_RESULTS_LIMIT),
    [results]
  );

  const commitQuery = useCallback(
    (next: string, immediate = false) => {
      setDraftQuery(next);
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      if (immediate) {
        startTransition(() => onQueryChange(next));
        return;
      }
      debounceTimerRef.current = window.setTimeout(() => {
        debounceTimerRef.current = null;
        startTransition(() => onQueryChange(next));
      }, SEARCH_DEBOUNCE_MS);
    },
    [onQueryChange]
  );

  const handleVirtualKey = useCallback(
    (key: string) => {
      const current = draftRef.current;
      if (key === 'SPACE') {
        commitQuery(`${current} `);
      } else if (key === 'DEL') {
        commitQuery(current.slice(0, -1));
      } else if (key === 'CLEAR') {
        commitQuery('', true);
      } else {
        commitQuery(`${current}${key.toLowerCase()}`);
      }
    },
    [commitQuery]
  );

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
              value={draftQuery}
              onChange={(e) => commitQuery(e.target.value)}
              placeholder="Search channels or genres..."
              className="w-full bg-transparent text-2xl font-medium text-white placeholder-prism-muted focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-7 gap-2">
            {KEYBOARD_ROWS.flat().map((key) => (
              <VirtualKey
                key={key}
                label={key}
                onPressKey={handleVirtualKey}
              />
            ))}
          </div>
        </div>

        {/* Search Results Grid */}
        <div className="col-span-8 flex flex-col">
          <div className="mb-4 flex items-baseline justify-between">
            <h2 className="text-2xl font-semibold text-white">
              {draftQuery.trim()
                ? `Results for "${draftQuery}"`
                : 'Suggested Channels'}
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
});
