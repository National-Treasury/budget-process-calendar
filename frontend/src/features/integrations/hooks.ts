import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  connectMicrosoft,
  disconnectMicrosoft,
  getIntegrationSettings,
  syncMicrosoft,
  updateIntegrationSettings,
  type IntegrationSettingsPatchPayload,
} from "./api";

export function useIntegrationSettings(enabled = true) {
  return useQuery({
    queryKey: ["integrations", "settings"],
    queryFn: getIntegrationSettings,
    enabled,
  });
}

export function useUpdateIntegrationSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: IntegrationSettingsPatchPayload) => updateIntegrationSettings(payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["integrations", "settings"] });
    },
  });
}

export function useConnectMicrosoft() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload?: { authorization_code?: string; redirect_uri?: string }) => connectMicrosoft(payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["integrations", "settings"] });
    },
  });
}

export function useDisconnectMicrosoft() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: disconnectMicrosoft,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["integrations", "settings"] });
    },
  });
}

export function useSyncMicrosoft() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: syncMicrosoft,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["integrations", "settings"] });
    },
  });
}
