import { DataResponse } from "./types";

// fetch rejects with a TypeError ("Load failed" in Safari, "Failed to fetch" in Chrome) when the
// connection fails, which on phones is often a brief drop, so when there is no cache to fall back
// on it is worth one more try before showing the error screen.
//
// That includes reading the body: the data is several MB, so the connection can also drop after
// the response has started arriving (TRIRATNA-DIRECTORY-H: a 200, then "Failed to fetch" half a
// second later).
export async function fetchData(
  jwt: string,
  retryOnNetworkError: boolean
): Promise<DataResponse> {
  try {
    const response = await fetch(
      (process.env.API_URL
        ? process.env.API_URL
        : "https://api.triratna.directory") + "/data",
      {
        headers: {
          Authorization: `Bearer ${jwt}`,
        },
      }
    );
    if (response.status !== 200) {
      throw new Error(`Bad response: ${response.status}`);
    }
    return await response.json();
  } catch (error) {
    if (retryOnNetworkError && isNetworkError(error)) {
      await new Promise((resolve) => setTimeout(resolve, 2000));
      return fetchData(jwt, false);
    }
    throw error;
  }
}

// Whether the connection failed, as opposed to the server responding with an error
export function isNetworkError(error: unknown) {
  return error instanceof TypeError;
}
