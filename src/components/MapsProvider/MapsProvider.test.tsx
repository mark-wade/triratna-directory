import { act, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import { ReactNode, useEffect } from "react";

jest.mock("@vis.gl/react-google-maps", () => ({
  APIProvider: ({ children }: { children: ReactNode }) => children,
}));
jest.mock("../../utilities/errorReporting", () => ({
  reportError: jest.fn(),
  ignoreGoogleMapsErrors: jest.fn(),
}));

const RELOADED_AT_KEY = "mapsRefusedReloadedAt";

// A refusal lasts until the page is reloaded, so each test needs its own copy of the modules, while
// still sharing React with the testing library
function load() {
  let modules!: {
    MapsProvider: typeof import("./MapsProvider").default;
    MapUnavailable: typeof import("../MapUnavailable/MapUnavailable").default;
    handleMapsRefused: typeof import("../../utilities/mapsRefusal").handleMapsRefused;
    reportError: jest.Mock;
  };
  const react = jest.requireActual("react");
  jest.isolateModules(() => {
    jest.doMock("react", () => react);
    modules = {
      MapsProvider: require("./MapsProvider").default,
      MapUnavailable: require("../MapUnavailable/MapUnavailable").default,
      handleMapsRefused: require("../../utilities/mapsRefusal").handleMapsRefused,
      reportError: require("../../utilities/errorReporting").reportError,
    };
  });
  return modules;
}

// Removing a marker throws once Google has refused, as its getDiv() no longer returns anything
function Marker() {
  useEffect(
    () => () => {
      throw new TypeError("undefined is not an object (evaluating 'a.getRootNode')");
    },
    []
  );
  return <>Map</>;
}

beforeEach(() => {
  sessionStorage.clear();
  jest.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
  document.querySelectorAll("form").forEach((form) => form.remove());
});

test("reloads the first time Google refuses, without a message or a report", () => {
  const { MapsProvider, MapUnavailable, handleMapsRefused, reportError } = load();
  const reload = jest.fn();
  render(<MapsProvider fallback={<MapUnavailable />}><Marker /></MapsProvider>);

  act(() => handleMapsRefused(reload));

  expect(reload).toHaveBeenCalledTimes(1);
  expect(reportError).not.toHaveBeenCalled();
  expect(screen.queryByText("Map unavailable")).not.toBeInTheDocument();
});

test("shows a message and reports it if Google refuses again after reloading", () => {
  sessionStorage.setItem(RELOADED_AT_KEY, String(Date.now() - 5000));
  const { MapsProvider, MapUnavailable, handleMapsRefused, reportError } = load();
  const reload = jest.fn();
  render(<MapsProvider fallback={<MapUnavailable />}><Marker /></MapsProvider>);

  act(() => {
    handleMapsRefused(reload);
    handleMapsRefused(reload);
  });

  expect(reload).not.toHaveBeenCalled();
  expect(reportError).toHaveBeenCalledTimes(1);
  expect(screen.getByText("Map unavailable")).toBeInTheDocument();
});

test("reloads again if the last time was long ago", () => {
  sessionStorage.setItem(RELOADED_AT_KEY, String(Date.now() - 24 * 60 * 60_000));
  const { handleMapsRefused } = load();
  const reload = jest.fn();
  handleMapsRefused(reload);
  expect(reload).toHaveBeenCalledTimes(1);
});

test.each([
  ["a form is open", () => document.body.append(document.createElement("form"))],
  [
    "it can't be recorded",
    () => {
      jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
        throw new DOMException("The quota has been exceeded.", "QuotaExceededError");
      });
    },
  ],
])("doesn't reload when %s", (_, setUp) => {
  setUp();
  const { handleMapsRefused } = load();
  const reload = jest.fn();
  handleMapsRefused(reload);
  expect(reload).not.toHaveBeenCalled();
});

test("handles Google's callback as well as the library's own handler", () => {
  sessionStorage.setItem(RELOADED_AT_KEY, String(Date.now()));
  const { reportError } = load();
  const libraryHandler = jest.fn();
  window.gm_authFailure = libraryHandler;

  window.gm_authFailure?.();

  expect(libraryHandler).toHaveBeenCalledTimes(1);
  expect(reportError).toHaveBeenCalledTimes(1);
});

test("passes on any other error", () => {
  const { MapsProvider } = load();
  function Broken(): ReactNode {
    throw new Error("Something else");
  }
  expect(() =>
    render(<MapsProvider fallback={null}><Broken /></MapsProvider>)
  ).toThrow("Something else");
});
