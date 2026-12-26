import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom";
import { CookiesProvider } from "react-cookie";
import AppLoggedIn from "./AppLoggedIn";
import { fetchData } from "../../utilities/fetchData";
import { DataResponse } from "../../utilities/types";

jest.mock("../../utilities/fetchData", () => ({
  ...jest.requireActual("../../utilities/fetchData"),
  fetchData: jest.fn(),
}));
jest.mock("../../utilities/errorReporting", () => ({ reportError: jest.fn() }));
// As for someone with no cache, who has nothing to fall back on when loading fails
jest.mock("../../utilities/dataCache", () => ({
  readCachedData: () => Promise.resolve(undefined),
  writeCachedData: jest.fn(),
}));
// The pages themselves aren't what's being tested
jest.mock("../OrderMemberTable/OrderMemberTable", () => () => <>Loaded</>);
jest.mock("../OrderMemberMap/OrderMemberMap", () => () => null);
jest.mock("../MasterDetailTable/MasterDetailTable", () => () => <>Loading</>);
jest.mock("../Stats/Stats", () => () => null);
jest.mock("../TimeMachine/TimeMachine", () => () => null);
jest.mock("../InstallBanner/InstallBanner", () => () => null);

const data = { orderMembers: {}, locations: {} } as DataResponse;
const mockFetchData = jest.mocked(fetchData);

beforeEach(() => {
  mockFetchData.mockReset();
  window.history.replaceState(null, "", "/order-members");
});

function renderApp() {
  render(
    <CookiesProvider>
      <AppLoggedIn source="maitrijala" />
    </CookiesProvider>
  );
}

// As reported to Sentry (TRIRATNA-DIRECTORY-N)
test("loads the data when trying again after the connection failed", async () => {
  mockFetchData
    .mockRejectedValueOnce(new TypeError("Failed to fetch"))
    .mockResolvedValueOnce(data);
  renderApp();

  await userEvent.click(await screen.findByRole("button", { name: "Try again" }));

  expect(await screen.findByText("Loaded")).toBeInTheDocument();
  expect(screen.queryByText("Couldn’t connect")).not.toBeInTheDocument();
});

test.each([
  ["the connection returns", () => window.dispatchEvent(new Event("online"))],
  [
    "the app is reopened",
    () => document.dispatchEvent(new Event("visibilitychange")),
  ],
])("recovers by itself when %s", async (_, trigger) => {
  mockFetchData
    .mockRejectedValueOnce(new TypeError("Failed to fetch"))
    .mockResolvedValueOnce(data);
  renderApp();
  await screen.findByText("Couldn’t connect");

  act(() => {
    trigger();
  });

  expect(await screen.findByText("Loaded")).toBeInTheDocument();
});

test("shows a server error when the server responded with one", async () => {
  mockFetchData.mockRejectedValueOnce(new Error("Bad response: 500"));
  renderApp();

  expect(await screen.findByText("Internal Server Error")).toBeInTheDocument();
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
});

test("keeps showing the data when an overlapping attempt fails late", async () => {
  let failFirstAttempt: (error: Error) => void = () => {};
  mockFetchData
    .mockReturnValueOnce(
      new Promise((_, reject) => {
        failFirstAttempt = reject;
      })
    )
    .mockResolvedValueOnce(data);
  renderApp();
  await act(async () => {});

  act(() => {
    window.dispatchEvent(new Event("online"));
  });
  await screen.findByText("Loaded");
  await act(async () => failFirstAttempt(new TypeError("Failed to fetch")));

  expect(screen.getByText("Loaded")).toBeInTheDocument();
});
