import api, { type ApiEnvelope, type PaginatedResponse } from "../../lib/api";
import type { AuthUser, Role } from "../../types";

export interface UserCreatePayload {
  email: string;
  first_name: string;
  last_name: string;
  role: Role;
  assigned_process_owner?: number | null;
  assigned_process_types?: number[];
}

export type UserUpdatePayload = Partial<UserCreatePayload>;

export interface UserInviteResponse {
  user: AuthUser;
  invite_sent: boolean;
  invite_link: string;
}

export interface ListUsersParams {
  q?: string;
  role?: Role;
  ordering?: string;
  page?: number;
  page_size?: number;
}

export async function listUsers(params?: ListUsersParams) {
  const response = await api.get<ApiEnvelope<PaginatedResponse<AuthUser>>>("/api/v1/auth/users", { params });
  return response.data.data;
}

export async function createUser(payload: UserCreatePayload) {
  const response = await api.post<ApiEnvelope<UserInviteResponse>>("/api/v1/auth/users", payload);
  return response.data.data;
}

export async function updateUser(id: number, payload: UserUpdatePayload) {
  const response = await api.patch<ApiEnvelope<AuthUser>>(`/api/v1/auth/users/${id}`, payload);
  return response.data.data;
}

export async function deleteUser(id: number) {
  const response = await api.delete<ApiEnvelope<{ deleted: boolean }>>(`/api/v1/auth/users/${id}`);
  return response.data.data;
}
