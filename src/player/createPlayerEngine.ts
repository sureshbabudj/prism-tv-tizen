import { AvPlayEngine } from './AvPlayEngine';
import { HlsWebEngine } from './HlsWebEngine';
import { isTizenAvPlayAvailable, type PlayerAdapter } from './PlayerAdapter';

export { isTizenAvPlayAvailable };

/**
 * Selects hardware AVPlay on physical Samsung Tizen TVs, or hls.js on macOS/Simulator.
 */
export function createPlayerEngine(
  videoElement: HTMLVideoElement | null
): PlayerAdapter {
  if (isTizenAvPlayAvailable()) {
    return new AvPlayEngine();
  }
  if (!videoElement) {
    throw new Error('HTMLVideoElement is required for HlsWebEngine');
  }
  return new HlsWebEngine(videoElement);
}
