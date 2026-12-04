import Hls from 'hls.js';
import type { PlayerAdapter, PlayerStatus } from './PlayerAdapter';

const STREAM_START_TIMEOUT_MS = 12000;

export class HlsWebEngine implements PlayerAdapter {
  readonly engineName = 'hls.js' as const;

  private readonly video: HTMLVideoElement;
  private hls: Hls | null = null;
  private errorListeners = new Set<(message: string) => void>();
  private statusListeners = new Set<(status: PlayerStatus) => void>();
  private startTimer: number | null = null;
  private destroyed = false;

  constructor(videoElement: HTMLVideoElement) {
    this.video = videoElement;
    this.bindVideoEvents();
  }

  private bindVideoEvents(): void {
    this.video.addEventListener('playing', this.handlePlaying);
    this.video.addEventListener('pause', this.handlePause);
    this.video.addEventListener('waiting', this.handleWaiting);
    this.video.addEventListener('error', this.handleVideoError);
  }

  private unbindVideoEvents(): void {
    this.video.removeEventListener('playing', this.handlePlaying);
    this.video.removeEventListener('pause', this.handlePause);
    this.video.removeEventListener('waiting', this.handleWaiting);
    this.video.removeEventListener('error', this.handleVideoError);
  }

  private handlePlaying = (): void => {
    this.clearStartTimer();
    this.emitStatus('playing');
  };

  private handlePause = (): void => {
    if (!this.destroyed && this.video.readyState >= 2) {
      this.emitStatus('paused');
    }
  };

  private handleWaiting = (): void => {
    if (!this.destroyed) {
      this.emitStatus('buffering');
    }
  };

  private handleVideoError = (): void => {
    this.clearStartTimer();
    this.emitError('HTML5 video playback error');
  };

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

  private cleanupInstance(): void {
    this.clearStartTimer();
    if (this.hls) {
      this.hls.destroy();
      this.hls = null;
    }
    this.video.removeAttribute('src');
    this.video.load();
  }

  async load(url: string): Promise<void> {
    if (this.destroyed) return;
    this.cleanupInstance();
    this.emitStatus('loading');

    this.startTimer = window.setTimeout(() => {
      this.emitError('Stream connection timed out');
    }, STREAM_START_TIMEOUT_MS);

    if (Hls.isSupported()) {
      const hls = new Hls({
        enableWorker: true,
        lowLatencyMode: true,
        maxBufferLength: 20,
        backBufferLength: 10,
      });
      this.hls = hls;

      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (!data.fatal) return;
        this.clearStartTimer();
        if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
          hls.recoverMediaError();
          return;
        }
        this.emitError(
          `HLS fatal error (${data.type}: ${data.details ?? 'unknown'})`
        );
      });

      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        void this.video.play().catch(() => {
          // Autoplay may be gated by browser policy until user gesture
        });
      });

      hls.loadSource(url);
      hls.attachMedia(this.video);
      return;
    }

    // Native HLS fallback (e.g., Safari)
    if (this.video.canPlayType('application/vnd.apple.mpegurl')) {
      this.video.src = url;
      await this.video.play().catch(() => {});
      return;
    }

    this.clearStartTimer();
    this.emitError('HLS playback is not supported in this browser');
  }

  play(): void {
    void this.video.play().catch(() => {});
  }

  pause(): void {
    this.video.pause();
  }

  setQuality(levelIndex: number): void {
    if (this.hls) {
      this.hls.currentLevel = levelIndex;
    }
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.cleanupInstance();
    this.unbindVideoEvents();
    this.errorListeners.clear();
    this.statusListeners.clear();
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
