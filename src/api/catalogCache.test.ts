import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CATALOG_TTL_MS, isCatalogStale } from './catalogCache';
import * as cacheModule from './catalogCache';
import { loadCatalogWithSWR } from './iptvOrgService';
import type { CatalogSnapshot } from '../types/channel';

describe('catalogCache & SWR loader', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('evaluates 12-hour TTL staleness accurately', () => {
    const now = 1_700_000_000_000;
    expect(isCatalogStale(null, now)).toBe(true);
    expect(isCatalogStale({ updatedAt: now - (CATALOG_TTL_MS - 1000) }, now)).toBe(
      false
    );
    expect(isCatalogStale({ updatedAt: now - CATALOG_TTL_MS }, now)).toBe(true);
  });

  it('returns cached snapshot immediately and skips network when fresh', async () => {
    const freshSnapshot: CatalogSnapshot = {
      channels: [],
      availableLanguages: [{ code: 'tam', name: 'Tamil', channelCount: 10 }],
      categories: [],
      updatedAt: Date.now(),
    };

    vi.spyOn(cacheModule, 'readCatalogCache').mockResolvedValue(freshSnapshot);
    const fetchSpy = vi.spyOn(globalThis, 'fetch');

    const onCached = vi.fn();
    const onRefreshed = vi.fn();

    await loadCatalogWithSWR({ onCached, onRefreshed });

    expect(onCached).toHaveBeenCalledWith(freshSnapshot);
    expect(onRefreshed).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
