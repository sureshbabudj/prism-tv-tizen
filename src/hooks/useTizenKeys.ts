import { useEffect, useRef } from 'react';

export const TIZEN_KEY_CODES = {
  RETURN: 10009,
  MEDIA_PLAY_PAUSE: 10252,
  MEDIA_PLAY: 415,
  MEDIA_PAUSE: 19,
  MEDIA_STOP: 413,
  CHANNEL_UP: 427,
  CHANNEL_DOWN: 428,
} as const;

const KEYS_TO_REGISTER = [
  'MediaPlayPause',
  'MediaPlay',
  'MediaPause',
  'MediaStop',
  'ChannelUp',
  'ChannelDown',
] as const;

export interface TizenKeyHandlers {
  onBack?: () => void;
  onPlayPause?: () => void;
  onStop?: () => void;
  onChannelUp?: () => void;
  onChannelDown?: () => void;
}

/**
 * Registers extended Samsung TV hardware remote keys safely.
 * No-ops gracefully in macOS browsers and simulators lacking `tizen.tvinputdevice`.
 */
export function registerTizenRemoteKeys(): string[] {
  if (typeof tizen === 'undefined' || !tizen.tvinputdevice) {
    return [];
  }

  const registered: string[] = [];
  for (const key of KEYS_TO_REGISTER) {
    try {
      tizen.tvinputdevice.registerKey(key);
      registered.push(key);
    } catch {
      // Ignore unsupported keys on older remote models or simulators
    }
  }
  return registered;
}

/**
 * Maps a KeyboardEvent to a semantic Tizen/dev remote action if applicable.
 */
export function resolveTizenKeyAction(
  event: Pick<KeyboardEvent, 'key' | 'keyCode'>
): keyof TizenKeyHandlers | null {
  if (
    event.keyCode === TIZEN_KEY_CODES.RETURN ||
    event.key === 'Escape' ||
    event.key === 'XF86Back'
  ) {
    return 'onBack';
  }
  if (
    event.keyCode === TIZEN_KEY_CODES.MEDIA_PLAY_PAUSE ||
    event.keyCode === TIZEN_KEY_CODES.MEDIA_PLAY ||
    event.keyCode === TIZEN_KEY_CODES.MEDIA_PAUSE ||
    event.key === 'MediaPlayPause'
  ) {
    return 'onPlayPause';
  }
  if (event.keyCode === TIZEN_KEY_CODES.MEDIA_STOP || event.key === 'MediaStop') {
    return 'onStop';
  }
  if (
    event.keyCode === TIZEN_KEY_CODES.CHANNEL_UP ||
    event.key === 'ChannelUp'
  ) {
    return 'onChannelUp';
  }
  if (
    event.keyCode === TIZEN_KEY_CODES.CHANNEL_DOWN ||
    event.key === 'ChannelDown'
  ) {
    return 'onChannelDown';
  }
  return null;
}

export function useTizenKeys(handlers: TizenKeyHandlers): void {
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    registerTizenRemoteKeys();

    const handleKeyDown = (event: KeyboardEvent) => {
      const action = resolveTizenKeyAction(event);
      if (!action) return;

      const callback = handlersRef.current[action];
      if (!callback) return;

      // Prevent Samsung TV Return key from immediately exiting the web app when handled
      if (action === 'onBack') {
        event.preventDefault();
      }
      callback();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);
}
