import { describe, expect, it } from 'vitest';
import {
  DEV_REMOTE_KEY_MAP,
  isDevRemoteKey,
  parseRemoteMessage,
} from './useDevRemote';

describe('useDevRemote helpers', () => {
  it('validates supported remote keys and maps D-pad keyCodes', () => {
    expect(isDevRemoteKey('ArrowUp')).toBe(true);
    expect(isDevRemoteKey('Enter')).toBe(true);
    expect(isDevRemoteKey('MediaPlayPause')).toBe(true);
    expect(isDevRemoteKey('UnknownKey')).toBe(false);

    expect(DEV_REMOTE_KEY_MAP.ArrowLeft.keyCode).toBe(37);
    expect(DEV_REMOTE_KEY_MAP.ArrowUp.keyCode).toBe(38);
    expect(DEV_REMOTE_KEY_MAP.ArrowRight.keyCode).toBe(39);
    expect(DEV_REMOTE_KEY_MAP.ArrowDown.keyCode).toBe(40);
    expect(DEV_REMOTE_KEY_MAP.Enter.keyCode).toBe(13);
  });

  it('parses valid key and status messages and rejects malformed payloads', () => {
    expect(parseRemoteMessage('{"type":"key","key":"ArrowRight","ts":123}')).toEqual({
      type: 'key',
      key: 'ArrowRight',
      ts: 123,
    });
    expect(parseRemoteMessage('{"type":"status","tv":1,"remote":2}')).toEqual({
      type: 'status',
      tv: 1,
      remote: 2,
    });
    expect(parseRemoteMessage('{"type":"screenshot","ts":456}')).toEqual({
      type: 'screenshot',
      ts: 456,
    });
    expect(parseRemoteMessage('{"type":"key","key":"BadKey"}')).toBeNull();
    expect(parseRemoteMessage('not-json')).toBeNull();
  });
});
