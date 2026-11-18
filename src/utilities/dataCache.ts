import { ContactDetails, DataResponse } from "./types";
import { reportError } from "./errorReporting";

export const SCHEMA_VERSION = "2026-10-24";

// The data is cached in IndexedDB rather than localStorage because it outgrew Safari's localStorage
// quota (about half of Chrome's), which left every iPhone and iPad user without a cache, and so
// on the error screen whenever loading the data failed.
//
// The data, its time and schema version are one record, so they are always written together.
export interface CachedData {
  data: DataResponse;
  time: number;
  schemaVersion: string;
}

const DB_NAME = "triratna-directory";
const STORE_NAME = "cache";
const KEY = "data";
const LEGACY_LOCAL_STORAGE_KEYS = ["cacheData", "cacheTime", "cacheSchemaVersion"];

let dbPromise: Promise<IDBDatabase> | undefined;

function openDb(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(STORE_NAME);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    // Allow a later call to try again rather than being stuck with the failure
    dbPromise.catch(() => (dbPromise = undefined));
  }
  return dbPromise;
}

async function withStore<T>(
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
  const db = await openDb();
  return new Promise<T>((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, mode);
    const request = operation(transaction.objectStore(STORE_NAME));
    transaction.oncomplete = () => resolve(request.result);
    transaction.onerror = transaction.onabort = () =>
      reject(transaction.error ?? request.error);
  });
}

// Frees the space used by the cache from before it moved to IndexedDB
function removeLegacyCache() {
  try {
    LEGACY_LOCAL_STORAGE_KEYS.forEach((key) => localStorage.removeItem(key));
  } catch {
    // Not worth reporting - it's only wasted space
  }
}

// Resolves to undefined if there is no cache or it can't be read, in which case the data is
// fetched as normal
export async function readCachedData(): Promise<CachedData | undefined> {
  removeLegacyCache();
  try {
    return await withStore<CachedData | undefined>("readonly", (store) =>
      store.get(KEY)
    );
  } catch (error) {
    reportError("Could not read cached data", error);
    return undefined;
  }
}

// The cache is only an optimisation, so failing to write it must never stop the data being shown
export async function writeCachedData(data: DataResponse) {
  const cached: CachedData = {
    data,
    time: new Date().getTime(),
    schemaVersion: SCHEMA_VERSION,
  };
  try {
    await withStore("readwrite", (store) => store.put(cached, KEY));
  } catch (error) {
    reportError("Could not cache data", error);
  }
}

// Returns the updated data and caches it, so that a member's own change survives a reload rather
// than disappearing again until the next refresh
export function updateCachedOrderMemberContact(
  data: DataResponse,
  name: string,
  contact: ContactDetails
): DataResponse {
  const updatedData = {
    ...data,
    orderMembers: {
      ...data.orderMembers,
      [name]: { ...data.orderMembers[name], contact },
    },
  };
  writeCachedData(updatedData);
  return updatedData;
}
