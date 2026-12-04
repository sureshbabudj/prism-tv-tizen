import type { CatalogSnapshot } from '../types/channel';

export const CATALOG_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

const DB_NAME = 'prism-tv-cache';
const DB_VERSION = 1;
const STORE_NAME = 'catalog';
const SNAPSHOT_KEY = 'iptv-org-snapshot';
const LS_FALLBACK_KEY = 'prism_tv_catalog_snapshot_v1';

export function isCatalogStale(
  snapshot: Pick<CatalogSnapshot, 'updatedAt'> | null | undefined,
  now = Date.now()
): boolean {
  if (!snapshot) return true;
  return now - snapshot.updatedAt >= CATALOG_TTL_MS;
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB open failed'));
  });
}

export async function readCatalogCache(): Promise<CatalogSnapshot | null> {
  if (typeof indexedDB !== 'undefined') {
    try {
      const db = await openDatabase();
      const snapshot = await new Promise<CatalogSnapshot | null>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.get(SNAPSHOT_KEY);
        req.onsuccess = () => resolve((req.result as CatalogSnapshot | undefined) ?? null);
        req.onerror = () => reject(req.error ?? new Error('IndexedDB read failed'));
      });
      db.close();
      if (snapshot) return snapshot;
    } catch {
      // Fall through to localStorage fallback
    }
  }

  if (typeof localStorage !== 'undefined') {
    try {
      const raw = localStorage.getItem(LS_FALLBACK_KEY);
      if (!raw) return null;
      return JSON.parse(raw) as CatalogSnapshot;
    } catch {
      return null;
    }
  }

  return null;
}

export async function writeCatalogCache(snapshot: CatalogSnapshot): Promise<void> {
  if (typeof indexedDB !== 'undefined') {
    try {
      const db = await openDatabase();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const req = store.put(snapshot, SNAPSHOT_KEY);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error ?? new Error('IndexedDB write failed'));
      });
      db.close();
      return;
    } catch {
      // Fall through to localStorage fallback
    }
  }

  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(snapshot));
    } catch {
      // Ignore quota exceeded in fallback storage
    }
  }
}

export async function clearCatalogCache(): Promise<void> {
  if (typeof indexedDB !== 'undefined') {
    try {
      const db = await openDatabase();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const req = tx.objectStore(STORE_NAME).delete(SNAPSHOT_KEY);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });
      db.close();
    } catch {
      // Ignore
    }
  }

  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.removeItem(LS_FALLBACK_KEY);
    } catch {
      // Ignore
    }
  }
}
