import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { deleteNotification, listNotifications, markAllNotificationsRead, markNotificationRead } from "./api";

export function useNotifications(params?: { page?: number; page_size?: number }) {
  return useQuery({
    queryKey: ["notifications", params?.page ?? 1, params?.page_size ?? 20],
    queryFn: () => listNotifications(params),
  });
}

export function useMarkNotificationRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => markNotificationRead(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
  });
}

export function useMarkAllNotificationsRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: markAllNotificationsRead,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
  });
}

export function useDeleteNotification() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => deleteNotification(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
  });
}
