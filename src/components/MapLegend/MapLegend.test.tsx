import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import userEvent from "@testing-library/user-event";
import MapLegend from "./MapLegend";

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  jest.restoreAllMocks();
});

// Most tests are about using the key, so start as someone who has already seen it
function renderSeenBefore() {
  localStorage.setItem("mapKeySeen", "2026-01-01T00:00:00.000Z");
  return render(<MapLegend />);
}

test("the key opens by itself on the first visit", () => {
  render(<MapLegend />);
  expect(screen.getByText("What the map shows")).toBeVisible();
});

test("once the key has been closed, it stays closed on the next visit", async () => {
  const { unmount } = render(<MapLegend />);
  await userEvent.click(screen.getByRole("button", { name: "Close key" }));
  expect(screen.queryByText("What the map shows")).not.toBeInTheDocument();
  unmount();

  render(<MapLegend />);
  expect(screen.queryByText("What the map shows")).not.toBeInTheDocument();
});

test("opening the key by itself doesn't count as having seen it", () => {
  const { unmount } = render(<MapLegend />);
  unmount();

  render(<MapLegend />);
  expect(screen.getByText("What the map shows")).toBeVisible();
});

test("the key is closed until it is opened for someone who has seen it", () => {
  renderSeenBefore();
  expect(screen.getByRole("button", { name: "Key" })).toBeVisible();
  expect(screen.queryByText("What the map shows")).not.toBeInTheDocument();
});

test("opening the key explains the markers and where people are placed", async () => {
  renderSeenBefore();
  await userEvent.click(screen.getByRole("button", { name: "Key" }));

  expect(screen.getByText("What the map shows")).toBeVisible();
  expect(screen.getByText("One order member")).toBeVisible();
  expect(screen.getByText(/A group, showing how many are in it/)).toBeVisible();
  expect(screen.getByText(/A bigger group, with over 10 and more than the average group at this zoom/)).toBeVisible();
  expect(screen.getByText(/Colours can change as you zoom or filter/)).toBeVisible();
  expect(screen.getByText(/not their street address/)).toBeVisible();
});

test("the example groups are described for screen readers by their colour", async () => {
  renderSeenBefore();
  await userEvent.click(screen.getByRole("button", { name: "Key" }));

  expect(screen.getByText("Blue circle with a number")).toBeInTheDocument();
  expect(screen.getByText("Red circle with a number")).toBeInTheDocument();
});

test("the key can be closed with its close button", async () => {
  render(<MapLegend />);
  await userEvent.click(screen.getByRole("button", { name: "Close key" }));
  expect(screen.queryByText("What the map shows")).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Key" })).toHaveFocus();
});

test("the key can be opened and closed with the keyboard", async () => {
  renderSeenBefore();
  await userEvent.tab();
  expect(screen.getByRole("button", { name: "Key" })).toHaveFocus();

  await userEvent.keyboard("{Enter}");
  expect(screen.getByText("What the map shows")).toBeVisible();

  await userEvent.keyboard("{Escape}");
  expect(screen.queryByText("What the map shows")).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Key" })).toHaveFocus();
});

test("the key stays open while the rest of the page is used", async () => {
  // A popover would close when the map was clicked or took focus, which hid the key on first visits
  render(
    <>
      <button type="button">Elsewhere</button>
      <MapLegend />
    </>
  );
  await userEvent.click(screen.getByRole("button", { name: "Elsewhere" }));
  expect(screen.getByText("What the map shows")).toBeVisible();
});

test("Tab after opening the key moves into it", async () => {
  renderSeenBefore();
  await userEvent.click(screen.getByRole("button", { name: "Key" }));
  await userEvent.tab();
  expect(screen.getByRole("button", { name: "Close key" })).toHaveFocus();
});

test("Escape from inside the key closes it and returns to the Key button", async () => {
  render(<MapLegend />);
  screen.getByRole("button", { name: "Close key" }).focus();
  await userEvent.keyboard("{Escape}");
  expect(screen.queryByText("What the map shows")).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Key" })).toHaveFocus();
});

test("the example groups use the map's colours", () => {
  render(<MapLegend />);
  const blue = screen.getByText("Blue circle with a number").closest("dt")!;
  const red = screen.getByText("Red circle with a number").closest("dt")!;
  expect(blue.querySelector("svg")).toHaveAttribute("fill", "#0000ff");
  expect(red.querySelector("svg")).toHaveAttribute("fill", "#ff0000");
});

test("the key doesn't open by itself when the browser can't store anything", () => {
  jest.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
    throw new Error("Storage is unavailable");
  });
  render(<MapLegend />);
  expect(screen.getByRole("button", { name: "Key" })).toBeVisible();
  expect(screen.queryByText("What the map shows")).not.toBeInTheDocument();
});

describe("on the map", () => {
  const MAP_TOP = 100;
  const MAP_WIDTH = 400;
  const BUTTON_TOP = 500;

  // jsdom doesn't lay anything out, so place the map and the Key button by hand
  function placeMapAndButton() {
    jest.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (
      this: HTMLElement
    ) {
      if (this.classList.contains("gm-style")) {
        return { top: MAP_TOP, width: MAP_WIDTH } as DOMRect;
      }
      if (this.textContent?.trim() === "Key") {
        return { top: BUTTON_TOP, width: 80 } as DOMRect;
      }
      return { top: 0, width: 0 } as DOMRect;
    });
  }

  test("the key fits in the space above its button and spans the map", () => {
    placeMapAndButton();
    render(
      <div className="gm-style">
        <MapLegend />
      </div>
    );

    const panel = screen.getByText("What the map shows").closest("[style]") as HTMLElement;
    // The map's top margin of 10 and the gap of 8 below the key
    expect(panel.style.maxHeight).toBe(`${BUTTON_TOP - MAP_TOP - 18}px`);
    // A margin of 10 on each side
    expect(panel.style.getPropertyValue("--key-width")).toBe(`${MAP_WIDTH - 20}px`);
  });

  test("the key's height is never negative on a very short map", () => {
    jest.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (
      this: HTMLElement
    ) {
      if (this.classList.contains("gm-style")) return { top: 100, width: MAP_WIDTH } as DOMRect;
      if (this.textContent?.trim() === "Key") return { top: 105, width: 80 } as DOMRect;
      return { top: 0, width: 0 } as DOMRect;
    });
    render(
      <div className="gm-style">
        <MapLegend />
      </div>
    );
    const panel = screen.getByText("What the map shows").closest("[style]") as HTMLElement;
    expect(panel.style.maxHeight).toBe("0");
  });

  test("measuring stops when the key is removed", () => {
    placeMapAndButton();
    const disconnect = jest.fn();
    const OriginalResizeObserver = global.ResizeObserver;
    global.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect = disconnect;
    } as unknown as typeof ResizeObserver;
    const cancelAnimationFrame = jest.spyOn(window, "cancelAnimationFrame");

    try {
      const { unmount } = render(
        <div className="gm-style">
          <MapLegend />
        </div>
      );
      unmount();
      expect(disconnect).toHaveBeenCalled();
      expect(cancelAnimationFrame).toHaveBeenCalled();
    } finally {
      global.ResizeObserver = OriginalResizeObserver;
    }
  });
});
