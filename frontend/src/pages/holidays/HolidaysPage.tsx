import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import AppShell from "../../components/layout/AppShell";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import PageCard from "../../components/ui/PageCard";
import CrudPage from "../../components/crud/CrudPage";
import HolidayForm from "../../components/forms/HolidayForm";
import CopyHolidaysModal from "../../components/holidays/CopyHolidaysModal";
import SortableHeader from "../../components/ui/SortableHeader";
import { listFinancialYears } from "../../features/financial-years/api";
import { createHoliday, deleteHoliday, listHolidays, updateHoliday } from "../../features/holidays/api";
import { getStoredUser } from "../../lib/auth";
import { formatDate, getErrorMessage, hasRole } from "../../lib/utils";
import type { Holiday } from "../../types";

type HolidayOrdering =
  | "name"
  | "-name"
  | "date"
  | "-date"
  | "observed_date"
  | "-observed_date"
  | "financial_year__name"
  | "-financial_year__name"
  | "is_public_holiday"
  | "-is_public_holiday";

export default function HolidaysPage() {
  const queryClient = useQueryClient();
  const user = getStoredUser();
  const canManage = hasRole(user?.role, ["SUPER_ADMIN", "CALENDAR_ADMIN"]);
  const [open, setOpen] = useState(false);
  const [copyOpen, setCopyOpen] = useState(false);
  const [editing, setEditing] = useState<Holiday | null>(null);
  const [ordering, setOrdering] = useState<HolidayOrdering>("date");
  const holidaysQuery = useQuery({
    queryKey: ["holidays", ordering],
    queryFn: () => listHolidays({ ordering }),
  });
  const yearsQuery = useQuery({ queryKey: ["holiday-form", "financial-years"], queryFn: () => listFinancialYears({ page_size: 100 }) });
  const mutation = useMutation({
    mutationFn: async (values: Parameters<typeof createHoliday>[0]) =>
      editing
        ? updateHoliday(editing.id, values)
        : createHoliday(values),
    meta: {
      successMessage: "Public holiday saved successfully.",
      errorMessage: "Unable to save the public holiday.",
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["holidays"] });
      setOpen(false);
      setEditing(null);
    },
  });
  const deleteMutation = useMutation({
    mutationFn: deleteHoliday,
    meta: {
      successMessage: "Public holiday deleted successfully.",
      errorMessage: "Unable to delete the public holiday.",
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["holidays"] });
    },
  });

  const yearOptions = useMemo(
    () => (yearsQuery.data?.items ?? []).map((year) => ({ label: year.name, value: year.id })),
    [yearsQuery.data],
  );

  const columns = useMemo(
    () => [
      {
        header: <SortableHeader label="Public Holiday" field="name" ordering={ordering} onChange={setOrdering} />,
        render: (row: Holiday) => <span className="font-medium text-slate-900">{row.name}</span>,
      },
      { header: <SortableHeader label="Date" field="date" ordering={ordering} onChange={setOrdering} />, render: (row: Holiday) => formatDate(row.date) },
      {
        header: <SortableHeader label="Observed" field="observed_date" ordering={ordering} onChange={setOrdering} />,
        render: (row: Holiday) => formatDate(row.observed_date),
      },
      {
        header: <SortableHeader label="Financial Year" field="financial_year__name" ordering={ordering} onChange={setOrdering} />,
        render: (row: Holiday) => row.financial_year_name,
      },
      {
        header: <SortableHeader label="Type" field="is_public_holiday" ordering={ordering} onChange={setOrdering} />,
        render: (row: Holiday) => (
          <Badge tone={row.is_public_holiday ? "warning" : "neutral"}>
            {row.is_public_holiday ? "Public holiday" : "Operational"}
          </Badge>
        ),
      },
      {
        header: "Actions",
        render: (row: Holiday) =>
          canManage ? (
            <div className="flex gap-2">
              <Button
                variant="ghost"
                className="h-9 w-9 !px-0 !py-0"
                aria-label={`Edit ${row.name}`}
                title="Edit"
                onClick={() => {
                  mutation.reset();
                  setEditing(row);
                  setOpen(true);
                }}
              >
                <Pencil aria-hidden="true" className="h-4 w-4" />
              </Button>
              <Button
                variant="danger"
                className="h-9 w-9 !px-0 !py-0"
                aria-label={`Delete ${row.name}`}
                title="Delete"
                onClick={() => {
                  if (window.confirm(`Delete ${row.name}?`)) {
                    void deleteMutation.mutateAsync(row.id);
                  }
                }}
              >
                <Trash2 aria-hidden="true" className="h-4 w-4" />
              </Button>
            </div>
          ) : (
            <span className="text-slate-400">View only</span>
          ),
      },
    ],
    [canManage, deleteMutation, mutation, ordering],
  );

  return (
    <AppShell>
      <CrudPage
        title="Public Holidays"
        description=""
        action={
          canManage ? (
            <div className="flex gap-3">
              <Button
                variant="ghost"
                onClick={() => setCopyOpen(true)}
              >
                Copy from year
              </Button>
              <Button
                onClick={() => {
                  mutation.reset();
                  setEditing(null);
                  setOpen(true);
                }}
              >
                Add public holiday
              </Button>
            </div>
          ) : null
        }
        permissionNote={
          !canManage ? (
            <PageCard className="border-dashed border-slate-300 bg-slate-50/90 text-sm text-slate-600">
              Public holiday data is visible to you, but changes are restricted to calendar administrators.
            </PageCard>
          ) : undefined
        }
        isLoading={holidaysQuery.isLoading}
        isError={holidaysQuery.isError}
        onRetry={() => holidaysQuery.refetch()}
        data={holidaysQuery.data?.items}
        rowKey={(row) => row.id}
        columns={columns}
        emptyTitle="No public holidays yet"
        emptyDescription="Add public holidays so the budget calendar can be planned more realistically."
        modalOpen={open}
        modalTitle={editing ? "Edit public holiday" : "Create public holiday"}
        modalDescription="Tie each public holiday back to its financial year for easier planning."
        onCloseModal={() => {
          mutation.reset();
          setOpen(false);
          setEditing(null);
        }}
        modalContent={
          <HolidayForm
            financialYearOptions={yearOptions}
            initialValues={
              editing
                ? {
                  name: editing.name,
                  date: editing.date,
                  observed_date: editing.observed_date,
                  financial_year: editing.financial_year,
                  is_public_holiday: editing.is_public_holiday,
                }
                : undefined
            }
            isSubmitting={mutation.isPending}
            submitError={mutation.isError ? getErrorMessage(mutation.error, "Unable to save the public holiday.") : undefined}
            onCancel={() => {
              mutation.reset();
              setOpen(false);
              setEditing(null);
            }}
            onSubmit={async (values) => {
              await mutation.mutateAsync(values);
            }}
          />
        }
      />

      <CopyHolidaysModal
        open={copyOpen}
        onClose={() => setCopyOpen(false)}
        holidays={holidaysQuery.data?.items ?? []}
        financialYears={yearsQuery.data?.items ?? []}
        financialYearOptions={yearOptions}
        onSaved={async () => {
          await queryClient.invalidateQueries({ queryKey: ["holidays"] });
          setCopyOpen(false);
        }}
      />
    </AppShell>
  );
}
