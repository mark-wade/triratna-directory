import { VIEW_TRANSITION_INTERRUPTED, describe } from "./errorReporting";

// As reported to Sentry (TRIRATNA-DIRECTORY-3, 7, 8, 9 and F)
test.each([
  "Error: InvalidStateError: Transition was aborted because of invalid state. Viewport size changed",
  "Error: AbortError: Transition was skipped. New ViewTransition started",
  "Error: AbortError: Transition was skipped. skipTransition() called",
  "AbortError: Old view transition aborted by new view transition.",
  "TimeoutError: View transition update callback timed out.",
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
