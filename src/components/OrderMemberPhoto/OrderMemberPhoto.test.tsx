import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import { orderMembers } from "../../tests/testData";
import OrderMemberPhoto from "./OrderMemberPhoto";

test("shows photo if the Order Member has one", () => {
  render(
    <OrderMemberPhoto
      name="dhammakumara"
      orderMember={orderMembers.dhammakumara}
    />
  );

  expect(screen.getByRole("img")).toBeVisible();
});

test("shows initial if the Order Member does not have a photo", () => {
  const orderMemberWithoutPhoto = { ...orderMembers.dhammakumara };
  orderMemberWithoutPhoto.image = null;

  render(
    <OrderMemberPhoto
      name="dhammakumara"
      orderMember={orderMemberWithoutPhoto}
    />
  );

  expect(screen.queryByRole("img")).toBeNull();
  expect(screen.getByText("D")).toBeVisible();
});

describe("doesn't add an undefined class when no className is given", () => {
  test("with a photo", () => {
    render(
      <OrderMemberPhoto name="dhammakumara" orderMember={orderMembers.dhammakumara} />
    );
    expect(screen.getByRole("img")).not.toHaveClass("undefined");
  });

  test("without a photo", () => {
    const { container } = render(
      <OrderMemberPhoto
        name="dhammakumara"
        orderMember={{ ...orderMembers.dhammakumara, image: null }}
      />
    );
    expect(container.firstChild).not.toHaveClass("undefined");
    expect(container.firstChild).toHaveClass("inline-flex");
  });
});

test("adds the given className", () => {
  render(
    <OrderMemberPhoto
      name="dhammakumara"
      orderMember={orderMembers.dhammakumara}
      className="size-12"
    />
  );
  expect(screen.getByRole("img")).toHaveClass("size-12", "object-cover");
});
