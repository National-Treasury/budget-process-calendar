import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Trash2 } from "lucide-react";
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
import SortableHeader from "../../components/ui/SortableHeader";
import { listProcessTypes } from "../../features/process-types/api";
import { createUser, deleteUser, listUsers, updateUser } from "../../features/users/api";
import { getStoredUser } from "../../lib/auth";
import { getErrorMessage, hasRole, ROLE_LABELS } from "../../lib/utils";
import type { AuthUser, SelectOption } from "../../types";

type UserOrdering =
  | "email"
  | "-email"
  | "first_name"
  | "-first_name"
  | "last_name"
  | "-last_name"
  | "role"
  | "-role"
  | "created_at"
  | "-created_at";

export default function UsersPage() {
  const queryClient = useQueryClient();
  const user = getStoredUser();
  const canManage = hasRole(user?.role, ["SUPER_ADMIN"]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<AuthUser | null>(null);
  const [search, setSearch] = useState("");
  const [ordering, setOrdering] = useState<UserOrdering>("email");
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
  const processTypesQuery = useQuery({
    queryKey: ["user-form", "process-types"],
    queryFn: () => listProcessTypes({ page_size: 100 }),
    enabled: canManage,
  });

  const createUserMutation = useMutation({
    mutationFn: createUser,
    meta: {
      successMessage: "User added and temporary password emailed.",
      errorMessage: "Unable to add user.",
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["users"] }),
        queryClient.invalidateQueries({ queryKey: ["contact-users"] }),
        queryClient.invalidateQueries({ queryKey: ["technical-contact-users"] }),
      ]);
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
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["users"] }),
        queryClient.invalidateQueries({ queryKey: ["contact-users"] }),
        queryClient.invalidateQueries({ queryKey: ["technical-contact-users"] }),
      ]);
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
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["users"] }),
        queryClient.invalidateQueries({ queryKey: ["contact-users"] }),
        queryClient.invalidateQueries({ queryKey: ["technical-contact-users"] }),
      ]);
    },
  });

  const columns = useMemo(
    () => [
      {
        header: <SortableHeader label="Name" field="first_name" ordering={ordering} onChange={setOrdering} />,
        render: (row: AuthUser) => row.first_name || "-",
      },
      {
        header: <SortableHeader label="Surname" field="last_name" ordering={ordering} onChange={setOrdering} />,
        render: (row: AuthUser) => row.last_name || "-",
      },
      {
        header: <SortableHeader label="Email" field="email" ordering={ordering} onChange={setOrdering} />,
        render: (row: AuthUser) => <span className="font-medium text-slate-900">{row.email}</span>,
      },
      { header: <SortableHeader label="Role" field="role" ordering={ordering} onChange={setOrdering} />, render: (row: AuthUser) => <Badge tone="neutral">{ROLE_LABELS[row.role]}</Badge> },
      {
        header: "External contact",
        render: (row: AuthUser) => <Badge tone={row.show_external_contact ? "success" : "neutral"}>{row.show_external_contact ? "Shown" : "Hidden"}</Badge>,
      },
      {
        header: "Technical queries",
        render: (row: AuthUser) => <Badge tone={row.show_technical_contact ? "success" : "neutral"}>{row.show_technical_contact ? "Shown" : "Hidden"}</Badge>,
      },
      {
        header: "Actions",
        render: (row: AuthUser) => (
          <div className="flex flex-wrap gap-2">
            <Button
              variant="ghost"
              className="h-9 w-9 !px-0 !py-0"
              aria-label={`Edit user ${row.email}`}
              title="Edit"
              onClick={() => {
                updateUserMutation.reset();
                createUserMutation.reset();
                setEditing(row);
                setOpen(true);
              }}
            >
              <Pencil aria-hidden="true" className="h-4 w-4" />
            </Button>
            <Button
              variant="danger"
              disabled={deleteUserMutation.isPending || row.id === user?.id}
              className="h-9 w-9 !px-0 !py-0"
              aria-label={`Delete user ${row.email}`}
              title="Delete"
              onClick={() => {
                if (window.confirm(`Delete user ${row.email}?`)) {
                  void deleteUserMutation.mutateAsync(row.id);
                }
              }}
            >
              <Trash2 aria-hidden="true" className="h-4 w-4" />
            </Button>
          </div>
        ),
      },
    ],
    [createUserMutation, deleteUserMutation, ordering, updateUserMutation, user?.id],
  );

  const processTypeOptions: SelectOption[] = useMemo(
    () =>
      (processTypesQuery.data?.items ?? []).map((processType) => ({
        value: processType.id,
        label: processType.name,
      })),
    [processTypesQuery.data],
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
          <PageCard>
            <Input
              label="Search users"
              placeholder="Search by email, name, or role"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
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
            : "A temporary password will be emailed to the user."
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
                  assigned_process_types: editing.assigned_process_types,
                  show_external_contact: editing.show_external_contact,
                  show_technical_contact: editing.show_technical_contact,
                }
                : undefined
            }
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
