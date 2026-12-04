import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AvPlayEngine } from './AvPlayEngine';

describe('AvPlayEngine (mocked Tizen webapis)', () => {
  const originalDocument = globalThis.document;
  const originalWebapis = (globalThis as Record<string, unknown>).webapis;
  const originalWindow = globalThis.window;

  let currentState = 'NONE';
  let listenerRef: {
    onbufferingstart?: () => void;
    onbufferingcomplete?: () => void;
    onerror?: (err: unknown) => void;
  } = {};

  const mockAvplay = {
    getState: vi.fn(() => currentState),
    open: vi.fn(() => {
      currentState = 'IDLE';
    }),
    setDisplayRect: vi.fn(),
    setDisplayMethod: vi.fn(),
    setListener: vi.fn((cb) => {
      listenerRef = cb;
    }),
    prepareAsync: vi.fn((onSuccess: () => void) => {
      currentState = 'READY';
      onSuccess();
    }),
    play: vi.fn(() => {
      currentState = 'PLAYING';
    }),
    pause: vi.fn(() => {
      currentState = 'PAUSED';
    }),
    stop: vi.fn(() => {
      currentState = 'IDLE';
    }),
    close: vi.fn(() => {
      currentState = 'NONE';
    }),
  };

  beforeEach(() => {
    currentState = 'NONE';
    listenerRef = {};
    vi.clearAllMocks();

    const elements = new Map<string, { id: string; style: Record<string, string>; type: string; remove: () => void }>();

    (globalThis as Record<string, unknown>).document = {
      getElementById: (id: string) => elements.get(id) ?? null,
      createElement: () => ({
        id: '',
        type: '',
        style: {},
        remove() {
          elements.delete(this.id);
        },
      }),
      body: {
        prepend: (el: { id: string; style: Record<string, string>; type: string; remove: () => void }) => {
          elements.set(el.id, el);
        },
      },
    };

    (globalThis as Record<string, unknown>).window = globalThis;
    (globalThis as Record<string, unknown>).webapis = { avplay: mockAvplay };
  });

  afterEach(() => {
    (globalThis as Record<string, unknown>).document = originalDocument;
    (globalThis as Record<string, unknown>).webapis = originalWebapis;
    (globalThis as Record<string, unknown>).window = originalWindow;
  });

  it('executes full AVPlay prepareAsync -> play -> stop -> close lifecycle', async () => {
    const engine = new AvPlayEngine();
    const statuses: string[] = [];
    engine.onStatusChange((s) => statuses.push(s));

    await engine.load('https://example.com/live/1080p.m3u8');

    expect(mockAvplay.open).toHaveBeenCalledWith(
      'https://example.com/live/1080p.m3u8'
    );
    expect(mockAvplay.setDisplayRect).toHaveBeenCalledWith(0, 0, 1920, 1080);
    expect(mockAvplay.setDisplayMethod).toHaveBeenCalledWith(
      'PLAYER_DISPLAY_MODE_AUTO_ASPECT_RATIO'
    );
    expect(mockAvplay.prepareAsync).toHaveBeenCalledTimes(1);
    expect(mockAvplay.play).toHaveBeenCalledTimes(1);
    expect(statuses).toContain('playing');

    // Switching streams stops and closes previous instance first
    await engine.load('https://example.com/live/720p.m3u8');
    expect(mockAvplay.stop).toHaveBeenCalledTimes(1);
    expect(mockAvplay.close).toHaveBeenCalledTimes(1);

    engine.destroy();
    expect(mockAvplay.stop).toHaveBeenCalledTimes(2);
    expect(mockAvplay.close).toHaveBeenCalledTimes(2);
  });

  it('forwards AVPlay onerror events for stream failover', async () => {
    const engine = new AvPlayEngine();
    const errors: string[] = [];
    engine.onError((msg) => errors.push(msg));

    await engine.load('https://example.com/live/broken.m3u8');
    listenerRef.onerror?.('PLAYER_ERROR_CONNECTION_FAILED');

    expect(errors).toEqual(['AVPlay error: PLAYER_ERROR_CONNECTION_FAILED']);
    engine.destroy();
  });
});
