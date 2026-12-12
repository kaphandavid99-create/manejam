/**
 * Minimal IndexedDB wrapper for offline support.
 * Stores:
 *  - "cache":    key/value snapshots of server data for offline reads ({ key, data, savedAt })
 *  - "queue":    pending mutations waiting to sync ({ id, type, payload, createdAt, attempts })
 *  - "conflicts": mutations the server rejected due to a version conflict
 *  - "meta":     small key/value metadata (e.g. last sync time)
 */

const DB_NAME = "manejam-offline";
const DB_VERSION = 1;

export type StoreName = "cache" | "queue" | "conflicts" | "meta";

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") return Promise.reject(new Error("IndexedDB unavailable"));
  dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains("cache")) db.createObjectStore("cache", { keyPath: "key" });
      if (!db.objectStoreNames.contains("queue")) {
        const q = db.createObjectStore("queue", { keyPath: "id" });
        q.createIndex("createdAt", "createdAt");
      }
      if (!db.objectStoreNames.contains("conflicts")) {
        const c = db.createObjectStore("conflicts", { keyPath: "id" });
        c.createIndex("createdAt", "createdAt");
      }
      if (!db.objectStoreNames.contains("meta")) db.createObjectStore("meta", { keyPath: "key" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

function run<T>(store: StoreName, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(store, mode);
        const req = fn(tx.objectStore(store));
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      })
  );
}

export function idbGet<T>(store: StoreName, key: string): Promise<T | undefined> {
  return run<T>(store, "readonly", (s) => s.get(key));
}

export function idbPut<T>(store: StoreName, value: T): Promise<IDBValidKey> {
  return run<IDBValidKey>(store, "readwrite", (s) => s.put(value));
}

export function idbDelete(store: StoreName, key: string): Promise<undefined> {
  return run<undefined>(store, "readwrite", (s) => s.delete(key));
}

export function idbAll<T>(store: StoreName): Promise<T[]> {
  return run<T[]>(store, "readonly", (s) => s.getAll() as IDBRequest<T[]>);
}

export function idbClear(store: StoreName): Promise<undefined> {
  return run<undefined>(store, "readwrite", (s) => s.clear());
}

/* ---- typed helpers ---- */

export interface CacheEntry {
  key: string;
  data: unknown;
  savedAt: number;
}

export function cachePut(key: string, data: unknown) {
  return idbPut<CacheEntry>("cache", { key, data, savedAt: Date.now() });
}

export function cacheGet<T>(key: string): Promise<{ data: T; savedAt: number } | null> {
  return idbGet<CacheEntry>("cache", key).then((e) => (e ? { data: e.data as T, savedAt: e.savedAt } : null));
}
