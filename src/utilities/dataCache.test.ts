import { SCHEMA_VERSION, writeCachedData } from "./dataCache";
import { reportError } from "./errorReporting";
import { DataResponse } from "./types";

jest.mock("./errorReporting", () => ({ reportError: jest.fn() }));

const data = { orderMembers: {}, locations: {} } as unknown as DataResponse;

afterEach(() => {
  jest.restoreAllMocks();
  localStorage.clear();
  (reportError as jest.Mock).mockClear();
});

test("writes the data with its time and schema version", () => {
  writeCachedData(data);

  expect(localStorage.getItem("cacheData")).toBe(JSON.stringify(data));
  expect(localStorage.getItem("cacheTime")).not.toBeNull();
  expect(localStorage.getItem("cacheSchemaVersion")).toBe(SCHEMA_VERSION);
  expect(reportError).not.toHaveBeenCalled();
});

test("clears the old cache instead of throwing when the quota is exceeded", () => {
  localStorage.setItem("cacheData", "old");
  localStorage.setItem("cacheTime", "1");
  localStorage.setItem("cacheSchemaVersion", "old");
  jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new DOMException("The quota has been exceeded.", "QuotaExceededError");
  });

  expect(() => writeCachedData(data)).not.toThrow();

  expect(localStorage.getItem("cacheData")).toBeNull();
  expect(localStorage.getItem("cacheTime")).toBeNull();
  expect(localStorage.getItem("cacheSchemaVersion")).toBeNull();
  expect(reportError).toHaveBeenCalledWith(
    "Could not cache data",
    expect.any(DOMException),
    { length: JSON.stringify(data).length }
  );
});
