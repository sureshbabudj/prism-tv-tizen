import type {
  DevRemoteIndicatorEvent,
  DevRemoteState,
} from '../hooks/useDevRemote';

interface DevRemoteIndicatorProps {
  remote: DevRemoteState;
}

function renderKeyIcon(lastKey: DevRemoteIndicatorEvent | null) {
  switch (lastKey) {
    case 'Screenshot':
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round">
          <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
          <circle cx="12" cy="13" r="4" />
        </svg>
      );
    case 'ArrowLeft':
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
          <path d="M19 12H5" />
          <path d="M12 19l-7-7 7-7" />
        </svg>
      );
    case 'ArrowRight':
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 12h14" />
          <path d="M12 5l7 7-7 7" />
        </svg>
      );
    case 'ArrowUp':
    case 'ChannelUp':
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 19V5" />
          <path d="M5 12l7-7 7 7" />
        </svg>
      );
    case 'ArrowDown':
    case 'ChannelDown':
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 5v14" />
          <path d="M19 12l-7 7-7-7" />
        </svg>
      );
    case 'Enter':
      // Pointer/click cursor icon
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 3l14 9-6 1.5L10.5 19 5 3z" />
        </svg>
      );
    case 'Escape':
      // Back/return icon
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
          <path d="M9 14L4 9l5-5" />
          <path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5v0a5.5 5.5 0 0 1-5.5 5.5H11" />
        </svg>
      );
    case 'MediaPlayPause':
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
          <polygon points="5 4 13 12 5 20 5 4" />
          <line x1="17" y1="5" x2="17" y2="19" />
          <line x1="21" y1="5" x2="21" y2="19" />
        </svg>
      );
    default:
      // Idle remote control icon
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round">
          <rect x="7" y="2" width="10" height="20" rx="3" />
          <circle cx="12" cy="8" r="1.5" />
          <line x1="10" y1="14" x2="14" y2="14" />
          <line x1="10" y1="17" x2="14" y2="17" />
        </svg>
      );
  }
}

/**
 * Compact development-only indicator showing iPhone WebSocket remote status
 * and flashing directional/click icons on incoming gestures.
 */
export function DevRemoteIndicator({ remote }: DevRemoteIndicatorProps) {
  const isFlashing = remote.lastKey !== null;
  const dotColor = remote.bridgeConnected
    ? remote.remoteCount > 0
      ? 'bg-emerald-400'
      : 'bg-blue-400'
    : 'bg-zinc-500';

  const statusTitle = remote.bridgeConnected
    ? remote.remoteCount > 0
      ? `iPhone Remote Active (${remote.remoteCount})`
      : 'Remote Bridge Ready (:3001/remote)'
    : 'Remote Bridge Offline';

  return (
    <div
      title={statusTitle}
      aria-label={statusTitle}
      className={`prism-glass-bar relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full transition-transform duration-150 ${
        isFlashing
          ? 'scale-110 border-blue-400/80 text-white'
          : 'scale-100 text-prism-text'
      }`}
    >
      {renderKeyIcon(remote.lastKey)}
      <span
        className={`absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full ring-2 ring-[#08090d] ${dotColor}`}
      />
    </div>
  );
}
