import { describe, expect, it } from 'vitest';
import {
  TIZEN_KEY_CODES,
  registerTizenRemoteKeys,
  resolveTizenKeyAction,
} from './useTizenKeys';

describe('useTizenKeys', () => {
  it('maps Tizen hardware keyCodes and dev Escape key to semantic actions', () => {
    expect(
      resolveTizenKeyAction({ key: 'Return', keyCode: TIZEN_KEY_CODES.RETURN })
    ).toBe('onBack');
    expect(resolveTizenKeyAction({ key: 'Escape', keyCode: 27 })).toBe('onBack');
    expect(
      resolveTizenKeyAction({
        key: 'MediaPlayPause',
        keyCode: TIZEN_KEY_CODES.MEDIA_PLAY_PAUSE,
      })
    ).toBe('onPlayPause');
    expect(
      resolveTizenKeyAction({
        key: 'ChannelUp',
        keyCode: TIZEN_KEY_CODES.CHANNEL_UP,
      })
    ).toBe('onChannelUp');
    expect(
      resolveTizenKeyAction({
        key: 'ChannelDown',
        keyCode: TIZEN_KEY_CODES.CHANNEL_DOWN,
      })
    ).toBe('onChannelDown');
    expect(resolveTizenKeyAction({ key: 'ArrowRight', keyCode: 39 })).toBeNull();
  });

  it('no-ops gracefully when tizen global is unavailable', () => {
    expect(registerTizenRemoteKeys()).toEqual([]);
  });
});
