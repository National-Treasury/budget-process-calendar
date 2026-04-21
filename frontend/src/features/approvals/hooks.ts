import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  approveRequest,
  cancelRequest,
  createApprovalRequest,
  getApproval,
  listApprovals,
  rejectRequest,
  type ApprovalCreatePayload,
  type ApprovalFilters,
} from "./api";

export function useApprovals(params?: ApprovalFilters) {
  return useQuery({
    queryKey: ["approvals", params],
    queryFn: () => listApprovals(params),
  });
}

export function useApproval(id: number | null) {
  return useQuery({
    queryKey: ["approval", id],
    queryFn: () => getApproval(id as number),
    enabled: !!id,
  });
}

export function useCreateApprovalRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: ApprovalCreatePayload) => createApprovalRequest(payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["approvals"] });
    },
  });
}

export function useApproveRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, decision_notes }: { id: number; decision_notes?: string }) => approveRequest(id, decision_notes),
    onSuccess: async (_, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["approvals"] }),
        queryClient.invalidateQueries({ queryKey: ["approval", variables.id] }),
        queryClient.invalidateQueries({ queryKey: ["events"] }),
        queryClient.invalidateQueries({ queryKey: ["financial-years"] }),
      ]);
    },
  });
}

export function useRejectRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, decision_notes }: { id: number; decision_notes: string }) => rejectRequest(id, decision_notes),
    onSuccess: async (_, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["approvals"] }),
        queryClient.invalidateQueries({ queryKey: ["approval", variables.id] }),
      ]);
    },
  });
}

export function useCancelRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => cancelRequest(id),
    onSuccess: async (result) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["approvals"] }),
        queryClient.invalidateQueries({ queryKey: ["approval", result.id] }),
      ]);
    },
  });
}
