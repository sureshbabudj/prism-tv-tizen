import type { StreamSource } from '../types/channel';

export type PlayerStatus =
  | 'idle'
  | 'loading'
  | 'buffering'
  | 'playing'
  | 'paused'
  | 'error';

export interface PlayerAdapter {
  readonly engineName: 'avplay' | 'hls.js';
  load(url: string): Promise<void>;
  play(): void;
  pause(): void;
  setQuality(levelIndex: number): void;
  destroy(options?: { deferTeardown?: boolean }): void;
  onError(callback: (message: string) => void): () => void;
  onStatusChange(callback: (status: PlayerStatus) => void): () => void;
}

export function isTizenAvPlayAvailable(): boolean {
  return (
    typeof webapis !== 'undefined' &&
    typeof webapis.avplay !== 'undefined'
  );
}

/**
 * Selects the highest available stream quality <= 1080p first (e.g., 1080p,
 * or highest available < 1080p such as 720p / 576p / 480p).
 */
export function selectPreferredStreamIndex(streams: StreamSource[]): number {
  if (streams.length === 0) return 0;

  let bestIndex = 0;
  let bestScore = -1;

  for (let i = 0; i < streams.length; i++) {
    const score = streams[i]?.qualityScore ?? 0;
    if (score <= 1080 && score > bestScore) {
      bestScore = score;
      bestIndex = i;
    }
  }

  return bestIndex;
}

/**
 * Finds the next untried lower/alternative stream index for automatic failover.
 */
export function getNextFailoverIndex(
  streams: StreamSource[],
  currentIndex: number,
  failedIndices: ReadonlySet<number>
): number | null {
  for (let i = currentIndex + 1; i < streams.length; i++) {
    if (!failedIndices.has(i)) return i;
  }
  for (let i = 0; i < streams.length; i++) {
    if (i !== currentIndex && !failedIndices.has(i)) return i;
  }
  return null;
}
