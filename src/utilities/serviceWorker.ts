import { reportError } from "./errorReporting";
import {
  hasOpenForm,
  reloadOnNewVersion,
  shouldRefreshOldPage,
} from "./pageRefresh";
import { registrationDetails, shouldReportFailure } from "./registrationFailure";

// People tend to add the app to their home screen and never reload it, so a new deploy would
// otherwise never reach them. The service worker downloads a new version in the background; this
// switches to it (by reloading) only at moments when that won't interrupt anyone:
//
// - when the app starts, if a new version was downloaded last time - before anyone has touched it
// - when the app comes back to the foreground, if one has been downloaded since
//
// Each time the app comes back to the foreground it also checks for a new version, so it is ready
// to switch to the next time (or, if registering failed, tries registering again).
//
// A page that has been open for too long is also reloaded when it comes back to the foreground,
// even without a new version (see pageRefresh.ts). Neither happens while a form is open.
export function registerServiceWorker() {
  // Not in development, where a cached app would hide changes being made
  if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) {
    return;
  }

  const reloadIfReady = reloadOnNewVersion(navigator.serviceWorker, () =>
    window.location.reload()
  );

  // Registering downloads service-worker.js, which can fail on a dropped connection or if iOS
  // suspends the app mid-download. The app works without it (just not offline), so a failure is
  // retried the next time the app comes back to the foreground rather than waiting for it to be
  // restarted. Only the first failure is reported, so a device that is offline for a while doesn't
  // send a report every time it is opened.
  let registration: ServiceWorkerRegistration | undefined;
  let registering = false;
  let reportedFailure = false;

  function register() {
    registering = true;
    navigator.serviceWorker
      // Parcel only builds this as a service worker (with its list of files) when the URL is
      // written inline here
      .register(new URL("../service-worker.ts", import.meta.url), {
        type: "module",
      })
      .then((newRegistration) => {
        registration = newRegistration;
        activateWaitingVersion(newRegistration);
      })
      .catch(async (error) => {
        if (!reportedFailure && shouldReportFailure(error)) {
          reportedFailure = true;
          reportError(
            "Could not register service worker",
            error,
            await registrationDetails()
          );
        }
      })
      .finally(() => (registering = false));
  }

  register();

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible") {
      return;
    }
    if (reloadIfReady()) {
      return;
    }
    // Switching to a waiting version reloads the page too, so there's no need to do both
    if (!registration?.waiting && shouldRefreshOldPage() && !hasOpenForm()) {
      window.location.reload();
      return;
    }
    if (!registration) {
      if (!registering) {
        register();
      }
      return;
    }
    activateWaitingVersion(registration);
    registration.update().catch(() => {
      // Offline or the server is unreachable - try again next time
    });
  });
}

function activateWaitingVersion(registration: ServiceWorkerRegistration) {
  // Only when an old version is running - a first install activates by itself
  if (
    registration.waiting &&
    navigator.serviceWorker.controller &&
    !hasOpenForm()
  ) {
    registration.waiting.postMessage("skipWaiting");
  }
}
