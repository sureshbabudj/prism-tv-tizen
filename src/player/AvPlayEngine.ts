import type { PlayerAdapter, PlayerStatus } from './PlayerAdapter';

const AV_PLAYER_DOM_ID = 'prism-av-player';
const STREAM_START_TIMEOUT_MS = 12000;

let pendingDeferredTeardownTimer: number | null = null;
let pendingDeferredTeardownRaf: number | null = null;

function cancelDeferredTeardown(): void {
  if (typeof window === 'undefined') return;
  if (pendingDeferredTeardownRaf !== null && typeof window.cancelAnimationFrame === 'function') {
    window.cancelAnimationFrame(pendingDeferredTeardownRaf);
    pendingDeferredTeardownRaf = null;
  }
  if (pendingDeferredTeardownTimer !== null) {
    window.clearTimeout(pendingDeferredTeardownTimer);
    pendingDeferredTeardownTimer = null;
  }
}

function closeAvPlayNativeSession(): void {
  cancelDeferredTeardown();
  if (typeof webapis === 'undefined' || !webapis.avplay) return;
  try {
    const state = webapis.avplay.getState();
    if (state === 'PLAYING' || state === 'PAUSED' || state === 'READY') {
      webapis.avplay.stop();
    }
    if (state !== 'NONE') {
      webapis.avplay.close();
    }
  } catch {
    // Ignore teardown errors during channel switches
  }
}

function ensureAvPlayerElement(): HTMLObjectElement {
  let el = document.getElementById(
    AV_PLAYER_DOM_ID
  ) as HTMLObjectElement | null;
  if (!el) {
    el = document.createElement('object');
    el.id = AV_PLAYER_DOM_ID;
    el.type = 'application/avplayer';
    el.style.position = 'fixed';
    el.style.left = '0';
    el.style.top = '0';
    el.style.width = '1920px';
    el.style.height = '1080px';
    el.style.zIndex = '0';
    el.style.pointerEvents = 'none';
    document.body.prepend(el);
  }
  el.style.display = 'block';
  return el;
}

export class AvPlayEngine implements PlayerAdapter {
  readonly engineName = 'avplay' as const;

  private errorListeners = new Set<(message: string) => void>();
  private statusListeners = new Set<(status: PlayerStatus) => void>();
  private startTimer: number | null = null;
  private destroyed = false;

  constructor() {
    ensureAvPlayerElement();
  }

  private clearStartTimer(): void {
    if (this.startTimer !== null) {
      window.clearTimeout(this.startTimer);
      this.startTimer = null;
    }
  }

  private emitStatus(status: PlayerStatus): void {
    for (const cb of this.statusListeners) cb(status);
  }

  private emitError(message: string): void {
    this.emitStatus('error');
    for (const cb of this.errorListeners) cb(message);
  }

  private closeCurrent(): void {
    this.clearStartTimer();
    closeAvPlayNativeSession();
  }

  async load(url: string): Promise<void> {
    if (this.destroyed) return;
    if (typeof webapis === 'undefined' || !webapis.avplay) {
      this.emitError('Tizen AVPlay API is unavailable');
      return;
    }

    ensureAvPlayerElement();
    this.closeCurrent();
    this.emitStatus('loading');

    try {
      webapis.avplay.open(url);
      webapis.avplay.setDisplayRect(0, 0, 1920, 1080);
      webapis.avplay.setDisplayMethod('PLAYER_DISPLAY_MODE_AUTO_ASPECT_RATIO');

      webapis.avplay.setListener({
        onbufferingstart: () => {
          if (!this.destroyed) this.emitStatus('buffering');
        },
        onbufferingcomplete: () => {
          if (!this.destroyed) {
            this.clearStartTimer();
            this.emitStatus('playing');
          }
        },
        onerror: (eventId) => {
          this.clearStartTimer();
          this.emitError(`AVPlay error: ${String(eventId)}`);
        },
      });

      this.startTimer = window.setTimeout(() => {
        this.emitError('AVPlay stream preparation timed out');
      }, STREAM_START_TIMEOUT_MS);

      await new Promise<void>((resolve, reject) => {
        webapis.avplay.prepareAsync(
          () => {
            if (this.destroyed) {
              resolve();
              return;
            }
            this.clearStartTimer();
            webapis.avplay.play();
            this.emitStatus('playing');
            resolve();
          },
          (err) => {
            this.clearStartTimer();
            reject(new Error(String(err || 'AVPlay prepareAsync failed')));
          }
        );
      });
    } catch (err) {
      this.clearStartTimer();
      this.emitError(
        err instanceof Error ? err.message : 'AVPlay load failed'
      );
    }
  }

  play(): void {
    if (typeof webapis === 'undefined' || !webapis.avplay) return;
    try {
      webapis.avplay.play();
      this.emitStatus('playing');
    } catch {
      // Ignore invalid state errors
    }
  }

  pause(): void {
    if (typeof webapis === 'undefined' || !webapis.avplay) return;
    try {
      webapis.avplay.pause();
      this.emitStatus('paused');
    } catch {
      // Ignore invalid state errors
    }
  }

  setQuality(_levelIndex: number): void {
    // Explicit quality tiers on Prism switch stream URLs via PlayerOverlay
  }

  destroy(options?: { deferTeardown?: boolean }): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.clearStartTimer();
    this.errorListeners.clear();
    this.statusListeners.clear();

    const el = document.getElementById(AV_PLAYER_DOM_ID);
    if (options?.deferTeardown && typeof window !== 'undefined') {
      if (el) {
        el.style.display = 'none';
      }
      cancelDeferredTeardown();
      const scheduleStop = () => {
        pendingDeferredTeardownRaf = null;
        pendingDeferredTeardownTimer = window.setTimeout(() => {
          pendingDeferredTeardownTimer = null;
          closeAvPlayNativeSession();
        }, 60);
      };
      if (typeof window.requestAnimationFrame === 'function') {
        pendingDeferredTeardownRaf = window.requestAnimationFrame(scheduleStop);
      } else {
        scheduleStop();
      }
      return;
    }

    this.closeCurrent();
    el?.remove();
  }

  onError(callback: (message: string) => void): () => void {
    this.errorListeners.add(callback);
    return () => this.errorListeners.delete(callback);
  }

  onStatusChange(callback: (status: PlayerStatus) => void): () => void {
    this.statusListeners.add(callback);
    return () => this.statusListeners.delete(callback);
  }
}
