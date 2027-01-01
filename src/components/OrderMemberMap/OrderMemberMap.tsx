import { ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import GoogleMap from "../Map/Map";
import MapMarker from "../MapMarker/MapMarker";
import "./OrderMemberMap.css";
import { Link, useLocation, useSearchParams } from "react-router";
import { useMap } from "@vis.gl/react-google-maps";
import { DataContext } from "../DataContext/DataContext";
import SkeletonTable from "../SkeletonTable/SkeletonTable";
import FiltersDialog from "../FiltersDialog/FiltersDialog";
import ActiveFiltersBar from "../ActiveFiltersBar/ActiveFiltersBar";
import { AdjustmentsHorizontalIcon } from "@heroicons/react/24/outline";
import { orderMemberFilters } from "../../utilities/orderMemberFilters";
import {
  activeFiltersOf,
  readFilterValues,
  rowMatchesFilters,
  withFilterSearchParams,
} from "../../utilities/filters";
import { useMapsRefusal } from "../../utilities/mapsRefusal";
import { OrderMember } from "../../utilities/types";

type OrderMemberWithGeoLocation = {
  id: string;
  location: google.maps.LatLngLiteral;
}

export default function OrderMemberMap() {
  const { authenticatedUser, orderMembers, orderMemberRows } = useContext(DataContext);
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const [orderMembersCurrentlyVisibleOnMap, setOrderMembersCurrentlyVisibleOnMap] = useState<OrderMemberWithGeoLocation[] | null>(null);
  const [filtersDialogOpen, setFiltersDialogOpen] = useState(false);
  const mapsRefusal = useMapsRefusal();

  // The same filters as the Order list, except status because only active order members are on the map
  const filters = useMemo(
    () => orderMemberFilters(orderMembers).filter((filter) => filter.key !== "status"),
    [orderMembers]
  );
  const filterValues = readFilterValues(filters, searchParams);
  const activeFilters = activeFiltersOf(filters, filterValues);
  // The search parameters change every time the map moves, so compare the filters by
  // value to avoid redrawing every marker when only the view has changed
  const filterValuesKey = JSON.stringify(filterValues);

  function setFilterValues(newValues: Record<string, string[]>) {
    setSearchParams(
      (params) => withFilterSearchParams(params, filters, newValues),
      // Replace, like moving the map, so the back button still leaves the map
      { replace: true, preventScrollReset: true, state: location.state }
    );
  }

  const orderMemberRowsByKey = useMemo(
    () => new Map(orderMemberRows.map((row) => [row.key, row])),
    [orderMemberRows]
  );

  const orderMembersToShowOnMap = useMemo(() => {
    const values: Record<string, string[]> = JSON.parse(filterValuesKey);
    return Object.entries(orderMembers)
      .flatMap(([id, om]): OrderMemberWithGeoLocation[] => {
        if (!om.location || om.status !== "Active") {
          return [];
        }
        const row = orderMemberRowsByKey.get(id);
        if (!row || !rowMatchesFilters(row, filters, values)) {
          return [];
        }
        return [{ id, location: om.location }];
      })
      .sort((a, b) => a.id.localeCompare(b.id));
  }, [orderMembers, orderMemberRowsByKey, filters, filterValuesKey]);


  // Other pages can link to a particular place with ?lat=...&lng=...&zoom=...
  // The map also keeps these up to date as it moves, so going back to it from a
  // profile returns to the same view. With no parameters (e.g. tapping the Map
  // tab), it reopens wherever it was last left during this visit.
  const lat = parseFloat(searchParams.get("lat") ?? "");
  const lng = parseFloat(searchParams.get("lng") ?? "");
  const zoom = parseFloat(searchParams.get("zoom") ?? "");
  const defaultCenter = isNaN(lat) || isNaN(lng) ? lastView?.center : { lat, lng };
  const defaultZoom = isNaN(zoom) ? lastView?.zoom : zoom;
  // The map records its view in the URL as soon as it settles, so whether it was opened without
  // a view has to be remembered from the first render
  const [openedWithoutView] = useState(defaultCenter === undefined);
  const dataLoaded = Object.keys(orderMembers).length > 0;
  const homeLocation = useMemo(
    () => ownLocation(orderMembers, authenticatedUser),
    [orderMembers, authenticatedUser]
  );

  // Moving the map updates the URL, which renders this page again, so the markers are kept
  // the same between renders. Otherwise React renders every marker again each time the map
  // stops moving, which was measured blocking the page for over two seconds.
  const markers = useMemo(
    () =>
      orderMembersToShowOnMap.map((om) => (
        <ZoomableMapMarker key={om.id} id={om.id} position={om.location}>
          <div className="h-6 w-6 leading-6 rounded-full bg-gray-600 text-center text-white" />
        </ZoomableMapMarker>
      )),
    [orderMembersToShowOnMap]
  );

  // Keep the map's view in the URL as it moves (see above). Replacing rather than pushing means
  // the back button still leaves the map, and the state keeps where the back button goes.
  const locationState = location.state;
  const recordView = useCallback(
    (map: google.maps.Map) => {
      const center = map.getCenter();
      const zoom = map.getZoom();
      if (!center || zoom === undefined) return;

      const view = {
        center: { lat: round(center.lat(), 5), lng: round(center.lng(), 5) },
        zoom: round(zoom, 2),
      };
      lastView = view;

      setSearchParams(
        (params) => {
          const next = new URLSearchParams(params);
          next.set("lat", String(view.center.lat));
          next.set("lng", String(view.center.lng));
          next.set("zoom", String(view.zoom));
          return next;
        },
        { replace: true, preventScrollReset: true, state: locationState }
      );
    },
    [setSearchParams, locationState]
  );

  // TODO: Maybe mapId should be an environment variable?
  return (
    <div className="order-member-map flex flex-col split:flex-row">
      {/* Without a map nobody is "in view", so the list would never finish loading */}
      {mapsRefusal !== "unavailable" && (
        <aside className="order-2 min-h-0 w-full flex-1 overflow-auto border-t border-gray-200 bg-white split:order-1 split:w-80 lg:w-md split:flex-none split:border-t-0 split:border-r">
          <VisibleOrderMembersList
            visibleOrderMembers={orderMembersCurrentlyVisibleOnMap}
            filtered={activeFilters.length > 0}
            filterButton={
              <button
                type="button"
                onClick={() => setFiltersDialogOpen(true)}
                className="-m-2 p-2 text-gray-400 hover:text-gray-500 cursor-pointer"
              >
                <span className="sr-only">Filters</span>
                <AdjustmentsHorizontalIcon aria-hidden="true" className="size-6" />
              </button>
            }
            activeFiltersBar={
              activeFilters.length > 0 && (
                <ActiveFiltersBar
                  activeFilters={activeFilters}
                  filterValues={filterValues}
                  setFilterValues={setFilterValues}
                />
              )
            }
          />
          <FiltersDialog
            open={filtersDialogOpen}
            setOpen={setFiltersDialogOpen}
            filters={filters}
            filterValues={filterValues}
            setFilterValues={setFilterValues}
          />
        </aside>
      )}
      <div className="order-1 min-h-0 min-w-0 flex-1 split:order-2">
        <GoogleMap mapId="3dbc5b45af95583965fa232e" clusterMarkers={true} defaultCenter={defaultCenter} defaultZoom={defaultZoom} onIdle={recordView}>
          <>
            {openedWithoutView && dataLoaded && (
              <StartingView homeLocation={homeLocation} orderMembers={orderMembersToShowOnMap} />
            )}
            <MapViewportListener
              orderMembers={orderMembersToShowOnMap}
              onVisibleChange={setOrderMembersCurrentlyVisibleOnMap}
            />
            {markers}
          </>
        </GoogleMap>
      </div>
    </div>
  );
}

// Where the map was last left, so it can reopen there when navigated to without parameters
let lastView: { center: google.maps.LatLngLiteral; zoom: number } | undefined;

function round(value: number, decimalPlaces: number) {
  const factor = 10 ** decimalPlaces;
  return Math.round(value * factor) / factor;
}

const MARKER_FOCUS_ZOOM = 14;
// Far enough out to see the order members in the wider region around them
const STARTING_ZOOM = 7;

// Where the signed-in order member lives, if they have a geocoded home address. They're matched
// by email, the same way their own profile offers to update their contact details.
function ownLocation(
  orderMembers: Record<string, OrderMember>,
  authenticatedUser: string | undefined
): google.maps.LatLngLiteral | undefined {
  if (!authenticatedUser) return undefined;
  const email = authenticatedUser.toLowerCase();
  const own = Object.values(orderMembers).find((om) =>
    [om.contact?.personalEmail, om.contact?.workEmail].some(
      (e) => e && e.toLowerCase() === email
    )
  );
  return own?.location ?? undefined;
}

// Chooses where the map opens when it isn't given a view: the order member's own home, so they can
// see who lives near them (and notice if their address is out of date). Without a home address it
// shows every order member, then moves to the device's location if they allow it and haven't
// already moved the map.
function StartingView({
  homeLocation,
  orderMembers,
}: {
  homeLocation: google.maps.LatLngLiteral | undefined;
  orderMembers: OrderMemberWithGeoLocation[];
}) {
  const map = useMap();
  // Only the view when the map first opens is chosen, so later changes to the filters don't move it
  const initial = useRef({ homeLocation, orderMembers });

  useEffect(() => {
    if (!map) return;
    const { homeLocation, orderMembers } = initial.current;

    if (homeLocation) {
      map.setCenter(homeLocation);
      map.setZoom(STARTING_ZOOM);
      return;
    }

    if (orderMembers.length > 0) {
      const bounds = new google.maps.LatLngBounds();
      orderMembers.forEach((om) => bounds.extend(om.location));
      map.fitBounds(bounds);
    }

    if (!navigator.geolocation) return;
    // Only move if the map is still where it was put, so it doesn't jump away from where they've
    // already gone by the time the location arrives
    let settledView: { center?: google.maps.LatLng; zoom?: number } | undefined;
    const idleListener = google.maps.event.addListenerOnce(map, "idle", () => {
      settledView = { center: map.getCenter(), zoom: map.getZoom() };
    });
    let cancelled = false;
    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (cancelled || !settledView) return;
        const center = map.getCenter();
        const unmoved =
          center !== undefined &&
          settledView.center !== undefined &&
          center.equals(settledView.center) &&
          map.getZoom() === settledView.zoom;
        if (unmoved) {
          map.setCenter({ lat: position.coords.latitude, lng: position.coords.longitude });
          map.setZoom(STARTING_ZOOM);
        }
      },
      () => {
        // Declined or unavailable, so stay showing everyone
      },
      { maximumAge: 10 * 60 * 1000, timeout: 15 * 1000 }
    );
    return () => {
      cancelled = true;
      idleListener.remove();
    };
  }, [map]);

  return null;
}

function ZoomableMapMarker({
  id,
  position,
  children,
}: {
  id: string;
  position: google.maps.LatLngLiteral;
  children: ReactNode;
}) {
  const map = useMap();

  const handleClick = useCallback(() => {
    if (!map) return;

    map.panTo(position);
    const currentZoom = map.getZoom() ?? 4;
    if (currentZoom < MARKER_FOCUS_ZOOM) {
      map.setZoom(MARKER_FOCUS_ZOOM);
    }
  }, [map, position]);

  return (
    <MapMarker id={id} position={position} onClick={handleClick}>
      {children}
    </MapMarker>
  );
}

function MapViewportListener({
  orderMembers,
  onVisibleChange,
}: {
  orderMembers: OrderMemberWithGeoLocation[];
  onVisibleChange: (visible: OrderMemberWithGeoLocation[]) => void;
}) {
  const map = useMap();

  useEffect(() => {
    if (!map) return;

    const updateVisible = () => {
      // Bounds aren't known until the map has rendered, so wait for the next idle event
      const bounds = map.getBounds();
      if (!bounds) {
        return;
      }
      onVisibleChange(orderMembers.filter((m) => bounds.contains(m.location)));
    };

    updateVisible();
    const listener = map.addListener("idle", updateVisible);
    return () => listener.remove();
  }, [map, orderMembers, onVisibleChange]);

  return null;
}

function VisibleOrderMembersList({
  visibleOrderMembers,
  filtered,
  filterButton,
  activeFiltersBar,
}: {
  visibleOrderMembers: OrderMemberWithGeoLocation[] | null;
  filtered: boolean;
  filterButton: ReactNode;
  activeFiltersBar: ReactNode;
}) {
  const { orderMembers } = useContext(DataContext);
  const location = useLocation();
  const previousNavs = location.state ?? [];

  return (
    <div className="flex h-full flex-col">
      <div className="sticky top-0 z-10 border-b border-gray-200 bg-white px-4 py-3">
        <div className="flex items-center justify-between gap-x-4">
          <div>
            <h2 className="text-sm font-semibold text-gray-900">In view</h2>
            <p className="text-xs text-gray-500">
              {visibleOrderMembers === null ? (
                <span className="inline-block h-2 w-32 animate-pulse rounded bg-gray-200" />
              ) : filtered ? (
                `${count(
                  visibleOrderMembers.length,
                  "result",
                  "results"
                )} in this area`
              ) : (
                `${count(
                  visibleOrderMembers.length,
                  "order member",
                  "order members"
                )} in this area`
              )}
            </p>
          </div>
          {filterButton}
        </div>
        {activeFiltersBar}
      </div>
      {visibleOrderMembers === null ? (
        <SkeletonTable />
      ) : visibleOrderMembers.length === 0 ? (
        <p className="px-4 py-6 text-sm text-gray-500">
          {filtered
            ? "No order members matching these filters in this area."
            : "No order members in this area."}
        </p>
      ) : (
        <ul className="divide-y divide-gray-100">
          {visibleOrderMembers.map((om) => {
            return (
              <li key={om.id}>
                <div className="relative flex justify-between gap-x-6 p-3 hover:bg-gray-50">
                  <div className="flex min-w-0 items-center gap-x-4">
                    {orderMembers[om.id]?.image ? (
                      <img
                        alt={orderMembers[om.id]?.name}
                        src={orderMembers[om.id]?.image ?? undefined}
                        className="size-12 flex-none rounded-md bg-gray-50 object-cover"
                        loading="lazy"
                      />
                    ) : (
                      <span className="inline-flex size-12 items-center justify-center rounded-full bg-gray-500">
                        <span className="text-lg font-medium text-white">
                          {orderMembers[om.id]?.name[0]}
                        </span>
                      </span>
                    )}
                    <div className="min-w-0 flex-auto">
                      <p className="text-sm/6 font-semibold text-gray-900">
                        <Link
                          to={`/order-members/${om.id}`}
                          viewTransition
                          state={[...previousNavs, "Map"]}
                        >
                          <span className="absolute inset-x-0 -top-px bottom-0" />
                          {orderMembers[om.id]?.name}
                        </Link>
                      </p>
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function formatNumber(n: number) {
  return new Intl.NumberFormat("en-GB").format(n);
}

function count(n: number, singular: string, plural: string) {
  return `${formatNumber(n)} ${n === 1 ? singular : plural}`;
}
