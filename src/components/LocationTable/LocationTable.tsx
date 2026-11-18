import { useParams } from "react-router";
import { useContext } from "react";
import { TableRowData, SortBy } from "../../utilities/types";
import { DataContext } from "../DataContext/DataContext";
import LocationProfile from "../LocationProfile/LocationProfile";
import PageNotFound from "../PageNotFound/PageNotFound";
import MasterDetailTable from "../MasterDetailTable/MasterDetailTable";
import NavWrapper from "../NavWrapper/NavWrapper";
import OrderViewToggle from "../OrderViewToggle/OrderViewToggle";

export default function LocationTable() {
  const { locations, locationRows } = useContext(DataContext);
  const { name } = useParams<{ name: string }>();
  const element = name ? (
    locations.hasOwnProperty(name) ? (
      <LocationProfile name={name} />
    ) : (
      <PageNotFound />
    )
  ) : null;
  return (
    <NavWrapper
      title={name ? locations[name]?.name : undefined}
      className="bg-gray-100"
    >
      <MasterDetailTable
        active={name}
        key="locations"
        data={locationRows}
        element={element}
        sortOptions={[
          {
            by: SortBy.ALPHABETICAL,
            title: "Alphabetically",
          },
        ]}
        defaultSort={SortBy.ALPHABETICAL}
        filters={[]}
        footer={
          <div className="flex justify-center border-t border-gray-200 bg-white px-4 py-3">
            <OrderViewToggle />
          </div>
        }
      />
    </NavWrapper>
  );
}
