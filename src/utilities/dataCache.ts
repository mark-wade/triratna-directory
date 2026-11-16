import { ContactDetails, DataResponse } from "./types";
import { reportError } from "./errorReporting";

export const SCHEMA_VERSION = "2026-10-24";

// Always written together - a cacheData without a matching cacheTime would either be ignored or
// kept for too long.
//
// The cache is only an optimisation, so failing to write it must never stop the data being shown.
// Safari's localStorage quota is about half of Chrome's and the data can outgrow it, in which case
// the old cache is removed (it is stale and still taking up space) and the app loads fresh data on
// each visit instead.
export function writeCachedData(data: DataResponse) {
  const json = JSON.stringify(data);
  try {
    localStorage.setItem("cacheData", json);
    localStorage.setItem("cacheTime", new Date().getTime().toString());
    localStorage.setItem("cacheSchemaVersion", SCHEMA_VERSION);
  } catch (error) {
    clearCachedData();
    reportError("Could not cache data", error, { length: json.length });
  }
}

function clearCachedData() {
  try {
    localStorage.removeItem("cacheData");
    localStorage.removeItem("cacheTime");
    localStorage.removeItem("cacheSchemaVersion");
  } catch {
    // Nothing more can be done - the next read finds no cacheTime and fetches fresh data
  }
}

// Returns the updated data and caches it, so that a member's own change survives a reload rather
// than disappearing again until the next refresh
export function updateCachedOrderMemberContact(
  data: DataResponse,
  name: string,
  contact: ContactDetails
): DataResponse {
  const updatedData = {
    ...data,
    orderMembers: {
      ...data.orderMembers,
      [name]: { ...data.orderMembers[name], contact },
    },
  };
  writeCachedData(updatedData);
  return updatedData;
}
