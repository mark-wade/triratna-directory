import { isBrowserFailure, registrationDetails } from "./registrationFailure";

test.each([
  new TypeError("Script https://triratna.directory/service-worker.js load failed"),
  new DOMException("The operation is insecure.", "SecurityError"),
])("reports the browser's own failure: %s", (error) => {
  expect(isBrowserFailure(error)).toBe(true);
});

test.each([
  // As reported to Sentry (TRIRATNA-DIRECTORY-C)
  new Error("Rejected"),
  "Rejected",
  undefined,
])("ignores a failure from a replaced register: %s", (error) => {
  expect(isBrowserFailure(error)).toBe(false);
});

test("describes an existing registration", async () => {
  const registration = {
    active: { state: "activated" },
    waiting: null,
    installing: null,
  };
  Object.defineProperty(navigator, "serviceWorker", {
    configurable: true,
    value: {
      controller: {},
      getRegistration: () => Promise.resolve(registration),
    },
  });

  expect(await registrationDetails()).toEqual({
    online: true,
    controlled: true,
    registration: { active: "activated", waiting: null, installing: null },
    homeScreen: false,
    userAgent: navigator.userAgent,
  });
});

test("describes a device with no registration", async () => {
  Object.defineProperty(navigator, "serviceWorker", {
    configurable: true,
    value: {
      controller: null,
      getRegistration: () => Promise.reject(new Error("Broken")),
    },
  });

  expect(await registrationDetails()).toMatchObject({
    controlled: false,
    registration: null,
  });
});
