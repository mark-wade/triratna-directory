import { AREAS, Filter, OrderMember } from "./types";
import { normaliseSadhanaName } from "./sadhanas";

// The filters for lists of order members. With inYear, the statuses are described as they were in that year.
export function orderMemberFilters(
  orderMembers: Record<string, OrderMember>,
  inYear?: number
): Filter[] {
  const sadhanas = [
    ...new Set(
      Object.values(orderMembers)
        .flatMap((om) => om.sadhana?.split(","))
        .filter((sadhana) => sadhana !== undefined && sadhana !== null)
        .map((sadhana) => normaliseSadhanaName(sadhana.trim()))
        .filter((sadhana) => sadhana !== null)
    ),
  ].sort();

  return [
    {
      key: "status",
      name: "Status",
      type: "multi",
      defaultValue: ["Active", "Deceased", "Resigned", "Removed"],
      options: [
        {
          value: "Active",
          name: inYear ? `Active in ${inYear}` : "Active",
        },
        {
          value: "Deceased",
          name: inYear ? `Deceased in or before ${inYear}` : "Deceased",
        },
        {
          value: "Resigned",
          name: inYear ? `Resigned in or before ${inYear}` : "Resigned",
        },
        {
          value: "Removed",
          name: inYear ? `Removed in or before ${inYear}` : "Removed",
        },
      ],
      forceShowActive: inYear ? true : false,
    },
    {
      key: "gender",
      name: "Gender",
      type: "single",
      defaultValue: "", //["Male", "Female", "NonBinary"],
      options: [
        {
          value: "",
          name: "Show All",
        },
        {
          value: "Male",
          name: "Dharmacharis",
        },
        {
          value: "Female",
          name: "Dharmacharinis",
        },
        // {
        //   value: "NonBinary",
        //   name: "Non-Binary",
        // },
      ],
    },
    {
      key: "area",
      name: "Area",
      type: "single",
      defaultValue: "",
      options: [
        {
          value: "",
          name: "Show All",
        },
        ...Object.entries(AREAS).map(([k, v]) => {
          return {
            value: k,
            name: v.name,
          };
        }),
      ],
    },
    {
      key: "sadhana",
      name: "Sadhana (at ordination)",
      type: "single",
      defaultValue: "",
      options: 
      [
        {
          value: "",
          name: "Show All",
        },
        ...sadhanas.map((sadhana) => ({
          value: sadhana,
          name: sadhana,
        })),
      ],
    },
    {
      key: "preceptors",
      name: "Preceptors",
      type: "single",
      defaultValue: "",
      options: [
        {
          value: "",
          name: "Show All",
        },
        {
          value: "private",
          name: "Private Preceptors",
        },
        {
          value: "public",
          name: "Public Preceptors",
        },
      ],
    }
  ];
}
