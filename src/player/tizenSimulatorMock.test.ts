import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { registerTizenRemoteKeys } from '../hooks/useTizenKeys';
import { AvPlayEngine } from './AvPlayEngine';
import { installTizenSimulatorMock } from './tizenSimulatorMock';

describe('tizenSimulatorMock', () => {
  const origTizen = (globalThis as Record<string, unknown>).tizen;
  const origWebapis = (globalThis as Record<string, unknown>).webapis;
  const origDocument = globalThis.document;
  const origWindow = globalThis.window;

  beforeEach(() => {
    delete (globalThis as Record<string, unknown>).tizen;
    delete (globalThis as Record<string, unknown>).webapis;

    const elements = new Map<
      string,
      {
        id: string;
        style: Record<string, string>;
        type: string;
        textContent: string;
        appendChild: () => void;
        remove: () => void;
      }
    >();
    (globalThis as Record<string, unknown>).document = {
      getElementById: (id: string) => elements.get(id) ?? null,
      createElement: () => ({
        id: '',
        type: '',
        textContent: '',
        style: {},
        appendChild() {},
        remove() {
          elements.delete(this.id);
        },
      }),
      body: {
        prepend: (el: {
          id: string;
          style: Record<string, string>;
          type: string;
          textContent: string;
          appendChild: () => void;
          remove: () => void;
        }) => {
          elements.set(el.id, el);
        },
      },
    };
    (globalThis as Record<string, unknown>).window = globalThis;
  });

  afterEach(() => {
    (globalThis as Record<string, unknown>).tizen = origTizen;
    (globalThis as Record<string, unknown>).webapis = origWebapis;
    (globalThis as Record<string, unknown>).document = origDocument;
    (globalThis as Record<string, unknown>).window = origWindow;
  });

  it('records tvinputdevice key registrations and AVPlay lifecycle events', async () => {
    const events = installTizenSimulatorMock();
    const keys = registerTizenRemoteKeys();
    expect(keys).toContain('MediaPlayPause');
    expect(keys).toContain('ChannelUp');

    const engine = new AvPlayEngine();
    await engine.load('https://example.com/test.m3u8');
    engine.destroy();

    const actions = events.map((e) => `${e.api}.${e.action}`);
    expect(actions).toContain('tvinputdevice.registerKey');
    expect(actions).toContain('avplay.open');
    expect(actions).toContain('avplay.setDisplayRect');
    expect(actions).toContain('avplay.prepareAsync');
    expect(actions).toContain('avplay.play');
    expect(actions).toContain('avplay.stop');
    expect(actions).toContain('avplay.close');
  });
});
