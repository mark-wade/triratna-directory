import { registerIsReplaced } from "./registerIsReplaced";

function setRegister(register: unknown) {
  Object.defineProperty(navigator, "serviceWorker", {
    configurable: true,
    value: { register },
  });
}

test("recognises the browser's own register function", () => {
  // A built-in function, which stringifies as native code
  setRegister(Math.max);
  expect(registerIsReplaced()).toBe(false);
});

test("recognises a register function replaced by a script", () => {
  // As reported to Sentry (TRIRATNA-DIRECTORY-C)
  setRegister(() => Promise.reject(new Error("Rejected")));
  expect(registerIsReplaced()).toBe(true);
});
