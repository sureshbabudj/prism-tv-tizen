import { useEffect } from 'react';
import {
  FocusContext,
  setFocus,
  useFocusable,
} from '@noriginmedia/norigin-spatial-navigation';

interface SettingsModalProps {
  enabledLanguages: string[];
  totalChannels: number;
  lastUpdatedAt: number | null;
  isRefreshing: boolean;
  hideGeoBlocked: boolean;
  hideFailedChannels: boolean;
  failedChannelCount: number;
  resumeLastChannelOnLaunch: boolean;
  lastWatchedChannelName: string | null;
  devBridgeHost: string | null;
  defaultBridgeHost: string;
  bridgeConnected: boolean;
  onToggleLanguagePreset: (code: string) => void;
  onSetAllLanguages: () => void;
  onToggleHideGeoBlocked: () => void;
  onToggleHideFailedChannels: () => void;
  onResetFailedChannels: () => void;
  onToggleResumeLastChannel: () => void;
  onRefreshCatalog: () => void;
  onClearCache: () => void;
  onToggleDevBridge: () => void;
  onClose: () => void;
}

interface PresetButtonProps {
  focusKey: string;
  label: string;
  description: string;
  active: boolean;
  upFocusKey: string;
  downFocusKey: string;
  onPress: () => void;
}

function PresetButton({
  focusKey,
  label,
  description,
  active,
  upFocusKey,
  downFocusKey,
  onPress,
}: PresetButtonProps) {
  const { ref, focused } = useFocusable({
    focusKey,
    onEnterPress: onPress,
    onArrowPress: (direction) => {
      if (direction === 'up') {
        setFocus(upFocusKey);
        return false;
      }
      if (direction === 'down') {
        setFocus(downFocusKey);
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
      onClick={onPress}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onPress();
        }
      }}
      className={`flex items-center justify-between rounded-2xl border px-5 py-4 text-left transition-transform duration-150 cursor-pointer ${
        focused
          ? 'scale-105 border-white bg-white text-black'
          : active
            ? 'border-blue-400/70 bg-blue-500/20 text-white'
            : 'border-white/10 bg-white/5 text-prism-text'
      }`}
    >
      <div>
        <div className="text-lg font-semibold">{label}</div>
        <div
          className={`text-sm ${focused ? 'text-black/70' : 'text-prism-muted'}`}
        >
          {description}
        </div>
      </div>
      <span className="text-sm font-bold uppercase">
        {active ? 'ON' : 'OFF'}
      </span>
    </div>
  );
}

export function SettingsModal({
  enabledLanguages,
  totalChannels,
  lastUpdatedAt,
  isRefreshing,
  hideGeoBlocked,
  hideFailedChannels,
  failedChannelCount,
  resumeLastChannelOnLaunch,
  lastWatchedChannelName,
  devBridgeHost,
  defaultBridgeHost,
  bridgeConnected,
  onToggleLanguagePreset,
  onSetAllLanguages,
  onToggleHideGeoBlocked,
  onToggleHideFailedChannels,
  onResetFailedChannels,
  onToggleResumeLastChannel,
  onRefreshCatalog,
  onClearCache,
  onToggleDevBridge,
  onClose,
}: SettingsModalProps) {
  const { ref, focusKey } = useFocusable({
    focusKey: 'settings-modal',
    trackChildren: true,
    isFocusBoundary: true,
    focusBoundaryDirections: ['up', 'down', 'left', 'right'],
    saveLastFocusedChild: true,
  });

  useEffect(() => {
    setFocus('settings-preset-tam');
  }, []);

  const { ref: clearRef, focused: clearFocused } = useFocusable({
    focusKey: 'settings-clear-cache',
    onEnterPress: () => {
      if (!isRefreshing) onClearCache();
    },
    onArrowPress: (direction) => {
      if (direction === 'up') {
        setFocus('settings-bridge-toggle');
        return false;
      }
      if (direction === 'right') {
        setFocus('settings-refresh');
        return false;
      }
      return true;
    },
  });

  const { ref: refreshRef, focused: refreshFocused } = useFocusable({
    focusKey: 'settings-refresh',
    onEnterPress: () => {
      if (!isRefreshing) onRefreshCatalog();
    },
    onArrowPress: (direction) => {
      if (direction === 'up') {
        setFocus('settings-bridge-toggle');
        return false;
      }
      if (direction === 'left') {
        setFocus('settings-clear-cache');
        return false;
      }
      if (direction === 'right' && failedChannelCount > 0) {
        setFocus('settings-restore-hidden');
        return false;
      }
      return true;
    },
  });

  const { ref: restoreRef, focused: restoreFocused } = useFocusable({
    focusKey: 'settings-restore-hidden',
    onEnterPress: onResetFailedChannels,
    onArrowPress: (direction) => {
      if (direction === 'up') {
        setFocus('settings-bridge-toggle');
        return false;
      }
      if (direction === 'left') {
        setFocus('settings-refresh');
        return false;
      }
      return true;
    },
  });

  const { ref: closeRef, focused: closeFocused } = useFocusable({
    focusKey: 'settings-close',
    onEnterPress: onClose,
    onArrowPress: (direction) => {
      if (direction === 'down' || direction === 'left') {
        setFocus('settings-preset-tam');
        return false;
      }
      return true;
    },
  });

  const allMode = enabledLanguages.length === 0;
  const formattedTime = lastUpdatedAt
    ? new Date(lastUpdatedAt).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      })
    : 'Not synced yet';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Settings"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-12"
    >
      <FocusContext.Provider value={focusKey}>
        <div
          ref={ref}
          className="prism-glass-bar flex w-[920px] flex-col space-y-6 rounded-3xl p-8"
        >
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-3xl font-bold tracking-tight text-white">
                Settings
              </h2>
              <p className="mt-1 text-base text-prism-muted">
                Home feed language presets &amp; catalog sync
              </p>
            </div>
            <button
              ref={closeRef}
              type="button"
              onClick={onClose}
              className={`rounded-full px-5 py-2 text-base font-semibold transition-transform duration-150 cursor-pointer ${
                closeFocused
                  ? 'scale-105 bg-white text-black ring-2 ring-blue-400'
                  : 'bg-white/10 text-white'
              }`}
            >
              Close
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3">
            <PresetButton
              focusKey="settings-preset-tam"
              label="Tamil (tam)"
              description="Include Tamil live TV channels on Home"
              active={allMode || enabledLanguages.includes('tam')}
              upFocusKey="settings-close"
              downFocusKey="settings-preset-eng"
              onPress={() => onToggleLanguagePreset('tam')}
            />
            <PresetButton
              focusKey="settings-preset-eng"
              label="English (eng)"
              description="Include international English broadcasts on Home"
              active={allMode || enabledLanguages.includes('eng')}
              upFocusKey="settings-preset-tam"
              downFocusKey="settings-preset-all"
              onPress={() => onToggleLanguagePreset('eng')}
            />
            <PresetButton
              focusKey="settings-preset-all"
              label="All Languages on Home"
              description="Show every available language in Home genre swimlanes"
              active={allMode}
              upFocusKey="settings-preset-eng"
              downFocusKey="settings-geoblock-toggle"
              onPress={onSetAllLanguages}
            />
            <PresetButton
              focusKey="settings-geoblock-toggle"
              label="Hide Geo-Blocked & DMCA Channels"
              description="Filter iptv-org blocklist and geo-restricted feeds"
              active={hideGeoBlocked}
              upFocusKey="settings-preset-all"
              downFocusKey="settings-failed-toggle"
              onPress={onToggleHideGeoBlocked}
            />
            <PresetButton
              focusKey="settings-failed-toggle"
              label="Auto-Hide Unplayable Channels"
              description={
                failedChannelCount > 0
                  ? `Hide channels whose streams fail playback (${failedChannelCount} currently hidden)`
                  : 'Automatically hide channels when all feeds fail to play'
              }
              active={hideFailedChannels}
              upFocusKey="settings-geoblock-toggle"
              downFocusKey="settings-resume-toggle"
              onPress={onToggleHideFailedChannels}
            />
            <PresetButton
              focusKey="settings-resume-toggle"
              label="Resume Last Watched Channel"
              description={
                lastWatchedChannelName
                  ? `Open "${lastWatchedChannelName}" automatically on launch`
                  : 'Automatically reopen the last channel watched on app launch'
              }
              active={resumeLastChannelOnLaunch}
              upFocusKey="settings-failed-toggle"
              downFocusKey="settings-bridge-toggle"
              onPress={onToggleResumeLastChannel}
            />
            <PresetButton
              focusKey="settings-bridge-toggle"
              label="iPhone Remote & Screenshot Bridge"
              description={
                devBridgeHost
                  ? `${bridgeConnected ? 'Connected' : 'Connecting'} to ws://${devBridgeHost}:3001`
                  : defaultBridgeHost
                    ? `Connect TV to Mac (${defaultBridgeHost}:3001) for iPhone remote & 1080p screenshots`
                    : 'Connect TV to Mac WebSocket bridge (:3001)'
              }
              active={Boolean(devBridgeHost)}
              upFocusKey="settings-resume-toggle"
              downFocusKey="settings-refresh"
              onPress={onToggleDevBridge}
            />
          </div>

          <div className="flex items-center justify-between space-x-4 rounded-2xl border border-white/10 bg-white/5 px-5 py-4">
            <div>
              <div className="text-lg font-semibold text-white">
                iptv-org Catalog Cache
              </div>
              <div className="text-sm text-prism-muted">
                {totalChannels.toLocaleString()} channels · Last synced:{' '}
                {formattedTime} (12h TTL) · Viewport:{' '}
                {typeof window !== 'undefined'
                  ? `${window.innerWidth}×${window.innerHeight} @${window.devicePixelRatio || 1}x`
                  : '1920×1080'}
              </div>
            </div>
            <div className="flex shrink-0 items-center space-x-3">
              <button
                ref={clearRef}
                type="button"
                disabled={isRefreshing}
                onClick={onClearCache}
                className={`rounded-full px-5 py-2.5 text-base font-semibold transition-transform duration-150 cursor-pointer ${
                  clearFocused
                    ? 'scale-105 bg-white text-black ring-2 ring-blue-400'
                    : 'bg-white/10 text-white'
                } ${isRefreshing ? 'opacity-60' : ''}`}
              >
                Clear Cache
              </button>
              <button
                ref={refreshRef}
                type="button"
                disabled={isRefreshing}
                onClick={onRefreshCatalog}
                className={`rounded-full px-5 py-2.5 text-base font-semibold transition-transform duration-150 cursor-pointer ${
                  refreshFocused
                    ? 'scale-105 bg-white text-black ring-2 ring-blue-400'
                    : 'bg-blue-600 text-white'
                } ${isRefreshing ? 'opacity-60' : ''}`}
              >
                {isRefreshing ? 'Syncing...' : 'Refresh Now'}
              </button>
              {failedChannelCount > 0 && (
                <button
                  ref={restoreRef}
                  type="button"
                  onClick={onResetFailedChannels}
                  className={`rounded-full px-5 py-2.5 text-base font-semibold transition-transform duration-150 cursor-pointer ${
                    restoreFocused
                      ? 'scale-105 bg-white text-black ring-2 ring-blue-400'
                      : 'bg-white/10 text-white'
                  }`}
                >
                  Restore ({failedChannelCount})
                </button>
              )}
            </div>
          </div>
        </div>
      </FocusContext.Provider>
    </div>
  );
}
