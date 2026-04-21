import api, { type ApiEnvelope } from "../../lib/api";
import type { WebhookSubscription } from "../../types";

export async function listWebhooks() {
  const response = await api.get<ApiEnvelope<WebhookSubscription[]>>("/api/v1/webhooks");
  return response.data.data;
}

export async function createWebhook(payload: {
  name: string;
  target_url: string;
  event_types: string[];
  secret?: string;
  is_active?: boolean;
}) {
  const response = await api.post<ApiEnvelope<WebhookSubscription>>("/api/v1/webhooks", payload);
  return response.data.data;
}

export async function deleteWebhook(id: number) {
  const response = await api.delete<ApiEnvelope<{ deleted: boolean }>>(`/api/v1/webhooks/${id}`);
  return response.data.data;
}

export async function testWebhook(payload: { webhook_id: number; event_type?: string; payload?: Record<string, unknown> }) {
  const response = await api.post<
    ApiEnvelope<{
      webhook_id: number;
      event_type: string;
      delivered: boolean;
      status_code: number | null;
      response_body: string;
      error: string;
    }>
  >("/api/v1/webhooks/test", payload);
  return response.data.data;
}
