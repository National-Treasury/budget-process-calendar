import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { Navigate } from "react-router-dom";
import CrudPage from "../../components/crud/CrudPage";
import UserForm from "../../components/forms/UserForm";
import AppShell from "../../components/layout/AppShell";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";
import Pagination from "../../components/ui/Pagination";
import PageCard from "../../components/ui/PageCard";
import Select from "../../components/ui/Select";
import { listProcessOwners } from "../../features/process-owners/api";
import { listProcessTypes } from "../../features/process-types/api";
import { createUser, deleteUser, listUsers, updateUser } from "../../features/users/api";
import { getStoredUser } from "../../lib/auth";
import { getErrorMessage, hasRole, ROLE_LABELS } from "../../lib/utils";
import type { AuthUser, SelectOption } from "../../types";

export default function UsersPage() {
  const queryClient = useQueryClient();
  const user = getStoredUser();
  const isSuperAdmin = hasRole(user?.role, ["SUPER_ADMIN"]);
  const canManage = hasRole(user?.role, ["SUPER_ADMIN", "PROCESS_ADMIN"]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<AuthUser | null>(null);
  const [search, setSearch] = useState("");
  const [ordering, setOrdering] = useState("email");
  const [page, setPage] = useState(1);

  useEffect(() => {
    setPage(1);
  }, [search, ordering]);

  const usersQuery = useQuery({
    queryKey: ["users", search, ordering, page],
    queryFn: () =>
      listUsers({
        q: search || undefined,
        ordering,
        page,
        page_size: 10,
      }),
    enabled: canManage,
  });

  const processOwnersQuery = useQuery({
    queryKey: ["process-owners"],
    queryFn: () => listProcessOwners({ page_size: 100 }),
    enabled: isSuperAdmin,
  });
  const processTypesQuery = useQuery({
    queryKey: ["user-form", "process-types"],
    queryFn: () => listProcessTypes({ page_size: 100 }),
    enabled: isSuperAdmin,
  });

  const processOwnerOptions: SelectOption[] = useMemo(
    () =>
      processOwnersQuery.data?.items.map((po) => ({
        label: po.cd || po.name,
        value: po.id,
      })) ?? [],
    [processOwnersQuery.data],
  );
  const processTypeOptions: SelectOption[] = useMemo(
    () =>
      processTypesQuery.data?.items.map((processType) => ({
        label: processType.name,
        value: processType.id,
      })) ?? [],
    [processTypesQuery.data],
  );

  const createUserMutation = useMutation({
    mutationFn: createUser,
    meta: {
      successMessage: "User added and invite link sent.",
      errorMessage: "Unable to add user.",
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["users"] });
      setOpen(false);
    },
  });
  const updateUserMutation = useMutation({
    mutationFn: ({ id, values }: { id: number; values: Parameters<typeof updateUser>[1] }) => updateUser(id, values),
    meta: {
      successMessage: "User updated successfully.",
      errorMessage: "Unable to update user.",
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["users"] });
      setOpen(false);
      setEditing(null);
    },
  });
  const deleteUserMutation = useMutation({
    mutationFn: deleteUser,
    meta: {
      successMessage: "User deleted successfully.",
      errorMessage: "Unable to delete user.",
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["users"] });
    },
  });

  const columns = useMemo(
    () => [
      { header: "Email", render: (row: AuthUser) => <span className="font-medium text-slate-900">{row.email}</span> },
      {
        header: "Name",
        render: (row: AuthUser) => `${row.first_name} ${row.last_name}`.trim() || "-",
      },
      { header: "Role", render: (row: AuthUser) => <Badge tone="neutral">{ROLE_LABELS[row.role]}</Badge> },
      {
        header: "Group (Process)",
        render: (row: AuthUser) => row.assigned_process_owner_name || (hasRole(row.role, ["SUPER_ADMIN", "CALENDAR_ADMIN"]) ? "N/A" : "-"),
      },
      {
        header: "Process Types",
        render: (row: AuthUser) => row.assigned_process_type_names?.join(", ") || "-",
      },
      { header: "Created", render: (row: AuthUser) => new Date(row.created_at).toLocaleDateString("en-ZA") },
      {
        header: "Actions",
        render: (row: AuthUser) => (
          <div className="flex flex-wrap gap-2">
            <Button
              variant="ghost"
              onClick={() => {
                updateUserMutation.reset();
                createUserMutation.reset();
                setEditing(row);
                setOpen(true);
              }}
            >
              Edit
            </Button>
            <Button
              variant="danger"
              disabled={deleteUserMutation.isPending || row.id === user?.id}
              onClick={() => {
                if (window.confirm(`Delete user ${row.email}?`)) {
                  void deleteUserMutation.mutateAsync(row.id);
                }
              }}
            >
              Delete
            </Button>
          </div>
        ),
      },
    ],
    [createUserMutation, deleteUserMutation, updateUserMutation, user?.id],
  );

  if (!canManage) {
    return <Navigate to="/" replace />;
  }

  return (
    <AppShell>
      <CrudPage
        title="Users"
        description=""
        action={
          <Button
            onClick={() => {
              createUserMutation.reset();
              updateUserMutation.reset();
              setEditing(null);
              setOpen(true);
            }}
          >
            Add user
          </Button>
        }
        filters={
          <PageCard className="grid gap-4 md:grid-cols-2">
            <Input
              label="Search users"
              placeholder="Search by email, name, or role"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <Select
              label="Sort by"
              value={ordering}
              onChange={(event) => setOrdering(event.target.value)}
              options={[
                { label: "Email (A-Z)", value: "email" },
                { label: "Email (Z-A)", value: "-email" },
                { label: "First name (A-Z)", value: "first_name" },
                { label: "First name (Z-A)", value: "-first_name" },
                { label: "Last name (A-Z)", value: "last_name" },
                { label: "Last name (Z-A)", value: "-last_name" },
                { label: "Role (A-Z)", value: "role" },
                { label: "Role (Z-A)", value: "-role" },
                { label: "Newest first", value: "-created_at" },
                { label: "Oldest first", value: "created_at" },
              ]}
            />
          </PageCard>
        }
        isLoading={usersQuery.isLoading}
        isError={usersQuery.isError}
        onRetry={() => usersQuery.refetch()}
        data={usersQuery.data?.items}
        rowKey={(row) => row.id}
        columns={columns}
        emptyTitle="No users found"
        emptyDescription="Add users to grant access."
        pagination={
          <Pagination
            currentPage={usersQuery.data?.page ?? 1}
            totalCount={usersQuery.data?.total ?? 0}
            pageSize={usersQuery.data?.page_size ?? 10}
            onPageChange={setPage}
          />
        }
        modalOpen={open}
        modalTitle={editing ? "Edit user" : "Add user"}
        modalDescription={
          editing
            ? "Update user details and role assignments."
            : "A Windows login invitation link will be emailed to the user."
        }
        onCloseModal={() => {
          createUserMutation.reset();
          updateUserMutation.reset();
          setOpen(false);
          setEditing(null);
        }}
        modalContent={
          <UserForm
            initialValues={
              editing
                ? {
                  email: editing.email,
                  first_name: editing.first_name,
                  last_name: editing.last_name,
                  role: editing.role,
                  assigned_process_owner: editing.assigned_process_owner,
                  assigned_process_types: editing.assigned_process_types,
                }
                : undefined
            }
            processOwnerOptions={processOwnerOptions}
            processTypeOptions={processTypeOptions}
            submitLabel={editing ? "Save changes" : "Add user"}
            isSubmitting={createUserMutation.isPending || updateUserMutation.isPending}
            submitError={
              updateUserMutation.isError
                ? getErrorMessage(updateUserMutation.error, "Unable to update user.")
                : createUserMutation.isError
                  ? getErrorMessage(createUserMutation.error, "Unable to add user.")
                  : undefined
            }
            onCancel={() => {
              createUserMutation.reset();
              updateUserMutation.reset();
              setOpen(false);
              setEditing(null);
            }}
            onSubmit={async (values) => {
              if (editing) {
                await updateUserMutation.mutateAsync({ id: editing.id, values });
                return;
              }
              await createUserMutation.mutateAsync(values);
            }}
          />
        }
      />
    </AppShell>
  );
}
