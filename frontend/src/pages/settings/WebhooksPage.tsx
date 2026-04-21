import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import WebhookManager from "../../components/settings/WebhookManager";
import AppShell from "../../components/layout/AppShell";
import PageContainer from "../../components/layout/PageContainer";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import PageCard from "../../components/ui/PageCard";
import { createWebhook, deleteWebhook, listWebhooks, testWebhook } from "../../features/webhooks/api";
import { getErrorMessage } from "../../lib/utils";

export default function WebhooksPage() {
  const queryClient = useQueryClient();
  const webhooksQuery = useQuery({
    queryKey: ["webhooks"],
    queryFn: listWebhooks,
  });
  const createMutation = useMutation({
    mutationFn: createWebhook,
    meta: {
      successMessage: "Webhook saved successfully.",
      errorMessage: "Unable to save webhook.",
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["webhooks"] });
    },
  });
  const deleteMutation = useMutation({
    mutationFn: deleteWebhook,
    meta: {
      successMessage: "Webhook deleted successfully.",
      errorMessage: "Unable to delete webhook.",
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["webhooks"] });
    },
  });
  const testMutation = useMutation({
    mutationFn: (webhookId: number) => testWebhook({ webhook_id: webhookId, payload: { probe: "ui-test" } }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["webhooks"] });
    },
  });

  const errorMessage = getErrorMessage(
    webhooksQuery.error ?? createMutation.error ?? deleteMutation.error ?? testMutation.error,
    "Webhook operations are currently unavailable.",
  );

  return (
    <AppShell>
      <PageContainer
        title="Webhook Manager"
        description="Connect external systems by subscribing to budget calendar event updates and testing deliveries safely."
      >
        {webhooksQuery.isLoading ? <LoadingState message="Loading webhooks..." /> : null}
        {webhooksQuery.isError ? <ErrorState message="Webhooks could not be loaded." onRetry={() => webhooksQuery.refetch()} /> : null}
        {createMutation.isError || deleteMutation.isError || testMutation.isError ? (
          <PageCard className="border border-rose-200 bg-rose-50/80 text-sm text-rose-700">{errorMessage}</PageCard>
        ) : null}

        {!webhooksQuery.isLoading && !webhooksQuery.isError ? (
          <WebhookManager
            webhooks={webhooksQuery.data ?? []}
            isLoading={createMutation.isPending || deleteMutation.isPending || testMutation.isPending}
            createWebhookAction={async (payload) => {
              await createMutation.mutateAsync(payload);
            }}
            deleteWebhookAction={async (id) => {
              await deleteMutation.mutateAsync(id);
            }}
            testWebhookAction={async (id) => {
              await testMutation.mutateAsync(id);
            }}
          />
        ) : null}
      </PageContainer>
    </AppShell>
  );
}
