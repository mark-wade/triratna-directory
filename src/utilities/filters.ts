import { Filter, TableRowData } from "./types";
import { arrayContainsAny, arraysEqual } from "./utilities";

function defaultValuesOf(filter: Filter) {
  return typeof filter.defaultValue === "string"
    ? [filter.defaultValue]
    : filter.defaultValue;
}

// The value of each filter, from the URL's search parameters or else the filter's default
export function readFilterValues(
  filters: Filter[],
  searchParams: URLSearchParams
): Record<string, string[]> {
  const filterValues: Record<string, string[]> = {};
  filters.forEach((filter) => {
    filterValues[filter.key] = searchParams.has(filter.key)
      ? searchParams.getAll(filter.key)
      : defaultValuesOf(filter);
  });
  return filterValues;
}

// The filters that are set to something other than their default
export function activeFiltersOf(
  filters: Filter[],
  filterValues: Record<string, string[]>
) {
  return filters.filter(
    (filter) =>
      filter.forceShowActive === true ||
      !arraysEqual(defaultValuesOf(filter), filterValues[filter.key])
  );
}

export function rowMatchesFilters(
  row: TableRowData,
  filters: Filter[],
  filterValues: Record<string, string[]>
) {
  return filters.every(
    (filter) =>
      arraysEqual(filterValues[filter.key], [""]) ||
      arraysEqual(filterValues[filter.key], defaultValuesOf(filter)) ||
      arrayContainsAny(filterValues[filter.key], row.filterValues[filter.key])
  );
}

// Sets the filters' search parameters on a copy of base, leaving out any that are at their
// default (including filters missing from newValues, as happens when one is cleared)
export function withFilterSearchParams(
  base: URLSearchParams,
  filters: Filter[],
  newValues: Record<string, string[]>
) {
  const searchParams = new URLSearchParams(base);
  filters.forEach((filter) => {
    searchParams.delete(filter.key);
    const values = newValues[filter.key];
    if (values === undefined) {
      return;
    }
    if (typeof filter.defaultValue === "string") {
      if (values[0] !== filter.defaultValue) {
        searchParams.set(filter.key, values[0]);
      }
    } else if (!arraysEqual(values, filter.defaultValue)) {
      values.forEach((value) => searchParams.append(filter.key, value));
    }
  });
  return searchParams;
}
