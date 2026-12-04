// Kept out of serviceWorker.ts so that it can be tested, as Jest can't load import.meta.

// Whether a failed registration is worth reporting.
//
// The browser itself only ever fails a registration with a TypeError (e.g. the script couldn't be
// downloaded) or a DOMException (e.g. SecurityError). Anything else comes from a script that has
// replaced navigator.serviceWorker.register, and refusing is its choice rather than a bug - e.g.
// Google's crawler, which rejects with Error("Rejected") (TRIRATNA-DIRECTORY-C). Its replacement
// passes for the browser's own function, so this goes by what it rejects with instead.
//
// Only a home screen app is reported. That is where offline support matters, and where the
// browser always supports it. Apps that show web pages themselves - a link opened inside a mail or
// messaging app, other iPhone browsers, Mac apps - generally can't run service workers at all, so
// they fail every time they open the app (TRIRATNA-DIRECTORY-A). The app still works there, just
// not offline.
export function shouldReportFailure(error: unknown) {
  return isBrowserFailure(error) && isHomeScreenApp();
}

export function isBrowserFailure(error: unknown) {
  return error instanceof TypeError || error instanceof DOMException;
}

export function isHomeScreenApp() {
  return (
    window.matchMedia?.("(display-mode: standalone)").matches === true ||
    (navigator as { standalone?: boolean }).standalone === true
  );
}

// What it takes to tell a harmless failure from one that leaves the app without offline support.
// A device that already has a working service worker still checks for a new one each time it
// registers, and only that check has failed. Sentry doesn't otherwise know the browser, as
// headers aren't sent.
export async function registrationDetails() {
  const registration = await navigator.serviceWorker
    .getRegistration()
    .catch(() => undefined);
  return {
    online: navigator.onLine,
    controlled: navigator.serviceWorker.controller !== null,
    registration: registration
      ? {
          active: registration.active?.state ?? null,
          waiting: registration.waiting?.state ?? null,
          installing: registration.installing?.state ?? null,
        }
      : null,
    homeScreen: isHomeScreenApp(),
    userAgent: navigator.userAgent,
  };
}
