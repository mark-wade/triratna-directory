import * as Sentry from "@sentry/react";

const dsn = process.env.SENTRY_DSN;

// Browsers cancel a view transition when another navigation starts before it finishes (e.g. a
// quick second tap), the viewport changes during it (e.g. the device is rotated), or the page takes
// too long to update (e.g. rendering a long list on a slow device). React Router doesn't handle the
// rejected promise, but the navigation itself still completes, so nothing is wrong from the user's
// point of view. Each browser words it differently, e.g.:
// - Safari: "Transition was skipped. New ViewTransition started"
// - Safari: "Transition was aborted because of invalid state. Viewport size changed"
// - Chrome: "Old view transition aborted by new view transition."
// - Chrome: "View transition update callback timed out."
// - Chrome: "Skipping view transition because skipTransition() was called."
// - Firefox: "Skipped ViewTransition due to another transition starting"
export const VIEW_TRANSITION_INTERRUPTED =
  /Transition was (skipped|aborted)|view transition (aborted|update callback timed out)|Skipping view transition|Skipped ViewTransition/i;

// Without a DSN (e.g. local development) nothing is sent and reportError is a no-op
export function initErrorReporting() {
  if (!dsn) {
    return;
  }
  Sentry.init({
    dsn,
    environment: process.env.NODE_ENV,
    // The jwt cookie and Authorization header must never leave the browser, and request bodies can
    // hold members' contact details, so only the login error query params are collected
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: { allow: ["loginError", "reason"] },
    },
    ignoreErrors: [VIEW_TRANSITION_INTERRUPTED],
  });
}

// Every failure that ends on an error screen should come through here, with a distinct reason, so
// that a report of "I'm seeing a 500" can be matched to what actually went wrong
export function reportError(
  reason: string,
  error?: unknown,
  extra?: Record<string, unknown>
) {
  if (!dsn) {
    console.error(reason, error, extra);
    return;
  }
  // Whether an error was passed at all, as what was thrown can itself be undefined
  const errorPassed = arguments.length > 1;
  Sentry.withScope((scope) => {
    scope.setTag("reason", reason);
    if (extra) {
      scope.setContext("details", extra);
    }
    if (error instanceof Error) {
      Sentry.captureException(error);
    } else {
      // Something other than an Error was thrown, so record what it was - otherwise the report
      // only says where it was reported from
      if (errorPassed) {
        scope.setContext("error", { value: describe(error) });
      }
      Sentry.captureMessage(reason, "error");
    }
  });
}

// Once Google has refused to draw a map, its own code fails in ways that say nothing about why. The
// refusal is reported instead (see mapsRefusal.ts).
export function ignoreGoogleMapsErrors() {
  Sentry.addEventProcessor((event) =>
    isGoogleMapsError(event as Sentry.ErrorEvent) ? null : event
  );
}

// Whether the error was thrown by Google's code, going by the innermost frame, which is last
export function isGoogleMapsError(event: Pick<Sentry.ErrorEvent, "exception">) {
  const frame = event.exception?.values?.[0]?.stacktrace?.frames?.at(-1);
  return frame?.filename?.includes("maps.googleapis.com/") ?? false;
}

export function describe(value: unknown): string {
  if (value === undefined || value === null) {
    return String(value);
  }
  if (value instanceof Event) {
    return `${value.constructor.name} (${value.type})`;
  }
  try {
    return `${Object.prototype.toString.call(value)} ${JSON.stringify(value)?.slice(0, 200)}`;
  } catch {
    return Object.prototype.toString.call(value);
  }
}
