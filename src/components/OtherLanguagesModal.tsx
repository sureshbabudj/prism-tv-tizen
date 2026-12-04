import { useEffect, useMemo, useState } from 'react';
import {
  FocusContext,
  setFocus,
  useFocusable,
} from '@noriginmedia/norigin-spatial-navigation';
import type { LanguageSummary } from '../types/channel';

interface OtherLanguagesModalProps {
  languages: LanguageSummary[];
  selectedLanguage: string | null;
  onSelectLanguage: (code: string | null) => void;
  onClose: () => void;
}

const LETTER_ROWS = [
  ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N'],
  ['O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z', 'DEL', 'CLEAR'],
] as const;

const PAGE_SIZE = 16;

export function filterOtherLanguages(
  languages: LanguageSummary[],
  query: string
): LanguageSummary[] {
  const other = languages.filter(
    (lang) => lang.code !== 'tam' && lang.code !== 'eng'
  );
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) return other;
  return other.filter(
    (lang) =>
      lang.name.toLowerCase().includes(trimmed) ||
      lang.code.toLowerCase().includes(trimmed)
  );
}

interface LanguagePillProps {
  focusKey: string;
  label: string;
  count?: number;
  isSelected: boolean;
  isTopRow: boolean;
  upTargetFocusKey: string;
  onSelect: () => void;
}

function LanguagePill({
  focusKey,
  label,
  count,
  isSelected,
  isTopRow,
  upTargetFocusKey,
  onSelect,
}: LanguagePillProps) {
  const { ref, focused } = useFocusable({
    focusKey,
    onEnterPress: onSelect,
    onArrowPress: (direction) => {
      if (isTopRow && direction === 'up') {
        setFocus(upTargetFocusKey);
        return false;
      }
      return true;
    },
  });

  return (
    <div
      ref={ref}
      role="button"
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect();
        }
      }}
      className={`flex items-center justify-between space-x-3 rounded-xl border px-4 py-3 text-left transition-transform duration-150 cursor-pointer ${
        focused
          ? 'scale-105 border-white bg-white text-black'
          : isSelected
            ? 'border-blue-400/70 bg-blue-500/20 text-white'
            : 'border-white/10 bg-white/5 text-prism-text'
      }`}
    >
      <span className="truncate text-base font-semibold">{label}</span>
      {count !== undefined && (
        <span
          className={`shrink-0 text-xs font-medium ${
            focused ? 'text-black/70' : 'text-prism-muted'
          }`}
        >
          {count}
        </span>
      )}
    </div>
  );
}

interface FilterKeyButtonProps {
  token: string;
  rowIndex: number;
  upTargetFocusKey: string;
  downTargetFocusKey: string;
  onPress: () => void;
}

function FilterKeyButton({
  token,
  rowIndex,
  upTargetFocusKey,
  downTargetFocusKey,
  onPress,
}: FilterKeyButtonProps) {
  const { ref, focused } = useFocusable({
    focusKey: `lang-key-${token}`,
    onEnterPress: onPress,
    onArrowPress: (direction) => {
      if (rowIndex === 0 && direction === 'up') {
        setFocus(upTargetFocusKey);
        return false;
      }
      if (rowIndex === 1 && direction === 'down') {
        setFocus(downTargetFocusKey);
        return false;
      }
      return true;
    },
  });

  const display = token === 'DEL' ? '⌫' : token === 'CLEAR' ? 'Clear' : token;

  return (
    <button
      ref={ref}
      type="button"
      onClick={onPress}
      className={`rounded-lg border py-2 text-center text-sm font-semibold transition-transform duration-150 cursor-pointer ${
        focused
          ? 'scale-105 border-white bg-white text-black'
          : 'border-white/10 bg-white/10 text-white'
      }`}
    >
      {display}
    </button>
  );
}

export function OtherLanguagesModal({
  languages,
  selectedLanguage,
  onSelectLanguage,
  onClose,
}: OtherLanguagesModalProps) {
  const [page, setPage] = useState(0);
  const [query, setQuery] = useState('');

  const { ref, focusKey } = useFocusable({
    focusKey: 'other-languages-modal',
    trackChildren: true,
    isFocusBoundary: true,
    focusBoundaryDirections: ['up', 'down', 'left', 'right'],
    saveLastFocusedChild: true,
  });

  const filteredLanguages = useMemo(
    () => filterOtherLanguages(languages, query),
    [languages, query]
  );

  const totalPages = Math.max(
    1,
    Math.ceil(filteredLanguages.length / PAGE_SIZE)
  );
  const safePage = Math.min(page, totalPages - 1);
  const pagedLanguages = useMemo(
    () =>
      filteredLanguages.slice(
        safePage * PAGE_SIZE,
        (safePage + 1) * PAGE_SIZE
      ),
    [filteredLanguages, safePage]
  );

  const firstGridFocusKey = pagedLanguages[0]
    ? `lang-opt-${pagedLanguages[0].code}`
    : 'lang-key-CLEAR';

  const topBarDefaultFocusKey =
    safePage < totalPages - 1
      ? 'lang-modal-next'
      : safePage > 0
        ? 'lang-modal-prev'
        : 'lang-modal-close';

  useEffect(() => {
    setFocus('lang-key-A');
  }, []);

  const handleHeaderDown = (direction: string) => {
    if (direction === 'down') {
      setFocus('lang-key-A');
      return false;
    }
    return true;
  };

  const { ref: allRef, focused: allFocused } = useFocusable({
    focusKey: 'lang-all-other',
    onEnterPress: () => {
      onSelectLanguage(null);
      onClose();
    },
    onArrowPress: handleHeaderDown,
  });

  const goPrevPage = () => {
    const prevPage = Math.max(0, safePage - 1);
    setPage(prevPage);
    if (prevPage === 0) {
      setFocus(totalPages > 1 ? 'lang-modal-next' : 'lang-modal-close');
    }
  };

  const goNextPage = () => {
    const nextPage = Math.min(totalPages - 1, safePage + 1);
    setPage(nextPage);
    if (nextPage >= totalPages - 1) {
      setFocus('lang-modal-prev');
    }
  };

  const { ref: prevRef, focused: prevFocused } = useFocusable({
    focusKey: 'lang-modal-prev',
    focusable: safePage > 0,
    onEnterPress: goPrevPage,
    onArrowPress: handleHeaderDown,
  });

  const { ref: nextRef, focused: nextFocused } = useFocusable({
    focusKey: 'lang-modal-next',
    focusable: safePage < totalPages - 1,
    onEnterPress: goNextPage,
    onArrowPress: handleHeaderDown,
  });

  const { ref: closeRef, focused: closeFocused } = useFocusable({
    focusKey: 'lang-modal-close',
    onEnterPress: onClose,
    onArrowPress: handleHeaderDown,
  });

  const handleQueryChange = (nextQuery: string) => {
    setQuery(nextQuery);
    setPage(0);
  };

  const handleFilterKey = (token: string) => {
    if (token === 'DEL') {
      handleQueryChange(query.slice(0, -1));
    } else if (token === 'CLEAR') {
      handleQueryChange('');
    } else {
      handleQueryChange(`${query}${token.toLowerCase()}`);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Other Languages"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-12"
    >
      <FocusContext.Provider value={focusKey}>
        <div
          ref={ref}
          className="prism-glass-bar flex w-[1240px] flex-col space-y-5 rounded-3xl p-8"
        >
          {/* Modal Header & Pagination Controls */}
          <div className="flex items-center justify-between space-x-4">
            <div>
              <h2 className="text-3xl font-bold tracking-tight text-white">
                Other Languages
              </h2>
              <p className="mt-1 text-base text-prism-muted">
                {filteredLanguages.length} matching{' '}
                {filteredLanguages.length === 1 ? 'language' : 'languages'}
              </p>
            </div>

            <div className="flex items-center space-x-3">
              <button
                ref={allRef}
                type="button"
                onClick={() => {
                  onSelectLanguage(null);
                  onClose();
                }}
                className={`rounded-full px-5 py-2 text-sm font-semibold transition-transform duration-150 cursor-pointer ${
                  allFocused
                    ? 'scale-105 bg-white text-black'
                    : selectedLanguage === null
                      ? 'bg-blue-500/30 text-white ring-1 ring-blue-400/70'
                      : 'bg-white/10 text-white'
                }`}
              >
                All Other Languages
              </button>

              <button
                ref={prevRef}
                type="button"
                disabled={safePage === 0}
                onClick={goPrevPage}
                className={`rounded-full px-4 py-2 text-sm font-semibold transition-transform duration-150 ${
                  safePage === 0
                    ? 'cursor-not-allowed bg-white/5 text-white/30'
                    : prevFocused
                      ? 'scale-105 bg-white text-black'
                      : 'bg-white/10 text-white'
                }`}
              >
                Prev
              </button>
              <span className="text-sm text-prism-muted">
                {safePage + 1} / {totalPages}
              </span>
              <button
                ref={nextRef}
                type="button"
                disabled={safePage >= totalPages - 1}
                onClick={goNextPage}
                className={`rounded-full px-4 py-2 text-sm font-semibold transition-transform duration-150 ${
                  safePage >= totalPages - 1
                    ? 'cursor-not-allowed bg-white/5 text-white/30'
                    : nextFocused
                      ? 'scale-105 bg-white text-black'
                      : 'bg-white/10 text-white'
                }`}
              >
                Next
              </button>
              <button
                ref={closeRef}
                type="button"
                onClick={onClose}
                className={`ml-2 rounded-full px-5 py-2 text-base font-semibold transition-transform duration-150 cursor-pointer ${
                  closeFocused
                    ? 'scale-105 bg-white text-black'
                    : 'bg-white/10 text-white'
                }`}
              >
                Close
              </button>
            </div>
          </div>

          {/* Search Input + D-Pad Quick Letter Filter */}
          <div className="flex flex-col space-y-2.5 rounded-2xl border border-white/10 bg-white/[0.04] p-4">
            <div className="flex items-center space-x-3 px-1">
              <svg
                viewBox="0 0 24 24"
                className="h-5 w-5 shrink-0 text-prism-muted"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
              >
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <input
                type="text"
                value={query}
                onChange={(e) => handleQueryChange(e.target.value)}
                placeholder="Type or tap letters below to filter languages (e.g. Hindi, German, hin)..."
                className="w-full bg-transparent text-lg font-medium text-white placeholder-prism-muted focus:outline-none"
              />
            </div>

            <div className="flex flex-col space-y-1.5">
              {LETTER_ROWS.map((row, rowIndex) => (
                <div
                  key={rowIndex}
                  className="grid gap-1.5"
                  style={{ gridTemplateColumns: 'repeat(14, minmax(0, 1fr))' }}
                >
                  {row.map((token) => (
                    <FilterKeyButton
                      key={token}
                      token={token}
                      rowIndex={rowIndex}
                      upTargetFocusKey={topBarDefaultFocusKey}
                      downTargetFocusKey={firstGridFocusKey}
                      onPress={() => handleFilterKey(token)}
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>

          {/* Filtered Language Grid */}
          {pagedLanguages.length === 0 ? (
            <div className="flex h-56 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.02] text-lg text-prism-muted">
              No languages match &ldquo;{query}&rdquo; — select Clear to reset.
            </div>
          ) : (
            <div className="grid grid-cols-4 gap-3.5">
              {pagedLanguages.map((lang, index) => (
                <LanguagePill
                  key={lang.code}
                  focusKey={`lang-opt-${lang.code}`}
                  label={lang.name}
                  count={lang.channelCount}
                  isSelected={selectedLanguage === lang.code}
                  isTopRow={index < 4}
                  upTargetFocusKey="lang-key-O"
                  onSelect={() => {
                    onSelectLanguage(lang.code);
                    onClose();
                  }}
                />
              ))}
            </div>
          )}
        </div>
      </FocusContext.Provider>
    </div>
  );
}
