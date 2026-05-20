import api, { type ApiEnvelope } from "../../lib/api";
import type { IntegrationSettings } from "./types";

export interface IntegrationSettingsPatchPayload {
  teams_notifications_enabled?: boolean;
  teams_webhook_url?: string;
  regenerate_ics_token?: boolean;
}

export async function getIntegrationSettings() {
  const response = await api.get<ApiEnvelope<IntegrationSettings>>("/api/v1/integrations/settings");
  return response.data.data;
}

export async function updateIntegrationSettings(payload: IntegrationSettingsPatchPayload) {
  const response = await api.patch<ApiEnvelope<IntegrationSettings>>("/api/v1/integrations/settings", payload);
  return response.data.data;
}

export async function connectMicrosoft(payload?: { authorization_code?: string; redirect_uri?: string }) {
  const response = await api.post<ApiEnvelope<IntegrationSettings>>(
    "/api/v1/integrations/microsoft/connect",
    payload ?? {},
  );
  return response.data.data;
}

export async function disconnectMicrosoft() {
  const response = await api.post<ApiEnvelope<IntegrationSettings>>("/api/v1/integrations/microsoft/disconnect", {});
  return response.data.data;
}

export async function syncMicrosoft() {
  const response = await api.post<ApiEnvelope<IntegrationSettings>>("/api/v1/integrations/microsoft/sync", {});
  return response.data.data;
}
