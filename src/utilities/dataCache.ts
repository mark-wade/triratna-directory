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
      request.onsuccess = () => {
        const db = request.result;
        // The browser can close the connection itself, e.g. iOS while the app is suspended
        db.onclose = forgetDb;
        resolve(db);
      };
      request.onerror = () => reject(request.error);
    });
    // Allow a later call to try again rather than being stuck with the failure
    dbPromise.catch(forgetDb);
  }
  return dbPromise;
}

function forgetDb() {
  dbPromise = undefined;
}

// The browser abandoned the transaction without giving a reason. In practice this is iOS cutting
// the connection while the app is suspended (TRIRATNA-DIRECTORY-B: a write started, and was
// abandoned 50 minutes later when the app came back). Nothing is actually wrong, so it isn't
// reported.
class InterruptedError extends Error {
  constructor() {
    super("IndexedDB transaction interrupted");
    this.name = "InterruptedError";
  }
}

// The connection was lost, so trying again with a new one should work
function isLostConnection(error: unknown) {
  return (
    error instanceof InterruptedError ||
    (error instanceof DOMException && error.name === "InvalidStateError")
  );
}

async function withStore<T>(
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore) => IDBRequest<T>,
  retry = true
): Promise<T> {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, mode);
      const request = operation(transaction.objectStore(STORE_NAME));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onerror = transaction.onabort = () =>
        reject(transaction.error ?? new InterruptedError());
    });
  } catch (error) {
    // Never keep using a connection that may be dead - later calls would all fail too
    forgetDb();
    if (retry && isLostConnection(error)) {
      return withStore(mode, operation, false);
    }
    throw error;
  }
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
    if (!(error instanceof InterruptedError)) {
      reportError("Could not read cached data", error);
    }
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
    // If interrupted, the data is cached the next time it is refreshed
    if (!(error instanceof InterruptedError)) {
      reportError("Could not cache data", error);
    }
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
