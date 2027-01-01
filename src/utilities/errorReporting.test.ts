import {
  VIEW_TRANSITION_INTERRUPTED,
  describe,
  isGoogleMapsError,
} from "./errorReporting";

// As reported to Sentry (TRIRATNA-DIRECTORY-3, 7, 8, 9, F, J and M)
test.each([
  "Error: InvalidStateError: Transition was aborted because of invalid state. Viewport size changed",
  "Error: AbortError: Transition was skipped. New ViewTransition started",
  "Error: AbortError: Transition was skipped. skipTransition() called",
  "AbortError: Old view transition aborted by new view transition.",
  "TimeoutError: View transition update callback timed out.",
  "AbortError: Skipping view transition because skipTransition() was called.",
  "AbortError: Skipped ViewTransition due to another transition starting",
])("ignores an interrupted view transition: %s", (message) => {
  expect(message).toMatch(VIEW_TRANSITION_INTERRUPTED);
});

test.each([
  "QuotaExceededError: The quota has been exceeded.",
  "TypeError: Load failed (api.triratna.directory)",
  "TypeError: Cannot read properties of undefined (reading 'name')",
  "AbortError: The operation was aborted.",
  "TimeoutError: The operation timed out.",
])("still reports other errors: %s", (message) => {
  expect(message).not.toMatch(VIEW_TRANSITION_INTERRUPTED);
});

test.each([
  [undefined, "undefined"],
  [null, "null"],
  ["oops", '[object String] "oops"'],
  [{ code: 1 }, '[object Object] {"code":1}'],
  [new Event("abort"), "Event (abort)"],
])("describes a thrown %p", (value, description) => {
  expect(describe(value)).toBe(description);
});

const APP = "https://triratna.directory/triratna-directory.js";
const MAPS = "https://maps.googleapis.com/maps-api-v3/api/js/67/1d/intl/en_gb/main.js";

test.each([
  ["thrown by Google's code", [APP, MAPS], true],
  ["thrown by the app, called by Google's code", [MAPS, APP], false],
  ["without a stack", [], false],
])("recognises a Google Maps error: %s", (_, filenames, expected) => {
  const frames = filenames.map((filename) => ({ filename }));
  expect(
    isGoogleMapsError({ exception: { values: [{ stacktrace: { frames } }] } })
  ).toBe(expected);
});
