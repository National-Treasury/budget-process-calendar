import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import AppShell from "../../components/layout/AppShell";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import PageCard from "../../components/ui/PageCard";
import CrudPage from "../../components/crud/CrudPage";
import ProcessOwnerForm from "../../components/forms/ProcessOwnerForm";
import SortableHeader from "../../components/ui/SortableHeader";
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
import type { AuthUser, ProcessOwner, SelectOption } from "../../types";

type ProcessOwnerOrdering =
  | "name"
  | "-name"
  | "cd"
  | "-cd"
  | "division"
  | "-division"
  | "is_active"
  | "-is_active";

export default function ProcessOwnersPage() {
  const queryClient = useQueryClient();
  const user = getStoredUser();
  const canManage = hasRole(user?.role, ["SUPER_ADMIN", "CALENDAR_ADMIN"]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<ProcessOwner | null>(null);
  const [ordering, setOrdering] = useState<ProcessOwnerOrdering>("name");
  const query = useQuery({
    queryKey: ["process-owners", ordering],
    queryFn: () => listProcessOwners({ ordering }),
  });
  const usersQuery = useQuery({
    queryKey: ["process-owner-form", "users"],
    queryFn: () => listUsers({ page_size: 100, ordering: "first_name" }),
    enabled: canManage,
  });
  const processTypesQuery = useQuery({
    queryKey: ["process-owner-form", "process-types"],
    queryFn: () => listProcessTypes({ page_size: 100 }),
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
      {
        header: <SortableHeader label="Name" field="name" ordering={ordering} onChange={setOrdering} />,
        render: (row: ProcessOwner) => <span className="font-medium text-slate-900">{row.name}</span>,
      },
      { header: <SortableHeader label="CD" field="cd" ordering={ordering} onChange={setOrdering} />, render: (row: ProcessOwner) => row.cd || "-" },
      {
        header: <SortableHeader label="Division" field="division" ordering={ordering} onChange={setOrdering} />,
        render: (row: ProcessOwner) => row.division || "-",
      },
      { header: "Process Types", render: (row: ProcessOwner) => row.process_type_names?.join(", ") || "-" },
      {
        header: <SortableHeader label="Status" field="is_active" ordering={ordering} onChange={setOrdering} />,
        render: (row: ProcessOwner) => <Badge tone={row.is_active ? "success" : "neutral"}>{row.is_active ? "Active" : "Inactive"}</Badge>,
      },
      {
        header: "Actions",
        render: (row: ProcessOwner) =>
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

  const userOptions: SelectOption[] = useMemo(() => {
    const options = (usersQuery.data?.items ?? []).map((userOption: AuthUser) => {
      const displayName = `${userOption.first_name} ${userOption.last_name}`.trim() || userOption.email;
      return {
        key: userOption.id,
        label: displayName === userOption.email ? displayName : `${displayName} (${userOption.email})`,
        value: displayName,
      };
    });

    if (editing?.name && !options.some((option) => option.value === editing.name)) {
      return [{ key: `current-${editing.id}`, label: editing.name, value: editing.name }, ...options];
    }

    return options;
  }, [editing, usersQuery.data]);

  const processTypeOptions: SelectOption[] = useMemo(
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
                  cd: editing.cd,
                  division: editing.division,
                  process_types: editing.process_types,
                  is_active: editing.is_active,
                }
                : undefined
            }
            isSubmitting={mutation.isPending}
            submitError={mutation.isError ? getErrorMessage(mutation.error, "Unable to save the process owner.") : undefined}
            userOptions={userOptions}
            processTypeOptions={processTypeOptions}
            usersLoading={usersQuery.isLoading}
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
