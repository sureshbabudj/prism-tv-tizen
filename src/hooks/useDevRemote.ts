import { useEffect, useState } from 'react';
import { capturePrismScreenshot } from '../utils/captureScreenshot';

export type DevRemoteKey =
  | 'ArrowUp'
  | 'ArrowDown'
  | 'ArrowLeft'
  | 'ArrowRight'
  | 'Enter'
  | 'Escape'
  | 'MediaPlayPause'
  | 'ChannelUp'
  | 'ChannelDown';

export type DevRemoteIndicatorEvent = DevRemoteKey | 'Screenshot';

interface KeyDescriptor {
  key: DevRemoteKey;
  code: string;
  keyCode: number;
}

export const DEV_REMOTE_KEY_MAP: Record<DevRemoteKey, KeyDescriptor> = {
  ArrowUp: { key: 'ArrowUp', code: 'ArrowUp', keyCode: 38 },
  ArrowDown: { key: 'ArrowDown', code: 'ArrowDown', keyCode: 40 },
  ArrowLeft: { key: 'ArrowLeft', code: 'ArrowLeft', keyCode: 37 },
  ArrowRight: { key: 'ArrowRight', code: 'ArrowRight', keyCode: 39 },
  Enter: { key: 'Enter', code: 'Enter', keyCode: 13 },
  Escape: { key: 'Escape', code: 'Escape', keyCode: 27 },
  MediaPlayPause: { key: 'MediaPlayPause', code: 'MediaPlayPause', keyCode: 10252 },
  ChannelUp: { key: 'ChannelUp', code: 'ChannelUp', keyCode: 427 },
  ChannelDown: { key: 'ChannelDown', code: 'ChannelDown', keyCode: 428 },
};

export type BridgeIncomingMessage =
  | { type: 'key'; key: DevRemoteKey; ts?: number }
  | { type: 'screenshot'; ts?: number }
  | { type: 'status'; tv: number; remote: number };

export interface DevRemoteState {
  bridgeConnected: boolean;
  remoteCount: number;
  lastKey: DevRemoteIndicatorEvent | null;
}

export function isDevRemoteKey(value: unknown): value is DevRemoteKey {
  return typeof value === 'string' && value in DEV_REMOTE_KEY_MAP;
}

export function parseRemoteMessage(raw: string): BridgeIncomingMessage | null {
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (parsed.type === 'key' && isDevRemoteKey(parsed.key)) {
      return {
        type: 'key',
        key: parsed.key,
        ts: typeof parsed.ts === 'number' ? parsed.ts : undefined,
      };
    }
    if (parsed.type === 'screenshot') {
      return {
        type: 'screenshot',
        ts: typeof parsed.ts === 'number' ? parsed.ts : undefined,
      };
    }
    if (
      parsed.type === 'status' &&
      typeof parsed.tv === 'number' &&
      typeof parsed.remote === 'number'
    ) {
      return { type: 'status', tv: parsed.tv, remote: parsed.remote };
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Builds a synthetic KeyboardEvent compatible with both standard DOM listeners
 * (`event.key`) and `@noriginmedia/norigin-spatial-navigation` (`event.keyCode`).
 */
export function createRemoteKeyboardEvent(
  eventType: 'keydown' | 'keyup',
  remoteKey: DevRemoteKey
): KeyboardEvent {
  const descriptor = DEV_REMOTE_KEY_MAP[remoteKey];
  const event = new KeyboardEvent(eventType, {
    key: descriptor.key,
    code: descriptor.code,
    keyCode: descriptor.keyCode,
    which: descriptor.keyCode,
    bubbles: true,
    cancelable: true,
  });

  // Some WebKit/Chromium versions ignore keyCode in KeyboardEventInit; define explicitly.
  if (event.keyCode !== descriptor.keyCode) {
    Object.defineProperty(event, 'keyCode', { value: descriptor.keyCode });
    Object.defineProperty(event, 'which', { value: descriptor.keyCode });
  }
  return event;
}

export function dispatchRemoteKey(remoteKey: DevRemoteKey): void {
  window.dispatchEvent(createRemoteKeyboardEvent('keydown', remoteKey));
  window.dispatchEvent(createRemoteKeyboardEvent('keyup', remoteKey));
}

export const DEV_BRIDGE_STORAGE_KEY = 'prism_dev_bridge_host';

export function getDefaultDevBridgeHost(): string {
  return typeof __PRISM_MAC_BRIDGE_HOST__ !== 'undefined'
    ? __PRISM_MAC_BRIDGE_HOST__
    : '';
}

export function getStoredDevBridgeHost(): string | null {
  try {
    return localStorage.getItem(DEV_BRIDGE_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredDevBridgeHost(host: string | null): void {
  try {
    if (host) {
      localStorage.setItem(DEV_BRIDGE_STORAGE_KEY, host);
    } else {
      localStorage.removeItem(DEV_BRIDGE_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

/**
 * Connects the macOS dev browser (or Samsung TV when bridgeHost is enabled in Settings)
 * to the local WebSocket remote-bridge (port 3001) for iPhone D-pad & 1080p screenshots.
 */
export function useDevRemote(
  port = 3001,
  bridgeHostOverride?: string | null
): DevRemoteState {
  const [state, setState] = useState<DevRemoteState>({
    bridgeConnected: false,
    remoteCount: 0,
    lastKey: null,
  });

  useEffect(() => {
    const isTizen =
      typeof (window as unknown as { tizen?: unknown }).tizen !== 'undefined';
    let isSimulatedTizen = false;
    let urlBridgeHost: string | null = null;
    try {
      const params = new URLSearchParams(window.location.search);
      isSimulatedTizen = params.get('tizenSim') === '1';
      urlBridgeHost = params.get('bridgeHost');
    } catch {
      urlBridgeHost = null;
    }

    const explicitBridgeHost =
      bridgeHostOverride !== undefined
        ? bridgeHostOverride
        : urlBridgeHost || getStoredDevBridgeHost();

    if (
      (!import.meta.env.DEV || (isTizen && !isSimulatedTizen)) &&
      !explicitBridgeHost
    ) {
      setState({ bridgeConnected: false, remoteCount: 0, lastKey: null });
      return;
    }

    let ws: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let clearLastKeyTimer: number | null = null;
    let disposed = false;

    const host = explicitBridgeHost || window.location.hostname || 'localhost';
    const wsUrl = `ws://${host}:${port}/?role=tv`;

    const flashIndicator = (eventKey: DevRemoteIndicatorEvent) => {
      setState((prev) => ({ ...prev, lastKey: eventKey }));
      if (clearLastKeyTimer !== null) {
        window.clearTimeout(clearLastKeyTimer);
      }
      clearLastKeyTimer = window.setTimeout(() => {
        setState((prev) => ({ ...prev, lastKey: null }));
      }, 450);
    };

    const connect = () => {
      if (disposed) return;
      ws = new WebSocket(wsUrl);

      ws.onopen = () => {
        if (disposed) return;
        setState((prev) => ({ ...prev, bridgeConnected: true }));
      };

      ws.onmessage = (evt) => {
        if (disposed || typeof evt.data !== 'string') return;
        const msg = parseRemoteMessage(evt.data);
        if (!msg) return;

        if (msg.type === 'status') {
          setState((prev) => ({ ...prev, remoteCount: msg.remote }));
          return;
        }

        if (msg.type === 'screenshot') {
          flashIndicator('Screenshot');
          if (ws && ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'screenshot_ack' }));
          }
          void capturePrismScreenshot()
            .then((shot) => {
              if (ws && ws.readyState === WebSocket.OPEN) {
                ws.send(
                  JSON.stringify({
                    type: 'screenshot_result',
                    dataUrl: shot.dataUrl,
                    filename: shot.filename,
                    width: shot.width,
                    height: shot.height,
                  })
                );
              }
            })
            .catch((err) => {
              if (ws && ws.readyState === WebSocket.OPEN) {
                ws.send(
                  JSON.stringify({
                    type: 'screenshot_error',
                    message:
                      err instanceof Error
                        ? err.message
                        : 'Screenshot capture failed',
                  })
                );
              }
            });
          return;
        }

        if (msg.type === 'key') {
          dispatchRemoteKey(msg.key);
          flashIndicator(msg.key);
        }
      };

      ws.onclose = () => {
        if (disposed) return;
        setState({ bridgeConnected: false, remoteCount: 0, lastKey: null });
        reconnectTimer = window.setTimeout(connect, 1500);
      };

      ws.onerror = () => {
        ws?.close();
      };
    };

    connect();

    return () => {
      disposed = true;
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      if (clearLastKeyTimer !== null) window.clearTimeout(clearLastKeyTimer);
      ws?.close();
    };
  }, [port, bridgeHostOverride]);

  return state;
}
