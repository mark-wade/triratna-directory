import jwt from 'jsonwebtoken';
import {
  useNavigate,
  createBrowserRouter,
  RouterProvider,
  Outlet,
  useRouteError,
} from "react-router";
import { reportError } from "../../utilities/errorReporting";
import { useCallback, useEffect, useState } from "react";
import { DataResponse, DataSource, SortBy } from "../../utilities/types";
import {
  SCHEMA_VERSION,
  readCachedData,
  updateCachedOrderMemberContact,
  writeCachedData,
} from "../../utilities/dataCache";
import ErrorState from "../ErrorState/ErrorState";
import OrderMemberTable from "../OrderMemberTable/OrderMemberTable";
import MasterDetailTable from "../MasterDetailTable/MasterDetailTable";
import { DataContext, DataContextValue } from "../DataContext/DataContext";
import PageNotFound from "../PageNotFound/PageNotFound";
import {
  locationToTableRow,
  orderMemberToTableRow,
} from "../../utilities/tableConverters";
import LocationTable from "../LocationTable/LocationTable";
import TimeMachine from "../TimeMachine/TimeMachine";
import Stats from "../Stats/Stats";
import InfoPage from "../InfoPage/InfoPage";
import { useCookies } from "react-cookie";
import NavWrapper from "../NavWrapper/NavWrapper";
import OrderMemberMap from "../OrderMemberMap/OrderMemberMap";
import InstallBanner from "../InstallBanner/InstallBanner";

function DefaultPage() {
  let navigate = useNavigate();
  useEffect(() => {
    navigate("/order-members");
  });

  return <></>;
}

export default function AppLoggedIn({ source }: { source: DataSource }) {
  // This nonsense is to prevent view transitions when the user navigates back/forward in
  // their browser. Otherwise (1) on iOS when you swipe back, we'll try to do our view transition
  // too and it results in a weird double-animation, and (2) on all browsers it will always
  // appear to navigate "forward", which looks weird if the user taps "back"
  useEffect(() => {
    window.addEventListener(
      "popstate",
      function () {
        // Don't do this if back-transition is present, which would mean the user just clicked
        // our own back button
        if (!document.documentElement.classList.contains("back-transition")) {
          const mainTag = document.getElementsByTagName("main");
          if (mainTag.length > 0) {
            mainTag[0].classList.add("noViewTransition");
            setTimeout(function () {
              mainTag[0].classList.remove("noViewTransition");
            }, 500);
          }
        }
      },
      false
    );
  });

  const router = createBrowserRouter([
    {
      Component: AppMaitrijala,
      children: [
        { index: true, element: <DefaultPage /> },
        {
          path: "order-members",
          children: [
            {
              index: true,
              element: <OrderMemberTable />,
            },
            {
              path: ":name",
              element: <OrderMemberTable />,
            },
          ],
          errorElement: <RouterError />,
        },
        {
          path: "map",
          element: (
            <NavWrapper className="bg-gray-100">
              <OrderMemberMap />
            </NavWrapper>
          ),
          errorElement: <RouterError />,
        },
        {
          path: "locations",
          children: [
            {
              index: true,
              element: <LocationTable />,
            },
            {
              path: ":name",
              element: <LocationTable />,
            },
          ],
          errorElement: <RouterError />,
        },
        {
          path: "history",
          children: [
            {
              index: true,
              element: (
                <NavWrapper>
                  <TimeMachine />
                </NavWrapper>
              ),
            },
            {
              path: ":yearAsString",
              element: (
                <NavWrapper className="bg-gray-100">
                  <TimeMachine />
                </NavWrapper>
              ),
            },
          ],
          errorElement: <RouterError />,
        },
        {
          path: "stats",
          element: (
            <NavWrapper className="bg-gray-100">
              <Stats />
            </NavWrapper>
          ),
          errorElement: <RouterError />,
        },
        {
          path: "about",
          element: (
            <NavWrapper className="bg-gray-100">
              <InfoPage />
            </NavWrapper>
          ),
          errorElement: <RouterError />,
        },
        {
          path: "*",
          element: (
            <NavWrapper>
              <PageNotFound />
            </NavWrapper>
          ),
        },
      ],
    },
  ]);

  return <RouterProvider router={router} />;
}

function RouterError() {
  const error = useRouteError();
  useEffect(() => {
    reportError("Page crashed", error, { path: window.location.pathname });
  }, [error]);
  return <ErrorState statusCode={500} />;
}

// fetch rejects with a TypeError ("Load failed" in Safari) when the request doesn't get a response
// at all, which on phones is often a brief drop in connection, so when there is no cache to fall
// back on it is worth one more try before showing the error screen
async function fetchData(jwt: string, retryOnNetworkError: boolean): Promise<DataResponse> {
  let response: Response;
  try {
    response = await fetch(
      (process.env.API_URL
        ? process.env.API_URL
        : "https://api.triratna.directory") + "/data",
      {
        headers: {
          Authorization: `Bearer ${jwt}`,
        },
      }
    );
  } catch (error) {
    if (retryOnNetworkError && error instanceof TypeError) {
      await new Promise((resolve) => setTimeout(resolve, 2000));
      return fetchData(jwt, false);
    }
    throw error;
  }
  if (response.status !== 200) {
    throw new Error(`Bad response: ${response.status}`);
  }
  return response.json();
}

function AppMaitrijala() {
  const [cookies] = useCookies(["jwt"]);
  const [data, setData] = useState<DataResponse>();
  const [error, setError] = useState<number>();

  const refreshData = useCallback(async () => {
    const cached = await readCachedData();
    const cacheTimeout = new Date();
    cacheTimeout.setMinutes(cacheTimeout.getMinutes() - 5);

    if (
      cached &&
      cached.schemaVersion === SCHEMA_VERSION &&
      cached.time >= cacheTimeout.getTime()
    ) {
      return;
    }

    try {
      const json = await fetchData(cookies.jwt, cached === undefined);
      setData(json);
      writeCachedData(json);
    } catch (error) {
      // With cached data the user still sees the directory, just slightly stale, so only the
      // case that ends on the error screen is reported
      if (!cached) {
        reportError("Could not load data", error, {
          hasJwt: cookies.jwt !== undefined,
          online: navigator.onLine,
        });
        setError(500);
      }
    }
  }, [cookies.jwt]);

  useEffect(() => {
    readCachedData().then((cached) => {
      // The fetch may already have finished, in which case its data is newer
      if (cached) {
        setData((current) => current ?? cached.data);
      }
    });
    refreshData();
  }, [refreshData]);

  useEffect(() => {
    function handleVisibilityChange() {
      if (document.visibilityState === "visible") {
        refreshData();
      }
    }
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () =>
      document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, [refreshData]);

  // We calculate the rows here rather than in <OrderMemberTable /> because it's expensive and otherwise
  // there will be a lag every time you switch to that tab
  const decodedJwt = jwt.decode(cookies.jwt);
  const dataContext: DataContextValue = {
    source: "maitrijala",
    authenticatedUser: decodedJwt?.sub as string,
    updateOrderMemberContact: (name, contact) => {
      if (data) {
        setData(updateCachedOrderMemberContact(data, name, contact));
      }
    },
    orderMembers: data ? data.orderMembers : {},
    orderMemberRows: data
      ? Object.entries(data.orderMembers).map(([k, v]) =>
        orderMemberToTableRow(k, v, data.orderMembers, "maitrijala")
      )
      : [],
    locations: data ? data.locations : {},
    locationRows: data
      ? Object.entries(data?.locations).map(([k, v]) =>
        locationToTableRow(k, v, data?.orderMembers)
      )
      : [],
  };

  return error ? (
    <ErrorState statusCode={error} />
  ) : (
    <>
      {data ? (
        <DataContext value={dataContext}>
          <Outlet />
          <InstallBanner />
        </DataContext>
      ) : (
        <NavWrapper>
          <MasterDetailTable
            skeleton={true}
            data={[]}
            element={undefined}
            sortOptions={[]}
            defaultSort={SortBy.ALPHABETICAL}
            filters={[]}
          />
        </NavWrapper>
      )}
    </>
  );
}
