import { useSyncExternalStore } from "react";
import { ignoreGoogleMapsErrors, reportError } from "./errorReporting";
import { hasOpenForm, pageAge } from "./pageRefresh";

// Google can refuse to draw a map after its script has loaded. It does that to a page that has been
// open for weeks, as well as for a problem with the API key. It then replaces the methods of
// everything in google.maps with ones that do nothing, so maps can't be used again until the page
// is reloaded, and anything that tries to can crash (TRIRATNA-DIRECTORY-P and Q).
//
// Reloading gets a fresh copy of the script, which is all an old page needs. If Google refuses
// again soon afterwards then reloading doesn't help, so maps are shown as unavailable instead.
export type MapsRefusal = "reloading" | "unavailable";

const RELOADED_AT_KEY = "mapsRefusedReloadedAt";
// Long enough not to reload over and over, but short enough that an app that stays open for weeks
// can recover the same way the next time
const RELOAD_INTERVAL_MS = 60 * 60_000;

let refusal: MapsRefusal | undefined;
const listeners = new Set<() => void>();

export function getMapsRefusal() {
  return refusal;
}

export function useMapsRefusal() {
  return useSyncExternalStore(subscribe, getMapsRefusal);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function handleMapsRefused(reload = () => window.location.reload()) {
  if (refusal) {
    return;
  }
  ignoreGoogleMapsErrors();

  if (!hasOpenForm() && navigator.onLine && recordReload()) {
    refusal = "reloading";
    reload();
  } else {
    refusal = "unavailable";
    reportError(
      "Google refused to show the map",
      new Error("Google refused to show the map"),
      {
        path: window.location.pathname,
        pageAgeHours: Math.round(pageAge() / (60 * 60_000)),
      }
    );
  }
  listeners.forEach((listener) => listener());
}

// Whether it's fine to reload. Without somewhere to record it there would be nothing to stop it
// reloading forever, so then it isn't.
function recordReload() {
  try {
    const reloadedAt = Number(sessionStorage.getItem(RELOADED_AT_KEY) ?? 0);
    if (Date.now() - reloadedAt < RELOAD_INTERVAL_MS) {
      return false;
    }
    sessionStorage.setItem(RELOADED_AT_KEY, String(Date.now()));
    return true;
  } catch {
    return false;
  }
}

declare global {
  interface Window {
    gm_authFailure?: () => void;
  }
}

// Google calls window.gm_authFailure when it refuses. The maps library sets that itself as it loads
// Google's script, replacing anything already there, so this keeps the library's and calls both.
// It's called before anything has had the chance to crash.
export function watchForMapsRefusal() {
  let libraryHandler = window.gm_authFailure;
  Object.defineProperty(window, "gm_authFailure", {
    configurable: true,
    get: () => () => {
      handleMapsRefused();
      libraryHandler?.();
    },
    set: (handler) => {
      libraryHandler = handler;
    },
  });
}
