import type {
  CatalogSnapshot,
  RawBlocklistEntry,
  RawCategory,
  RawChannel,
  RawFeed,
  RawLanguage,
  RawLogo,
  RawStream,
} from '../types/channel';
import {
  isCatalogStale,
  readCatalogCache,
  writeCatalogCache,
} from './catalogCache';
import {
  normalizeAndGroupChannels,
  type NormalizationInput,
  type NormalizationOptions,
  type NormalizationResult,
} from './channelNormalizer';
import type {
  WorkerRequestMessage,
  WorkerResponseMessage,
} from '../workers/catalogWorker';
import CatalogWorker from '../workers/catalogWorker?worker&inline';

const DEFAULT_API_BASE = 'https://iptv-org.github.io/api';

let workerSeq = 0;

async function fetchJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal });
  if (!response.ok) {
    throw new Error(`Failed to fetch ${url}: HTTP ${response.status}`);
  }
  return (await response.json()) as T;
}

/**
 * Runs normalization inside a dedicated Web Worker when available so the TV UI
 * thread stays responsive at 60fps during startup refreshes.
 */
export function runNormalizationInWorker(
  payload: NormalizationInput,
  options?: NormalizationOptions
): Promise<NormalizationResult> {
  if (typeof Worker === 'undefined') {
    return Promise.resolve(normalizeAndGroupChannels(payload, options));
  }

  return new Promise((resolve, reject) => {
    const requestId = ++workerSeq;
    let worker: Worker;
    try {
      worker = new CatalogWorker();
    } catch {
      resolve(normalizeAndGroupChannels(payload, options));
      return;
    }

    const cleanup = () => {
      worker.terminate();
    };

    worker.onmessage = (event: MessageEvent<WorkerResponseMessage>) => {
      if (event.data.id !== requestId) return;
      cleanup();
      if (event.data.error || !event.data.result) {
        reject(new Error(event.data.error ?? 'Empty worker result'));
        return;
      }
      resolve(event.data.result);
    };

    worker.onerror = (err) => {
      cleanup();
      // Fallback safely to main thread if worker bundling fails on an older runtime
      try {
        resolve(normalizeAndGroupChannels(payload, options));
      } catch {
        reject(new Error(err.message || 'Catalog worker failed'));
      }
    };

    const message: WorkerRequestMessage = {
      id: requestId,
      payload,
      options,
    };
    worker.postMessage(message);
  });
}

export interface FetchCatalogOptions extends NormalizationOptions {
  apiBaseUrl?: string;
  signal?: AbortSignal;
}

/**
 * Downloads iptv-org datasets, normalizes & deduplicates them in a Web Worker,
 * and persists the fresh snapshot to IndexedDB.
 */
export async function fetchAndBuildCatalog(
  options: FetchCatalogOptions = {}
): Promise<CatalogSnapshot> {
  const base = options.apiBaseUrl ?? DEFAULT_API_BASE;

  // Fetch metadata in two batches and strip unused fields immediately to keep TV RAM low
  const [rawChannels, rawCategories, rawLanguages, rawBlocklist] =
    await Promise.all([
      fetchJson<RawChannel[]>(`${base}/channels.json`, options.signal),
      fetchJson<RawCategory[]>(`${base}/categories.json`, options.signal),
      fetchJson<RawLanguage[]>(`${base}/languages.json`, options.signal),
      fetchJson<RawBlocklistEntry[]>(`${base}/blocklist.json`, options.signal).catch(
        () => [] as RawBlocklistEntry[]
      ),
    ]);

  const blockedSet = new Set<string>();
  const blocklist: RawBlocklistEntry[] = [];
  for (const entry of rawBlocklist) {
    if (entry.channel) {
      blockedSet.add(entry.channel);
      blocklist.push({ channel: entry.channel });
    }
  }

  const channels: RawChannel[] = [];
  for (const ch of rawChannels) {
    if (ch.is_nsfw || ch.closed || blockedSet.has(ch.id)) continue;
    channels.push({
      id: ch.id,
      name: ch.name,
      country: ch.country,
      categories: ch.categories,
      is_nsfw: false,
      logo: ch.logo ?? undefined,
      languages: ch.languages,
    });
  }

  const [rawStreams, rawFeeds, rawLogos] = await Promise.all([
    fetchJson<RawStream[]>(`${base}/streams.json`, options.signal),
    fetchJson<RawFeed[]>(`${base}/feeds.json`, options.signal),
    fetchJson<RawLogo[]>(`${base}/logos.json`, options.signal),
  ]);

  const streams: RawStream[] = rawStreams.map((s) => ({
    channel: s.channel,
    title: s.title,
    url: s.url,
    quality: s.quality ?? undefined,
    referrer: s.referrer ?? undefined,
    user_agent: s.user_agent ?? undefined,
    labels: s.labels,
  }));

  const feeds: RawFeed[] = [];
  for (const f of rawFeeds) {
    if (!f.channel || !f.languages?.length) continue;
    feeds.push({
      channel: f.channel,
      id: f.id,
      name: f.name,
      languages: f.languages,
    });
  }

  const logos: RawLogo[] = [];
  for (const l of rawLogos) {
    if (!l.channel || !l.url || l.in_use === false) continue;
    logos.push({
      channel: l.channel,
      feed: l.feed ?? null,
      in_use: true,
      width: l.width,
      height: l.height,
      url: l.url,
    });
  }

  const normalized = await runNormalizationInWorker(
    {
      channels,
      streams,
      feeds,
      logos,
      categories: rawCategories,
      languages: rawLanguages,
      blocklist,
    },
    { languageFilter: options.languageFilter }
  );

  const snapshot: CatalogSnapshot = {
    ...normalized,
    updatedAt: Date.now(),
  };

  await writeCatalogCache(snapshot);
  return snapshot;
}

export interface SwrCatalogCallbacks {
  onCached: (snapshot: CatalogSnapshot) => void;
  onRefreshed: (snapshot: CatalogSnapshot) => void;
  onRefreshError?: (error: Error) => void;
}

export interface SwrCatalogOptions extends FetchCatalogOptions {
  forceRefresh?: boolean;
}

/**
 * Stale-While-Revalidate loader:
 * 1. Immediately emits cached catalog (<100ms) when available.
 * 2. Silently refreshes from iptv-org if cache is missing, >12h old, or forced.
 */
export async function loadCatalogWithSWR(
  callbacks: SwrCatalogCallbacks,
  options: SwrCatalogOptions = {}
): Promise<void> {
  const cached = await readCatalogCache();
  if (cached) {
    callbacks.onCached(cached);
  }

  const shouldRefresh =
    options.forceRefresh === true || isCatalogStale(cached);

  if (!shouldRefresh) {
    return;
  }

  try {
    const fresh = await fetchAndBuildCatalog(options);
    callbacks.onRefreshed(fresh);
  } catch (err) {
    const error = err instanceof Error ? err : new Error('Catalog refresh failed');
    if (callbacks.onRefreshError) {
      callbacks.onRefreshError(error);
    } else if (!cached) {
      throw error;
    }
  }
}
