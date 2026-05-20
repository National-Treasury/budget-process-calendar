import AppShell from "../../components/layout/AppShell";
import PageContainer from "../../components/layout/PageContainer";
import IntegrationSettings from "../../components/integrations/IntegrationSettings";
import Button from "../../components/ui/Button";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import PageCard from "../../components/ui/PageCard";
import { useIntegrationSettings } from "../../features/integrations/hooks";
import { getStoredUser } from "../../lib/auth";
import { getErrorMessage } from "../../lib/utils";

export default function IntegrationsPage() {
  const user = getStoredUser();
  const isAnonymous = !user;
  const settingsQuery = useIntegrationSettings(!isAnonymous);
  const publicIcsUrl = `${import.meta.env.VITE_API_BASE_URL ?? window.location.origin}/api/v1/integrations/ics/public`;

  const copyPublicIcsUrl = async () => {
    try {
      await navigator.clipboard.writeText(publicIcsUrl);
    } catch {
      // Ignore clipboard failures in restricted browser contexts.
    }
  };

  return (
    <AppShell>
      <PageContainer
        title="Integrations"
        description="Connect Outlook, manage ICS subscriptions, and enable Teams notifications for external collaboration."
      >
        {isAnonymous ? (
          <>
            <PageCard className="border-dashed border-slate-300 bg-slate-50/90 text-sm text-slate-700">
              Anonymous access supports Outlook integration through a public ICS subscription feed.
            </PageCard>
            <PageCard className="space-y-4">
              <h3 className="text-lg font-semibold text-slate-900">Subscribe In Outlook</h3>
              <ol className="list-decimal space-y-2 pl-6 text-sm text-slate-600">
                <li>Open Outlook Calendar and choose Add calendar, then select Subscribe from web.</li>
                <li>Paste this ICS URL and save.</li>
              </ol>
              <div className="rounded-2xl border border-slate-300 bg-white p-3">
                <p className="break-all text-sm text-slate-700">{publicIcsUrl}</p>
              </div>
              <Button variant="ghost" onClick={copyPublicIcsUrl}>
                Copy ICS URL
              </Button>
            </PageCard>
          </>
        ) : null}

        {!isAnonymous && settingsQuery.isLoading ? <LoadingState message="Loading integration settings..." /> : null}
        {!isAnonymous && settingsQuery.isError ? (
          <ErrorState
            message={getErrorMessage(settingsQuery.error, "Integrations could not be loaded.")}
            onRetry={() => settingsQuery.refetch()}
          />
        ) : null}

        {!isAnonymous && !settingsQuery.isLoading && !settingsQuery.isError && settingsQuery.data ? (
          <>
            {/* <PageCard className="border-dashed border-slate-300 bg-slate-50/90 text-sm text-slate-600">
              Sprint 9 integration controls are scoped to your account so each planner can manage their own external
              calendar and Teams delivery preferences safely.
            </PageCard> */}
            <IntegrationSettings settings={settingsQuery.data} />
          </>
        ) : null}
      </PageContainer>
    </AppShell>
  );
}
