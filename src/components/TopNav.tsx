import { memo, useCallback, useRef } from 'react';
import {
  FocusContext,
  useFocusable,
} from '@noriginmedia/norigin-spatial-navigation';
import type { NavTabId } from '../types/channel';

export const NAV_TABS: Array<{ id: NavTabId; label: string }> = [
  { id: 'home', label: 'Home' },
  { id: 'tamil', label: 'Tamil' },
  { id: 'english', label: 'English' },
  { id: 'other-languages', label: 'Other Languages' },
  { id: 'favorites', label: 'Favorites' },
  { id: 'search', label: 'Search' },
];

interface TopNavTabButtonProps {
  id: NavTabId;
  label: string;
  isActive: boolean;
  onFocusTab?: (id: NavTabId) => void;
  onSelect: (id: NavTabId) => void;
}

const TopNavTabButton = memo(function TopNavTabButton({
  id,
  label,
  isActive,
  onFocusTab,
  onSelect,
}: TopNavTabButtonProps) {
  const latestRef = useRef({ id, onFocusTab, onSelect });
  latestRef.current = { id, onFocusTab, onSelect };

  const handleFocus = useCallback(() => {
    latestRef.current.onFocusTab?.(latestRef.current.id);
  }, []);

  const handleEnter = useCallback(() => {
    latestRef.current.onSelect(latestRef.current.id);
  }, []);

  const { ref, focused } = useFocusable({
    focusKey: `nav-${id}`,
    onFocus: handleFocus,
    onEnterPress: handleEnter,
  });

  return (
    <button
      ref={ref}
      type="button"
      onClick={handleEnter}
      className={`shrink-0 whitespace-nowrap rounded-full px-6 py-2.5 text-lg font-semibold transition-transform duration-150 cursor-pointer ${
        focused
          ? 'scale-105 bg-white text-black ring-2 ring-blue-400'
          : isActive
            ? 'bg-white/90 text-black'
            : 'bg-transparent text-prism-muted hover:text-white'
      }`}
    >
      {label}
    </button>
  );
});

interface SettingsNavButtonProps {
  isOpen: boolean;
  onOpenSettings: () => void;
}

const SettingsNavButton = memo(function SettingsNavButton({
  isOpen,
  onOpenSettings,
}: SettingsNavButtonProps) {
  const onOpenRef = useRef(onOpenSettings);
  onOpenRef.current = onOpenSettings;
  const handleEnter = useCallback(() => {
    onOpenRef.current();
  }, []);

  const { ref, focused } = useFocusable({
    focusKey: 'nav-settings',
    onEnterPress: handleEnter,
  });

  return (
    <button
      ref={ref}
      type="button"
      title="Settings"
      aria-label="Settings"
      onClick={handleEnter}
      className={`block h-11 w-11 shrink-0 rounded-full transition-transform duration-150 cursor-pointer ${
        focused
          ? 'scale-105 bg-white text-black ring-2 ring-blue-400'
          : isOpen
            ? 'bg-white/90 text-black'
            : 'bg-transparent text-prism-muted hover:text-white'
      }`}
    >
      <span className="flex h-full w-full items-center justify-center">
        <svg
          viewBox="0 0 24 24"
          className="h-5 w-5"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
        </svg>
      </span>
    </button>
  );
});

interface TopNavProps {
  activeTab: NavTabId;
  selectedOtherLanguageLabel?: string | null;
  settingsOpen: boolean;
  onFocusTab?: (tab: NavTabId) => void;
  onSelectTab: (tab: NavTabId) => void;
  onOpenSettings: () => void;
}

export const TopNav = memo(function TopNav({
  activeTab,
  selectedOtherLanguageLabel,
  settingsOpen,
  onFocusTab,
  onSelectTab,
  onOpenSettings,
}: TopNavProps) {
  const { ref, focusKey } = useFocusable({
    focusKey: 'top-nav',
    trackChildren: true,
    saveLastFocusedChild: true,
  });

  return (
    <FocusContext.Provider value={focusKey}>
      <nav
        ref={ref}
        aria-label="Primary Navigation"
        className="prism-glass-bar flex shrink-0 items-center space-x-1.5 rounded-full px-3.5 py-2"
      >
        {NAV_TABS.map((tab) => {
          const label =
            tab.id === 'other-languages' && selectedOtherLanguageLabel
              ? `Other: ${selectedOtherLanguageLabel}`
              : tab.label;
          return (
            <TopNavTabButton
              key={tab.id}
              id={tab.id}
              label={label}
              isActive={activeTab === tab.id}
              onFocusTab={onFocusTab}
              onSelect={onSelectTab}
            />
          );
        })}
        <div className="mx-1 h-6 w-px bg-white/15" />
        <SettingsNavButton isOpen={settingsOpen} onOpenSettings={onOpenSettings} />
      </nav>
    </FocusContext.Provider>
  );
});
