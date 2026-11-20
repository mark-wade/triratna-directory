import { reportError } from "./errorReporting";

// People tend to add the app to their home screen and never reload it, so a new deploy would
// otherwise never reach them. The service worker downloads a new version in the background; this
// switches to it (by reloading) only at moments when that won't interrupt anyone:
//
// - when the app starts, if a new version was downloaded last time - before anyone has touched it
// - when the app comes back to the foreground, if one has been downloaded since
//
// Each time the app comes back to the foreground it also checks for a new version, so it is ready
// to switch to the next time.
export function registerServiceWorker() {
  // Not in development, where a cached app would hide changes being made
  if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) {
    return;
  }

  // Only reload when a new version takes over from an old one - not when the very first service
  // worker starts controlling the page, which changes nothing
  const hadController = navigator.serviceWorker.controller !== null;
  let reloading = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (hadController && !reloading) {
      reloading = true;
      window.location.reload();
    }
  });

  navigator.serviceWorker
    .register(new URL("../service-worker.ts", import.meta.url), {
      type: "module",
    })
    .then((registration) => {
      activateWaitingVersion(registration);

      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") {
          activateWaitingVersion(registration);
          registration.update().catch(() => {
            // Offline or the server is unreachable - try again next time
          });
        }
      });
    })
    .catch((error) => reportError("Could not register service worker", error));
}

function activateWaitingVersion(registration: ServiceWorkerRegistration) {
  // Only when an old version is running - a first install activates by itself
  if (registration.waiting && navigator.serviceWorker.controller) {
    registration.waiting.postMessage("skipWaiting");
  }
}
