import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import Button from "./Button";

test("doesn't add an undefined class when no className is given", () => {
  render(<Button buttonStyle="primary">Save</Button>);
  const button = screen.getByRole("button", { name: "Save" });
  expect(button).not.toHaveClass("undefined");
  expect(button).toHaveClass("bg-indigo-600", "rounded-md");
});

test("adds the given className to its own classes", () => {
  render(
    <Button buttonStyle="secondary" className="mt-4">
      Cancel
    </Button>,
  );
  expect(screen.getByRole("button", { name: "Cancel" })).toHaveClass(
    "mt-4",
    "bg-white",
    "rounded-md",
  );
});

test("a disabled button can't be clicked and shows it", () => {
  render(
    <Button buttonStyle="primary" state="disabled">
      Save
    </Button>,
  );
  const button = screen.getByRole("button", { name: "Save" });
  expect(button).toBeDisabled();
  expect(button).toHaveClass("cursor-not-allowed");
});
