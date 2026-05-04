import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import AppShell from "../../components/layout/AppShell";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import PageCard from "../../components/ui/PageCard";
import CrudPage from "../../components/crud/CrudPage";
import ProcessOwnerForm from "../../components/forms/ProcessOwnerForm";
import {
  createProcessOwner,
  deleteProcessOwner,
  listProcessOwners,
  updateProcessOwner,
} from "../../features/process-owners/api";
import { listProcessTypes } from "../../features/process-types/api";
import { listUsers } from "../../features/users/api";
import { getStoredUser } from "../../lib/auth";
import { getErrorMessage, hasRole } from "../../lib/utils";
import type { ProcessOwner } from "../../types";

export default function ProcessOwnersPage() {
  const queryClient = useQueryClient();
  const user = getStoredUser();
  const canManage = hasRole(user?.role, ["SUPER_ADMIN", "CALENDAR_ADMIN"]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<ProcessOwner | null>(null);
  const query = useQuery({ queryKey: ["process-owners"], queryFn: () => listProcessOwners() });
  const processTypesQuery = useQuery({
    queryKey: ["process-owner-form", "process-types"],
    queryFn: () => listProcessTypes({ page_size: 100 }),
    enabled: canManage,
  });
  const usersQuery = useQuery({
    queryKey: ["process-owner-form", "users"],
    queryFn: () => listUsers({ page_size: 100, ordering: "email" }),
    enabled: canManage,
  });
  const mutation = useMutation({
    mutationFn: async (values: Parameters<typeof createProcessOwner>[0]) => (editing ? updateProcessOwner(editing.id, values) : createProcessOwner(values)),
    meta: {
      successMessage: "Process owner saved successfully.",
      errorMessage: "Unable to save the process owner.",
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["process-owners"] });
      setOpen(false);
      setEditing(null);
    },
  });
  const deleteMutation = useMutation({
    mutationFn: deleteProcessOwner,
    meta: {
      successMessage: "Process owner deleted successfully.",
      errorMessage: "Unable to delete the process owner.",
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["process-owners"] });
    },
  });

  const columns = useMemo(
    () => [
      { header: "Name", render: (row: ProcessOwner) => <span className="font-medium text-slate-900">{row.name}</span> },
      { header: "Email", render: (row: ProcessOwner) => row.email || "-" },
      { header: "CD", render: (row: ProcessOwner) => row.cd || "-" },
      { header: "Division", render: (row: ProcessOwner) => row.division || "-" },
      { header: "Process Type", render: (row: ProcessOwner) => row.process_type_names?.join(", ") || "-" },
      {
        header: "Responsible users",
        render: (row: ProcessOwner) =>
          row.responsible_users_details?.length
            ? row.responsible_users_details
              .map((responsibleUser) => `${responsibleUser.first_name} ${responsibleUser.last_name}`.trim() || responsibleUser.email)
              .join(", ")
            : "-",
      },
      {
        header: "Status",
        render: (row: ProcessOwner) => <Badge tone={row.is_active ? "success" : "neutral"}>{row.is_active ? "Active" : "Inactive"}</Badge>,
      },
      {
        header: "Actions",
        render: (row: ProcessOwner) =>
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

  const responsibleUserOptions = useMemo(
    () =>
      (usersQuery.data?.items ?? []).map((userOption) => ({
        value: userOption.id,
        label: `${userOption.first_name} ${userOption.last_name}`.trim() || userOption.email,
      })),
    [usersQuery.data],
  );

  const processTypeOptions = useMemo(
    () =>
      (processTypesQuery.data?.items ?? []).map((processType) => ({
        value: processType.id,
        label: processType.name,
      })),
    [processTypesQuery.data],
  );

  return (
    <AppShell>
      <CrudPage
        title="Process Owners"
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
              Add process owner
            </Button>
          ) : null
        }
        permissionNote={
          !canManage ? (
            <PageCard className="border-dashed border-slate-300 bg-slate-50/90 text-sm text-slate-600">
              You can review process owners here, but only calendar administrators can change this register.
            </PageCard>
          ) : undefined
        }
        isLoading={query.isLoading}
        isError={query.isError}
        onRetry={() => query.refetch()}
        data={query.data?.items}
        rowKey={(row) => row.id}
        columns={columns}
        emptyTitle="No process owners yet"
        emptyDescription="Add the departments, units, or accountable people who own budget milestones."
        modalOpen={open}
        modalTitle={editing ? "Edit process owner" : "Create process owner"}
        modalDescription="Owners can be departments, committees, or named accountable leads."
        onCloseModal={() => {
          mutation.reset();
          setOpen(false);
          setEditing(null);
        }}
        modalContent={
          <ProcessOwnerForm
            initialValues={
              editing
                ? {
                  name: editing.name,
                  email: editing.email,
                  cd: editing.cd,
                  division: editing.division,
                  process_types: editing.process_types,
                  is_active: editing.is_active,
                  responsible_users: editing.responsible_users,
                }
                : undefined
            }
            isSubmitting={mutation.isPending}
            submitError={mutation.isError ? getErrorMessage(mutation.error, "Unable to save the process owner.") : undefined}
            processTypeOptions={processTypeOptions}
            responsibleUserOptions={responsibleUserOptions}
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
