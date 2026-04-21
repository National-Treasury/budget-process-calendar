import PageCard from "../ui/PageCard";
import Select from "../ui/Select";
import Button from "../ui/Button";
import type { SelectOption } from "../../types";

export interface CalendarFilterValues {
  financial_year: string;
  process_type: string;
  process_owner: string;
  status: string;
}

export default function CalendarFilterPanel({
  values,
  financialYears,
  processTypes,
  processOwners,
  onChange,
  onReset,
}: {
  values: CalendarFilterValues;
  financialYears: SelectOption[];
  processTypes: SelectOption[];
  processOwners: SelectOption[];
  onChange: (name: keyof CalendarFilterValues, value: string) => void;
  onReset: () => void;
}) {
  return (
    <PageCard className="grid gap-4 md:grid-cols-5">
      <Select
        label="Financial year"
        placeholder="All financial years"
        options={financialYears}
        value={values.financial_year}
        onChange={(event) => onChange("financial_year", event.target.value)}
      />
      <Select
        label="Process type"
        placeholder="All process types"
        options={processTypes}
        value={values.process_type}
        onChange={(event) => onChange("process_type", event.target.value)}
      />
      <Select
        label="Process owner"
        placeholder="All process owners"
        options={processOwners}
        value={values.process_owner}
        onChange={(event) => onChange("process_owner", event.target.value)}
      />
      <Select
        label="Status"
        placeholder="All statuses"
        options={[
          { label: "Draft", value: "draft" },
          { label: "Active", value: "active" },
          { label: "Completed", value: "completed" },
          { label: "Cancelled", value: "cancelled" },
        ]}
        value={values.status}
        onChange={(event) => onChange("status", event.target.value)}
      />
      <div className="flex items-end">
        <Button variant="ghost" className="w-full" onClick={onReset}>
          Reset filters
        </Button>
      </div>
    </PageCard>
  );
}
