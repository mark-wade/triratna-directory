import "fake-indexeddb/auto";
import {
  SCHEMA_VERSION,
  readCachedData,
  updateCachedOrderMemberContact,
  writeCachedData,
} from "./dataCache";
import { reportError } from "./errorReporting";
import { DataResponse } from "./types";

jest.mock("./errorReporting", () => ({ reportError: jest.fn() }));

const data = {
  orderMembers: { Dhammakumara: { name: "Dhammakumara" } },
  locations: {},
} as unknown as DataResponse;

afterEach(() => {
  jest.restoreAllMocks();
  localStorage.clear();
  (reportError as jest.Mock).mockClear();
});

test("reads back the data with its time and schema version", async () => {
  const before = new Date().getTime();
  await writeCachedData(data);

  const cached = await readCachedData();

  expect(cached?.data).toEqual(data);
  expect(cached?.schemaVersion).toBe(SCHEMA_VERSION);
  expect(cached?.time).toBeGreaterThanOrEqual(before);
  expect(reportError).not.toHaveBeenCalled();
});

test("caches a member's updated contact details", async () => {
  const contact = { email: "test@example.com" } as never;

  const updated = updateCachedOrderMemberContact(data, "Dhammakumara", contact);
  // Let the write finish
  await new Promise((resolve) => setTimeout(resolve, 0));

  expect(updated.orderMembers.Dhammakumara.contact).toBe(contact);
  expect((await readCachedData())?.data).toEqual(updated);
});

test("removes the old localStorage cache", async () => {
  localStorage.setItem("cacheData", "old");
  localStorage.setItem("cacheTime", "1");
  localStorage.setItem("cacheSchemaVersion", "old");

  await readCachedData();

  expect(localStorage.getItem("cacheData")).toBeNull();
  expect(localStorage.getItem("cacheTime")).toBeNull();
  expect(localStorage.getItem("cacheSchemaVersion")).toBeNull();
});

test("reports a failed write instead of throwing", async () => {
  jest.spyOn(IDBObjectStore.prototype, "put").mockImplementation(() => {
    throw new DOMException("The quota has been exceeded.", "QuotaExceededError");
  });

  await expect(writeCachedData(data)).resolves.toBeUndefined();

  expect(reportError).toHaveBeenCalledWith(
    "Could not cache data",
    expect.any(DOMException)
  );
});

test("treats an unreadable cache as no cache", async () => {
  jest.spyOn(IDBObjectStore.prototype, "get").mockImplementation(() => {
    throw new DOMException("Broken", "UnknownError");
  });

  await expect(readCachedData()).resolves.toBeUndefined();

  expect(reportError).toHaveBeenCalledWith(
    "Could not read cached data",
    expect.any(DOMException)
  );
});

test("opens a new connection when the old one has been lost", async () => {
  // As when iOS closes the connection while the app is suspended
  const transaction = IDBDatabase.prototype.transaction;
  jest
    .spyOn(IDBDatabase.prototype, "transaction")
    .mockImplementationOnce(() => {
      throw new DOMException("The database connection is closing.", "InvalidStateError");
    })
    .mockImplementation(transaction);

  await writeCachedData(data);

  expect(reportError).not.toHaveBeenCalled();
  expect((await readCachedData())?.data).toEqual(data);
});

test("doesn't report a write the browser abandoned without a reason", async () => {
  jest.spyOn(IDBObjectStore.prototype, "put").mockImplementation(function (
    this: IDBObjectStore
  ) {
    this.transaction.abort();
    return {} as IDBRequest<IDBValidKey>;
  });

  await expect(writeCachedData(data)).resolves.toBeUndefined();

  expect(reportError).not.toHaveBeenCalled();
});
