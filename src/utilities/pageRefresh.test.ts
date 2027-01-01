import {
  MAX_PAGE_AGE_MS,
  hasOpenForm,
  reloadOnNewVersion,
  shouldRefreshOldPage,
} from "./pageRefresh";

function setServiceWorker(controller: object | null) {
  Object.defineProperty(navigator, "serviceWorker", {
    configurable: true,
    value: { controller },
  });
}

function setOnline(online: boolean) {
  jest.spyOn(navigator, "onLine", "get").mockReturnValue(online);
}

function setPageAge(age: number) {
  const now = Date.now();
  jest.spyOn(Date, "now").mockReturnValue(now + age);
}

afterEach(() => {
  jest.restoreAllMocks();
  delete (navigator as { serviceWorker?: unknown }).serviceWorker;
  document.body.innerHTML = "";
});

test.each([
  ["old", MAX_PAGE_AGE_MS + 1000, true, {}, true],
  ["recent", MAX_PAGE_AGE_MS / 2, true, {}, false],
  ["old but offline", MAX_PAGE_AGE_MS + 1000, false, {}, false],
  ["old without a service worker", MAX_PAGE_AGE_MS + 1000, true, null, false],
])("a page that is %s", (_, age, online, controller, expected) => {
  setPageAge(age);
  setOnline(online);
  setServiceWorker(controller);

  expect(shouldRefreshOldPage()).toBe(expected);
});

test("doesn't refresh in a browser without service workers", () => {
  setPageAge(MAX_PAGE_AGE_MS + 1000);

  expect(shouldRefreshOldPage()).toBe(false);
});

test("notices an open form", () => {
  expect(hasOpenForm()).toBe(false);
  document.body.innerHTML = "<form></form>";
  expect(hasOpenForm()).toBe(true);
});

describe("when the service worker changes", () => {
  function setUp(controller: object | null) {
    const target = new EventTarget();
    const reload = jest.fn();
    const reloadIfReady = reloadOnNewVersion(
      Object.assign(target, { controller }) as unknown as ServiceWorkerContainer,
      reload
    );
    const change = () => target.dispatchEvent(new Event("controllerchange"));
    return { reload, reloadIfReady, change };
  }

  test("reloads for a new version, only once", () => {
    const { reload, change } = setUp({});
    change();
    change();
    expect(reload).toHaveBeenCalledTimes(1);
  });

  test("doesn't reload for the first one, but does for the next", () => {
    const { reload, change } = setUp(null);
    change();
    expect(reload).not.toHaveBeenCalled();
    change();
    expect(reload).toHaveBeenCalledTimes(1);
  });

  test("waits for an open form to be closed", () => {
    const { reload, reloadIfReady, change } = setUp({});
    document.body.innerHTML = "<form></form>";
    change();
    expect(reloadIfReady()).toBe(false);
    expect(reload).not.toHaveBeenCalled();

    document.body.innerHTML = "";
    expect(reloadIfReady()).toBe(true);
    expect(reload).toHaveBeenCalledTimes(1);
  });
});
