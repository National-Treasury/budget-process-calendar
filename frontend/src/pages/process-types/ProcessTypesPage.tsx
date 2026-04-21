import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import AppShell from "../../components/layout/AppShell";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import PageCard from "../../components/ui/PageCard";
import CrudPage from "../../components/crud/CrudPage";
import ProcessTypeForm from "../../components/forms/ProcessTypeForm";
import {
  createProcessType,
  deleteProcessType,
  listProcessTypes,
  updateProcessType,
} from "../../features/process-types/api";
import { getStoredUser } from "../../lib/auth";
import { getErrorMessage, hasRole } from "../../lib/utils";
import type { ProcessType } from "../../types";

export default function ProcessTypesPage() {
  const queryClient = useQueryClient();
  const user = getStoredUser();
  const canManage = hasRole(user?.role, ["SUPER_ADMIN", "CALENDAR_ADMIN", "PROCESS_ADMIN"]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<ProcessType | null>(null);
  const query = useQuery({ queryKey: ["process-types"], queryFn: () => listProcessTypes() });
  const mutation = useMutation({
    mutationFn: async (values: Parameters<typeof createProcessType>[0]) => (editing ? updateProcessType(editing.id, values) : createProcessType(values)),
    meta: {
      successMessage: "Process type saved successfully.",
      errorMessage: "Unable to save the process type.",
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["process-types"] });
      setOpen(false);
      setEditing(null);
    },
  });
  const deleteMutation = useMutation({
    mutationFn: deleteProcessType,
    meta: {
      successMessage: "Process type deleted successfully.",
      errorMessage: "Unable to delete the process type.",
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["process-types"] });
    },
  });

  const columns = useMemo(
    () => [
      { header: "Name", render: (row: ProcessType) => <span className="font-medium text-slate-900">{row.name}</span> },
      {
        header: "Color",
        render: (row: ProcessType) => (
          <div className="flex items-center gap-2">
            <div className="h-6 w-6 rounded-full border border-slate-200" style={{ backgroundColor: row.color }} />
            <span className="text-xs font-mono text-slate-500 uppercase">{row.color}</span>
          </div>
        ),
      },
      { header: "Description", render: (row: ProcessType) => row.description || "-" },
      {
        header: "Status",
        render: (row: ProcessType) => <Badge tone={row.is_active ? "success" : "neutral"}>{row.is_active ? "Active" : "Inactive"}</Badge>,
      },
      {
        header: "Actions",
        render: (row: ProcessType) =>
          canManage ? (
            <div className="flex gap-2">
              <Button
                variant="ghost"
                onClick={() => {
                  mutation.reset();
                  setEditing(row);
                  setOpen(true);
                }}
              >
                Edit
              </Button>
              <Button
                variant="danger"
                onClick={() => {
                  if (window.confirm(`Delete ${row.name}?`)) {
                    void deleteMutation.mutateAsync(row.id);
                  }
                }}
              >
                Delete
              </Button>
            </div>
          ) : (
            <span className="text-slate-400">View only</span>
          ),
      },
    ],
    [canManage, deleteMutation, mutation],
  );

  return (
    <AppShell>
      <CrudPage
        title="Process Types"
        description=""
        action={
          canManage ? (
            <Button
              onClick={() => {
                mutation.reset();
                setEditing(null);
                setOpen(true);
              }}
            >
              Add process type
            </Button>
          ) : null
        }
        permissionNote={
          !canManage ? (
            <PageCard className="border-dashed border-slate-300 bg-slate-50/90 text-sm text-slate-600">
              You can review process types here, but only calendar administrators can maintain this master data.
            </PageCard>
          ) : undefined
        }
        isLoading={query.isLoading}
        isError={query.isError}
        onRetry={() => query.refetch()}
        data={query.data?.items}
        rowKey={(row) => row.id}
        columns={columns}
        emptyTitle="No process types yet"
        emptyDescription="Create classifications like budget cycle, hearings, submission deadlines, or review milestones."
        modalOpen={open}
        modalTitle={editing ? "Edit process type" : "Create process type"}
        modalDescription="These categories help teams filter and report on different budget activities."
        onCloseModal={() => {
          mutation.reset();
          setOpen(false);
          setEditing(null);
        }}
        modalContent={
          <ProcessTypeForm
            initialValues={
              editing
                ? {
                  name: editing.name,
                  description: editing.description,
                  color: editing.color,
                  is_active: editing.is_active,
                }
                : undefined
            }
            isSubmitting={mutation.isPending}
            submitError={mutation.isError ? getErrorMessage(mutation.error, "Unable to save the process type.") : undefined}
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
