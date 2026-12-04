export interface CapturedScreenshot {
  dataUrl: string;
  filename: string;
  width: number;
  height: number;
}

const TARGET_WIDTH = 1920;
const TARGET_HEIGHT = 1080;

// 1x1 transparent PNG fallback when a third-party channel logo blocks CORS canvas export
const TRANSPARENT_PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

export function formatScreenshotFilename(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = [
    now.getFullYear(),
    pad(now.getMonth() + 1),
    pad(now.getDate()),
    '-',
    pad(now.getHours()),
    pad(now.getMinutes()),
    pad(now.getSeconds()),
  ].join('');
  return `prism-${stamp}-1920x1080.png`;
}

function tryDrawActiveVideoFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number
): void {
  const video = document.querySelector('video');
  if (!video || video.readyState < 2 || video.videoWidth === 0) return;

  try {
    const videoAspect = video.videoWidth / video.videoHeight;
    const targetAspect = width / height;
    let drawW = width;
    let drawH = height;
    let drawX = 0;
    let drawY = 0;

    if (videoAspect > targetAspect) {
      drawH = width / videoAspect;
      drawY = (height - drawH) / 2;
    } else {
      drawW = height * videoAspect;
      drawX = (width - drawW) / 2;
    }

    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(video, drawX, drawY, drawW, drawH);
  } catch {
    // Ignore CORS-tainted video streams; UI/OSD layer still captures cleanly
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      window.setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms)
    ),
  ]);
}

/**
 * Renders an SVG data URL onto a 2D canvas without `requestAnimationFrame`
 * (html-to-image's `toCanvas` uses rAF, which pauses in background Chrome tabs).
 */
function drawSvgDataUrlToCanvas(
  ctx: CanvasRenderingContext2D,
  svgDataUrl: string,
  width: number,
  height: number
): Promise<void> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        ctx.drawImage(img, 0, 0, width, height);
        resolve();
      } catch (err) {
        reject(err instanceof Error ? err : new Error('Canvas drawImage failed'));
      }
    };
    img.onerror = () => reject(new Error('Failed to decode SVG screenshot'));
    img.src = svgDataUrl;
  });
}

/**
 * Captures the 1920x1080 Prism TV stage (plus active `<video>` frame if CORS allows)
 * as a PNG data URL suitable for saving on Mac or iPhone Safari.
 */
export async function capturePrismScreenshot(): Promise<CapturedScreenshot> {
  const stageEl = document.querySelector<HTMLElement>('.prism-tv-stage');
  if (!stageEl) {
    throw new Error('Prism TV stage element not found');
  }

  const { toSvg } = await import('html-to-image');

  const canvas = document.createElement('canvas');
  canvas.width = TARGET_WIDTH;
  canvas.height = TARGET_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to create 2D screenshot canvas');
  }

  ctx.fillStyle = '#08090d';
  ctx.fillRect(0, 0, TARGET_WIDTH, TARGET_HEIGHT);

  tryDrawActiveVideoFrame(ctx, TARGET_WIDTH, TARGET_HEIGHT);

  const captureOptions = {
    width: TARGET_WIDTH,
    height: TARGET_HEIGHT,
    pixelRatio: 1,
    skipFonts: true,
    imagePlaceholder: TRANSPARENT_PNG,
    fetchRequestInit: {
      cache: 'force-cache' as RequestCache,
      mode: 'cors' as RequestMode,
    },
    style: {
      transform: 'scale(1)',
      transformOrigin: 'top left',
    },
  };

  let svgDataUrl: string;
  try {
    svgDataUrl = await withTimeout(
      toSvg(stageEl, {
        ...captureOptions,
        filter: (node) =>
          !(node instanceof HTMLElement && node.classList.contains('hidden')),
      }),
      2000,
      'Full DOM SVG capture'
    );
  } catch {
    // Fast fallback: exclude external cross-origin channel logos & hidden DOM
    svgDataUrl = await withTimeout(
      toSvg(stageEl, {
        ...captureOptions,
        filter: (node) => {
          if (node instanceof HTMLElement && node.classList.contains('hidden')) {
            return false;
          }
          if (node instanceof HTMLImageElement) {
            const src = node.getAttribute('src') ?? '';
            return (
              src.startsWith('./') ||
              src.startsWith('data:') ||
              src.startsWith('/')
            );
          }
          return true;
        },
      }),
      3000,
      'Fast DOM SVG capture'
    );
  }

  await withTimeout(
    drawSvgDataUrlToCanvas(ctx, svgDataUrl, TARGET_WIDTH, TARGET_HEIGHT),
    3000,
    'SVG rasterization'
  );

  return {
    dataUrl: canvas.toDataURL('image/png'),
    filename: formatScreenshotFilename(),
    width: TARGET_WIDTH,
    height: TARGET_HEIGHT,
  };
}
