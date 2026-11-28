import {
  activeFiltersOf,
  readFilterValues,
  rowMatchesFilters,
  withFilterSearchParams,
} from "./filters";
import { Filter, TableRowData } from "./types";

const filters: Filter[] = [
  {
    key: "status",
    name: "Status",
    type: "multi",
    defaultValue: ["Active", "Deceased"],
    options: [
      { value: "Active", name: "Active" },
      { value: "Deceased", name: "Deceased" },
    ],
  },
  {
    key: "gender",
    name: "Gender",
    type: "single",
    defaultValue: "",
    options: [
      { value: "", name: "Show All" },
      { value: "Male", name: "Dharmacharis" },
      { value: "Female", name: "Dharmacharinis" },
    ],
  },
];

function row(filterValues: Record<string, string[]>): TableRowData {
  return {
    key: "x",
    link: "/x",
    image: null,
    title: "X",
    description: null,
    date: null,
    badge: null,
    bubble: [],
    filterValues,
  };
}

test("reads values from the search parameters, falling back to the defaults", () => {
  expect(readFilterValues(filters, new URLSearchParams("gender=Male"))).toEqual({
    status: ["Active", "Deceased"],
    gender: ["Male"],
  });
});

test("only filters away from their default are active", () => {
  const values = readFilterValues(filters, new URLSearchParams("gender=Female"));
  expect(activeFiltersOf(filters, values).map((f) => f.key)).toEqual(["gender"]);
});

test("rows match the filters that are set", () => {
  const values = readFilterValues(filters, new URLSearchParams("gender=Male"));
  expect(rowMatchesFilters(row({ status: ["Active"], gender: ["Male"] }), filters, values)).toBe(true);
  expect(rowMatchesFilters(row({ status: ["Active"], gender: ["Female"] }), filters, values)).toBe(false);
});

test("every row matches when no filter is set", () => {
  const values = readFilterValues(filters, new URLSearchParams());
  expect(rowMatchesFilters(row({ status: [], gender: [] }), filters, values)).toBe(true);
});

test("sets filters while keeping other parameters, and leaves out defaults and cleared filters", () => {
  const base = new URLSearchParams("lat=51.5&lng=-0.1&gender=Male");
  expect(
    withFilterSearchParams(base, filters, { status: ["Active"], gender: [""] }).toString()
  ).toBe("lat=51.5&lng=-0.1&status=Active");
  expect(withFilterSearchParams(base, filters, { status: ["Active", "Deceased"] }).toString()).toBe(
    "lat=51.5&lng=-0.1"
  );
  // The original is left as it was
  expect(base.get("gender")).toBe("Male");
});
