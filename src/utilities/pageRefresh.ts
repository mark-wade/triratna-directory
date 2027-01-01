// Decides when to reload the page. Kept out of serviceWorker.ts so that it can be tested, as Jest
// can't load import.meta.

// A home screen app can stay open in the background for weeks, and not everything on the page
// lasts that long - Google refuses to draw a map for one that loaded weeks ago
// (TRIRATNA-DIRECTORY-P and Q). Google doesn't say how long is too long, so this is cautious.
export const MAX_PAGE_AGE_MS = 24 * 60 * 60_000;

const loadedAt = Date.now();

export function pageAge() {
  return Date.now() - loadedAt;
}

// Only when the service worker can serve the page from its cache and there is a connection for
// everything else, so that a page that works is never swapped for one that can't load
export function shouldRefreshOldPage() {
  return (
    pageAge() > MAX_PAGE_AGE_MS &&
    navigator.onLine &&
    navigator.serviceWorker?.controller != null
  );
}

// Forms are only on the page while their dialog is open, and reloading would lose what has been
// typed into them - e.g. after switching to another app to copy an address
export function hasOpenForm() {
  return document.querySelector("form") !== null;
}

// Reloads when a new version of the service worker takes over from an old one - but not when the
// very first one starts controlling the page, which changes nothing. If a form is open it waits for
// the returned function to be called, which reports whether it is reloading.
export function reloadOnNewVersion(
  serviceWorker: Pick<ServiceWorkerContainer, "controller" | "addEventListener">,
  reload: () => void
) {
  let hadController = serviceWorker.controller !== null;
  let newVersion = false;
  let reloading = false;

  function reloadIfReady() {
    if (newVersion && !reloading && !hasOpenForm()) {
      reloading = true;
      reload();
    }
    return reloading;
  }

  serviceWorker.addEventListener("controllerchange", () => {
    // The page may have been open since before the first one, and stay open for many after it
    newVersion = hadController;
    hadController = true;
    reloadIfReady();
  });

  return reloadIfReady;
}
