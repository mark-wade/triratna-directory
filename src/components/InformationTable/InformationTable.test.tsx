import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import { InformationTable } from "./InformationTable";

test("shows the provided children", async () => {
  const { asFragment } = render(
    <InformationTable>
      <p>Hello, world!</p>
    </InformationTable>
  );

  expect(screen.getByText("Hello, world!")).toBeInTheDocument();

  expect(asFragment()).toMatchSnapshot();
});

test("doesn't add a class when none is given", () => {
  const { container } = render(
    <InformationTable>
      <p>Hello, world!</p>
    </InformationTable>
  );
  expect(container.firstChild).not.toHaveClass("undefined");
});

test("adds the given class to its own classes", () => {
  const { container } = render(
    <InformationTable className="mb-4">
      <p>Hello, world!</p>
    </InformationTable>
  );
  expect(container.firstChild).toHaveClass("mb-4", "overflow-hidden");
});
