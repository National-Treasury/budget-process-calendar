import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import AppShell from "../../components/layout/AppShell";
import ExportButtonGroup from "../../components/reports/ExportButtonGroup";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import PageCard from "../../components/ui/PageCard";
import CrudPage from "../../components/crud/CrudPage";
import FinancialYearForm from "../../components/forms/FinancialYearForm";
import {
  createFinancialYear,
  deleteFinancialYear,
  listFinancialYears,
  updateFinancialYear,
} from "../../features/financial-years/api";
import { getStoredUser } from "../../lib/auth";
import { formatDate, hasRole, getErrorMessage } from "../../lib/utils";
import { LockToggle } from "../../components/financial-years/LockToggle";
import { ArchiveToggle } from "../../components/financial-years/ArchiveToggle";
import type { FinancialYear } from "../../types";

export default function FinancialYearsPage() {
  const queryClient = useQueryClient();
  const user = getStoredUser();
  const canManage = hasRole(user?.role, ["SUPER_ADMIN", "CALENDAR_ADMIN"]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<FinancialYear | null>(null);
  const query = useQuery({ queryKey: ["financial-years"], queryFn: () => listFinancialYears() });
  const mutation = useMutation({
    mutationFn: async (values: Parameters<typeof createFinancialYear>[0]) =>
      editing ? updateFinancialYear(editing.id, values) : createFinancialYear(values),
    meta: {
      successMessage: "Financial year saved successfully.",
      errorMessage: "Unable to save the financial year.",
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["financial-years"] });
      setOpen(false);
      setEditing(null);
    },
  });
  const deleteMutation = useMutation({
    mutationFn: deleteFinancialYear,
    meta: {
      successMessage: "Financial year deleted successfully.",
      errorMessage: "Unable to delete the financial year.",
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["financial-years"] });
    },
  });

  const columns = useMemo(
    () => [
      {
        header: "Name",
        render: (row: FinancialYear) => <span className="font-medium text-slate-900">{row.name}</span>,
        className: "w-28 whitespace-nowrap",
      },
      { header: "Start", render: (row: FinancialYear) => formatDate(row.start_date), className: "w-32 whitespace-nowrap" },
      { header: "End", render: (row: FinancialYear) => formatDate(row.end_date), className: "w-32 whitespace-nowrap" },
      {
        header: "Status",
        render: (row: FinancialYear) => (
          <div className="flex gap-2 whitespace-nowrap">
            <Badge tone={row.is_active ? "success" : "neutral"}>{row.is_active ? "Active" : "Inactive"}</Badge>
            {row.is_locked && <Badge tone="neutral">Locked</Badge>}
            {row.is_archived && <Badge tone="neutral">Archived</Badge>}
          </div>
        ),
        className: "w-32 whitespace-nowrap",
      },
      {
        header: "Actions",
        render: (row: FinancialYear) =>
          canManage ? (
            <div className="flex gap-1.5">
              <Button
                variant="ghost"
                className="h-9 w-9 !px-0 !py-0"
                aria-label={`Edit ${row.name}`}
                title="Edit financial year"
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
                title="Delete financial year"
                onClick={() => {
                  if (window.confirm(`Delete ${row.name}?`)) {
                    void deleteMutation.mutateAsync(row.id);
                  }
                }}
              >
                <Trash2 aria-hidden="true" className="h-4 w-4" />
              </Button>
              <ArchiveToggle
                id={row.id}
                isArchived={row.is_archived || false}
                onUpdate={() => query.refetch()}
              />
              <LockToggle
                id={row.id}
                isLocked={row.is_locked || false}
                onUpdate={() => query.refetch()}
              />
            </div>
          ) : (
            <span className="text-slate-400">View only</span>
          ),
        className: "w-40 whitespace-nowrap",
      },
    ],
    [canManage, deleteMutation, mutation, query.refetch],
  );

  return (
    <AppShell>
      <CrudPage
        title="Financial Years"
        description=""
        action={
          <div className="flex gap-3">
            <ExportButtonGroup />
            {canManage ? (
              <div className="flex gap-3">
                <Link to="/financial-years/duplicate">
                  <Button variant="ghost">Rollover wizard</Button>
                </Link>
                <Button
                  onClick={() => {
                    mutation.reset();
                    setEditing(null);
                    setOpen(true);
                  }}
                >
                  Add financial year
                </Button>
              </div>
            ) : null}
          </div>
        }
        // filters={<ReportSummaryPanel />}
        permissionNote={
          !canManage ? (
            <PageCard className="border-dashed border-slate-300 bg-slate-50/90 text-sm text-slate-600">
              You have read-only access on master data in Sprint 1. Create and edit actions are reserved for calendar administrators.
            </PageCard>
          ) : undefined
        }
        isLoading={query.isLoading}
        isError={query.isError}
        onRetry={() => query.refetch()}
        data={query.data?.items}
        rowKey={(row) => row.id}
        columns={columns}
        tableClassName="w-auto min-w-fit"
        tableCardClassName="mx-auto w-fit max-w-full"
        emptyTitle="No financial years yet"
        emptyDescription="Create the first financial year so events and public holidays can be linked to the budget cycle."
        emptyAction={
          canManage ? (
            <Button
              onClick={() => {
                mutation.reset();
                setEditing(null);
                setOpen(true);
              }}
            >
              Create the first record
            </Button>
          ) : undefined
        }
        modalOpen={open}
        modalTitle={editing ? "Edit financial year" : "Create financial year"}
        modalDescription="Keep the platform aligned to the correct annual budget cycle."
        onCloseModal={() => {
          mutation.reset();
          setOpen(false);
          setEditing(null);
        }}
        modalContent={
          <FinancialYearForm
            initialValues={
              editing
                ? {
                  name: editing.name,
                  start_date: editing.start_date,
                  end_date: editing.end_date,
                  is_active: editing.is_active,
                }
                : undefined
            }
            isSubmitting={mutation.isPending}
            submitError={mutation.isError ? getErrorMessage(mutation.error, "Unable to save the financial year.") : undefined}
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
    </AppShell>
  );
}
