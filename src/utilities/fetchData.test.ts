import { fetchData } from "./fetchData";

const data = { orderMembers: {}, locations: {} };

function response(json: () => Promise<unknown>, status = 200) {
  return { status, json } as Response;
}

beforeEach(() => {
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

// Skips the wait before retrying. The outcome is settled before running the timers, so that a
// rejection is never briefly unhandled.
async function fetchWithRetry(retry: boolean) {
  const result = fetchData("jwt", retry).then(
    (value) => ({ value }),
    (error) => ({ error })
  );
  await jest.runAllTimersAsync();
  const outcome: { value?: unknown; error?: unknown } = await result;
  if ("error" in outcome) {
    throw outcome.error;
  }
  return outcome.value;
}

test("retries when the request fails", async () => {
  global.fetch = jest
    .fn()
    .mockRejectedValueOnce(new TypeError("Load failed"))
    .mockResolvedValueOnce(response(() => Promise.resolve(data)));

  await expect(fetchWithRetry(true)).resolves.toEqual(data);
  expect(fetch).toHaveBeenCalledTimes(2);
});

// As reported to Sentry (TRIRATNA-DIRECTORY-H)
test("retries when the download drops partway through", async () => {
  global.fetch = jest
    .fn()
    .mockResolvedValueOnce(
      response(() => Promise.reject(new TypeError("Failed to fetch")))
    )
    .mockResolvedValueOnce(response(() => Promise.resolve(data)));

  await expect(fetchWithRetry(true)).resolves.toEqual(data);
  expect(fetch).toHaveBeenCalledTimes(2);
});

test("only retries once", async () => {
  global.fetch = jest.fn().mockRejectedValue(new TypeError("Load failed"));

  await expect(fetchWithRetry(true)).rejects.toThrow("Load failed");
  expect(fetch).toHaveBeenCalledTimes(2);
});

test("doesn't retry when told not to", async () => {
  global.fetch = jest.fn().mockRejectedValue(new TypeError("Load failed"));

  await expect(fetchWithRetry(false)).rejects.toThrow("Load failed");
  expect(fetch).toHaveBeenCalledTimes(1);
});

test("doesn't retry a bad response", async () => {
  global.fetch = jest
    .fn()
    .mockResolvedValue(response(() => Promise.resolve({}), 401));

  await expect(fetchWithRetry(true)).rejects.toThrow("Bad response: 401");
  expect(fetch).toHaveBeenCalledTimes(1);
});
