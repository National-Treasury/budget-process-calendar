import PageCard from "../ui/PageCard";
import Select from "../ui/Select";
import Button from "../ui/Button";
import type { SelectOption } from "../../types";

export interface CalendarFilterValues {
  financial_year: string;
  process_type: string;
  process_owner: string;
  process_category: string;
  summary_item: string;
}

export default function CalendarFilterPanel({
  values,
  financialYears,
  processTypes,
  processOwners,
  showFinancialYear = true,
  showProcessOwner = true,
  showProcessCategory = true,
  financialYearNote,
  processCategoryOptions = [
    { label: "External", value: "external" },
    { label: "Internal", value: "internal" },
  ],
  processCategoryDisabled = false,
  onChange,
  onReset,
}: {
  values: CalendarFilterValues;
  financialYears: SelectOption[];
  processTypes: SelectOption[];
  processOwners: SelectOption[];
  showFinancialYear?: boolean;
  showProcessOwner?: boolean;
  showProcessCategory?: boolean;
  financialYearNote?: string;
  processCategoryOptions?: SelectOption[];
  processCategoryDisabled?: boolean;
  onChange: (name: keyof CalendarFilterValues, value: string) => void;
  onReset: () => void;
}) {
  return (
    <PageCard className="grid gap-4 md:grid-cols-3 xl:grid-cols-6">
      {showFinancialYear ? (
        <div>
          <Select
            label="Financial year"
            placeholder="All financial years"
            options={financialYears}
            value={values.financial_year}
            onChange={(event) => onChange("financial_year", event.target.value)}
          />
          {financialYearNote ? (
            <p className="mt-2 text-xs font-medium leading-5 text-slate-500">{financialYearNote}</p>
          ) : null}
        </div>
      ) : null}
      <Select
        label="Process type"
        placeholder="All process types"
        options={processTypes}
        value={values.process_type}
        onChange={(event) => onChange("process_type", event.target.value)}
      />
      {showProcessOwner ? (
        <Select
          label="Process owner"
          placeholder="All process owners"
          options={processOwners}
          value={values.process_owner}
          onChange={(event) => onChange("process_owner", event.target.value)}
        />
      ) : null}
      {showProcessCategory ? (
        <Select
          label="Process category"
          placeholder="All categories"
          options={processCategoryOptions}
          value={values.process_category}
          disabled={processCategoryDisabled}
          onChange={(event) => onChange("process_category", event.target.value)}
        />
      ) : null}
      <Select
        label="Processes"
        options={[
          { label: "View all processes", value: "" },
          { label: "View key processes", value: "true" },
        ]}
        value={values.summary_item}
        onChange={(event) => onChange("summary_item", event.target.value)}
      />
      <div className="flex items-start md:pt-[2.15rem]">
        <Button variant="ghost" className="w-full" onClick={onReset}>
          Reset filters
        </Button>
      </div>
    </PageCard>
  );
}
