/// <reference lib="webworker" />
import { manifest, version } from "@parcel/service-worker";

// Lets the app open with no connection. Without this, a home screen app that iOS has closed in the
// background can't start again offline, because index.html and the bundle have to be fetched
// before any code runs - even though the data itself is cached in IndexedDB.
//
// Every file in the build (manifest) is cached under the build's version. A new deploy changes this
// file, so the browser installs the new version alongside the old one, and the page decides when to
// switch over (see utilities/serviceWorker.ts). Only this origin's files are handled - the API,
// photos and maps are fetched as normal.

declare const self: ServiceWorkerGlobalScope;

const CACHE_NAME = `app-${version}`;
const INDEX_URL = "/index.html";

// Safari runs one service worker job at a time, and an install that never finishes holds up every
// later one, so a download that stalls (on a dropped connection, or when the device sleeps) would
// stop the app ever updating again until Safari is quit. Giving up after this long fails the
// install instead, so the next check for a new version starts it again from scratch.
const INSTALL_TIMEOUT_MS = 2 * 60_000;

self.addEventListener("install", (event) => {
  // Cancelling the downloads doesn't stop caching one whose body has started arriving, so the
  // install is failed by the timeout itself rather than waiting for the downloads to give up
  const controller = new AbortController();
  let timeout: ReturnType<typeof setTimeout> | undefined;
  const timedOut = new Promise<never>((_, reject) => {
    timeout = setTimeout(() => {
      controller.abort();
      reject(new Error(`Install took longer than ${INSTALL_TIMEOUT_MS}ms`));
    }, INSTALL_TIMEOUT_MS);
  });

  const cacheEveryFile = caches.open(CACHE_NAME).then((cache) =>
    // "reload" so that a stale copy in the HTTP cache is never stored as the new version
    cache.addAll(
      [...new Set([INDEX_URL, ...manifest])]
        .filter((url) => !url.endsWith(".map"))
        .map((url) => new Request(url, { cache: "reload", signal: controller.signal }))
    )
  );

  event.waitUntil(
    Promise.race([cacheEveryFile, timedOut])
      .catch((error) => {
        // Don't leave part of this version cached - it's only switched to once all of it is there
        caches.delete(CACHE_NAME);
        throw error;
      })
      .finally(() => clearTimeout(timeout))
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

// Sent by the page when it is a good moment to switch to a waiting new version
self.addEventListener("message", (event) => {
  if (event.data === "skipWaiting") {
    self.skipWaiting();
  }
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) {
    return;
  }

  // Every page is the same single-page app, so any navigation gets the cached index.html, falling
  // back to the network if it somehow isn't cached
  if (request.mode === "navigate") {
    event.respondWith(
      caches
        .open(CACHE_NAME)
        .then((cache) => cache.match(INDEX_URL))
        .then((cached) => cached ?? fetch(request))
    );
    return;
  }

  event.respondWith(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.match(request))
      .then((cached) => cached ?? fetch(request))
  );
});
