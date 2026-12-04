export interface TizenSimEvent {
  ts: number;
  api: 'tvinputdevice' | 'avplay';
  action: string;
  detail?: string;
}

const SIM_EVENTS_LIMIT = 40;
const SIM_SCREEN_ID = 'prism-av-sim-screen';

function updateSimOverlay(
  statusLabel: string,
  streamUrl?: string,
  visible = true
): void {
  if (typeof document === 'undefined') return;

  // Hide browser's unsupported-<object> plugin placeholder in desktop simulation
  const objEl = document.getElementById('prism-av-player');
  if (objEl) {
    objEl.style.visibility = 'hidden';
  }

  let screen = document.getElementById(SIM_SCREEN_ID);
  if (!visible) {
    screen?.remove();
    return;
  }

  if (!screen) {
    screen = document.createElement('div');
    screen.id = SIM_SCREEN_ID;
    screen.style.position = 'fixed';
    screen.style.inset = '0';
    screen.style.zIndex = '0';
    screen.style.background =
      'radial-gradient(circle at 50% 35%, #172554 0%, #05070e 70%, #020305 100%)';
    screen.style.display = 'flex';
    screen.style.flexDirection = 'column';
    screen.style.alignItems = 'center';
    screen.style.justifyContent = 'center';
    screen.style.color = '#f5f5f7';
    screen.style.fontFamily =
      '-apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif';
    screen.style.pointerEvents = 'none';
    document.body.prepend(screen);
  }

  screen.textContent = '';

  const badge = document.createElement('div');
  badge.textContent = `TIZEN AVPLAY SIMULATOR · ${statusLabel}`;
  badge.style.padding = '8px 18px';
  badge.style.borderRadius = '999px';
  badge.style.border = '1px solid rgba(255,255,255,0.18)';
  badge.style.background = 'rgba(255,255,255,0.08)';
  badge.style.fontSize = '14px';
  badge.style.fontWeight = '600';
  badge.style.letterSpacing = '0.08em';
  badge.style.marginBottom = '14px';

  const meta = document.createElement('div');
  meta.textContent = streamUrl ?? 'Hardware video plane (1920×1080)';
  meta.style.fontSize = '16px';
  meta.style.color = '#9ca3af';
  meta.style.maxWidth = '72vw';
  meta.style.overflow = 'hidden';
  meta.style.textOverflow = 'ellipsis';
  meta.style.whiteSpace = 'nowrap';

  screen.appendChild(badge);
  screen.appendChild(meta);
}

/**
 * Installs lightweight `window.tizen` and `window.webapis.avplay` stubs when
 * launched with `?tizenSim=1` so the full Tizen hardware codepath (`AvPlayEngine`,
 * `<object type="application/avplayer">`, `registerKey`, transparent stage) can
 * be verified on macOS without x86 Tizen Studio binaries.
 */
export function installTizenSimulatorMock(
  onEvent?: (event: TizenSimEvent) => void
): TizenSimEvent[] {
  const events: TizenSimEvent[] = [];

  const record = (
    api: TizenSimEvent['api'],
    action: string,
    detail?: string
  ) => {
    const evt: TizenSimEvent = { ts: Date.now(), api, action, detail };
    events.push(evt);
    if (events.length > SIM_EVENTS_LIMIT) events.shift();
    onEvent?.(evt);
  };

  let state: 'NONE' | 'IDLE' | 'READY' | 'PLAYING' | 'PAUSED' = 'NONE';
  let currentUrl = '';
  let listener: {
    onbufferingstart?: () => void;
    onbufferingcomplete?: () => void;
    onerror?: (err: string) => void;
  } = {};
  let playTimer: number | null = null;

  const registeredKeys: string[] = [];

  const globalObj = globalThis as unknown as Record<string, unknown>;

  if (typeof globalObj.tizen === 'undefined') {
    globalObj.tizen = {
      tvinputdevice: {
        registerKey: (keyName: string) => {
          if (!registeredKeys.includes(keyName)) {
            registeredKeys.push(keyName);
          }
          record('tvinputdevice', 'registerKey', keyName);
        },
        getSupportedKeys: () =>
          registeredKeys.map((name, i) => ({ name, code: 10000 + i })),
      },
    };
  }

  if (typeof globalObj.webapis === 'undefined') {
    globalObj.webapis = {
      avplay: {
        getState: () => state,
        open: (url: string) => {
          state = 'IDLE';
          currentUrl = url;
          record('avplay', 'open', url);
          updateSimOverlay('OPENED', currentUrl, true);
        },
        setDisplayRect: (x: number, y: number, w: number, h: number) => {
          record('avplay', 'setDisplayRect', `${x},${y},${w}x${h}`);
        },
        setDisplayMethod: (mode: string) => {
          record('avplay', 'setDisplayMethod', mode);
        },
        setListener: (cb: typeof listener) => {
          listener = cb;
          record('avplay', 'setListener');
        },
        prepareAsync: (onSuccess?: () => void) => {
          state = 'READY';
          record('avplay', 'prepareAsync');
          updateSimOverlay('BUFFERING', currentUrl, true);
          if (playTimer !== null) window.clearTimeout(playTimer);
          playTimer = window.setTimeout(() => {
            listener.onbufferingstart?.();
            onSuccess?.();
            listener.onbufferingcomplete?.();
          }, 120);
        },
        play: () => {
          state = 'PLAYING';
          record('avplay', 'play');
          updateSimOverlay('PLAYING (1920×1080)', currentUrl, true);
        },
        pause: () => {
          state = 'PAUSED';
          record('avplay', 'pause');
          updateSimOverlay('PAUSED', currentUrl, true);
        },
        stop: () => {
          if (playTimer !== null) window.clearTimeout(playTimer);
          state = 'IDLE';
          record('avplay', 'stop');
          updateSimOverlay('STOPPED', currentUrl, false);
        },
        close: () => {
          state = 'NONE';
          currentUrl = '';
          record('avplay', 'close');
          updateSimOverlay('CLOSED', undefined, false);
        },
      },
    };
  }

  return events;
}

export function maybeInstallTizenSimulatorFromUrl(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  if (params.get('tizenSim') !== '1') return false;

  installTizenSimulatorMock((evt) => {
    console.info(`[TizenSim] ${evt.api}.${evt.action}`, evt.detail ?? '');
  });
  return true;
}
