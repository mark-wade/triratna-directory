// Some browser extensions and security software replace navigator.serviceWorker.register with
// their own version, which can refuse to register anything (TRIRATNA-DIRECTORY-C: "Rejected", from
// a wrapper named wrsParams). That is the device's choice rather than a bug, so it isn't reported.
// The browser's own function is native code; a replacement is a script.
//
// Kept out of serviceWorker.ts so that it can be tested, as Jest can't load import.meta.
export function registerIsReplaced() {
  try {
    return !Function.prototype.toString
      .call(navigator.serviceWorker.register)
      .includes("[native code]");
  } catch {
    return false;
  }
}
