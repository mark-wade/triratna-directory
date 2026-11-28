import { useParams, useSearchParams } from "react-router";
import Profile from "../Profile/Profile";
import { useContext } from "react";
import { SortBy, TableRowData } from "../../utilities/types";
import { DataContext } from "../DataContext/DataContext";
import PageNotFound from "../PageNotFound/PageNotFound";
import MasterDetailTable from "../MasterDetailTable/MasterDetailTable";
import NavWrapper from "../NavWrapper/NavWrapper";
import OrderViewToggle from "../OrderViewToggle/OrderViewToggle";
import { dateStringToDate } from "../../utilities/dates";
import { orderMemberFilters } from "../../utilities/orderMemberFilters";

export default function OrderMemberTable() {
  const { orderMembers, orderMemberRows } = useContext(DataContext);
  const { name } = useParams<{ name: string }>();
  const [searchParams] = useSearchParams();

  const inYear = searchParams.has("in")
    ? parseInt(searchParams.get("in") as string)
    : undefined;
  if (inYear !== undefined) {
    if (isNaN(inYear) || inYear < 1968 || inYear > new Date().getFullYear()) {
      return <PageNotFound />;
    }
  }

  const element = name ? (
    orderMembers.hasOwnProperty(name) ? (
      <Profile name={name} />
    ) : (
      <PageNotFound />
    )
  ) : null;

  function updateOrderMemberRowsForYear(
    orderMemberRows: TableRowData[],
    year: number
  ) {
    return orderMemberRows
      .filter((row) => row.date && row.date.getFullYear() <= year)
      .map((row) => {
        row.filterValues.status = ["Active"];

        const diedEvent = orderMembers[row.key].events.find(
          (event) => event.type === "died"
        );
        const resignedEvent = orderMembers[row.key].events.find(
          (event) => event.type === "resigned"
        );
        const removedEvent = orderMembers[row.key].events.find(
          (event) => event.type === "removed"
        );
        if (
          diedEvent &&
          diedEvent.date &&
          dateStringToDate(diedEvent.date).getFullYear() <= year
        ) {
          row.filterValues.status = ["Deceased"];
        } else if (
          resignedEvent &&
          resignedEvent.date &&
          dateStringToDate(resignedEvent.date).getFullYear() <= year
        ) {
          row.filterValues.status = ["Resigned"];
        } else if (
          removedEvent &&
          removedEvent.date &&
          dateStringToDate(removedEvent.date).getFullYear() <= year
        ) {
          row.filterValues.status = ["Removed"];
        }
        return row;
      });
  }

  const filters = orderMemberFilters(orderMembers, inYear);

  return (
    <NavWrapper
      title={name ? orderMembers[name]?.name : undefined}
      className="bg-gray-100"
    >
      <MasterDetailTable
        active={name}
        key="order-members"
        data={
          inYear
            ? updateOrderMemberRowsForYear(orderMemberRows, inYear)
            : orderMemberRows
        }
        element={element}
        sortOptions={[
          {
            by: SortBy.ALPHABETICAL,
            title: "Name",
          },
          {
            by: SortBy.OLDEST,
            title: "Date Ordained (oldest first)",
          },
          {
            by: SortBy.NEWEST,
            title: "Date Ordained (newest first)",
          },
          {
            by: SortBy.BUBBLE,
            title: "Most Disciples",
          },
        ]}
        defaultSort={SortBy.ALPHABETICAL}
        filters={filters}
        footer={
          <div className="flex justify-center border-t border-gray-200 bg-white px-4 py-3">
            <OrderViewToggle />
          </div>
        }
      />
    </NavWrapper>
  );
}
