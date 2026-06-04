import { useState } from "react";
import AppShell from "../../components/layout/AppShell";
import PageContainer from "../../components/layout/PageContainer";
import IntegrationSettings from "../../components/integrations/IntegrationSettings";
import Button from "../../components/ui/Button";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import Modal from "../../components/ui/Modal";
import PageCard from "../../components/ui/PageCard";
import { useIntegrationSettings } from "../../features/integrations/hooks";
import { getStoredUser } from "../../lib/auth";
import { getErrorMessage } from "../../lib/utils";

export default function IntegrationsPage() {
  const user = getStoredUser();
  const isAnonymous = !user;
  const settingsQuery = useIntegrationSettings(!isAnonymous);
  const publicIcsUrl = `${import.meta.env.VITE_API_BASE_URL ?? window.location.origin}/api/v1/integrations/ics/public`;
  const [isHelpOpen, setIsHelpOpen] = useState(false);

  const effectiveIcsUrl = settingsQuery.data?.ics_url ?? publicIcsUrl;
  const copyIcsUrl = async () => {
    try {
      await navigator.clipboard.writeText(effectiveIcsUrl);
    } catch {
      // Ignore clipboard failures in restricted browser contexts.
    }
  };

  return (
    <AppShell>
      <PageContainer
        title="Integrations"
        description="Manage ICS subscriptions for external calendar access."
      >
        <div className="mb-4 flex justify-end">
          <Button variant="secondary" onClick={() => setIsHelpOpen(true)}>
            How to import .ics into Outlook
          </Button>
        </div>
        {isAnonymous ? (
          <>
            <PageCard className="border-dashed border-slate-300 bg-slate-50/90 text-sm text-slate-700">
              Anonymous access supports a public ICS subscription feed.
            </PageCard>
            <PageCard className="space-y-4">
              <h3 className="text-lg font-semibold text-slate-900">Subscribe Using ICS</h3>
              <ol className="list-decimal space-y-2 pl-6 text-sm text-slate-600">
                <li>Open your calendar client and choose the option to subscribe from the web.</li>
                <li>Paste this ICS URL and save.</li>
              </ol>
              <div className="rounded-2xl border border-slate-300 bg-white p-3">
                <p className="break-all text-sm text-slate-700">{publicIcsUrl}</p>
              </div>
              <Button variant="ghost" onClick={copyIcsUrl}>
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

      <Modal
        open={isHelpOpen}
        title="How users can import .ics into Outlook"
        description="Follow these Outlook import steps to add calendar events from a .ics file."
        onClose={() => setIsHelpOpen(false)}
      >
        <div className="space-y-4 text-sm text-slate-700">
          <p>
            Use the ICS URL below to download the calendar export and import it into Outlook desktop or Outlook on the web.
          </p>
          <div className="rounded-2xl border border-slate-300 bg-slate-50 p-4">
            <p className="break-all text-sm font-medium text-slate-900">{effectiveIcsUrl}</p>
          </div>
          <ol className="list-decimal space-y-2 pl-6">
            <li>Download the <code>.ics</code> file. Save the calendar export file to a known location on your computer.</li>
            <li>Open Outlook. For Outlook desktop: launch Outlook.</li>
            <li>For Outlook on the web: go to Outlook online and sign in.</li>
            <li>Import into Outlook desktop: Go to <code>File</code> &gt; <code>Open &amp; Export</code> &gt; <code>Import/Export</code>.</li>
            <li>Choose <code>Import an iCalendar (.ics) or vCalendar file (.vcs)</code>.</li>
            <li>Click <strong>Next</strong>, then browse to the saved <code>.ics</code> file.</li>
            <li>Select <strong>Open</strong>.</li>
            <li>Choose whether to import into your existing calendar or open as a new calendar.</li>
            <li>Finish the import.</li>
            <li>Import into Outlook on the web: Click the calendar icon.</li>
            <li>In the left pane, choose <strong>Add calendar</strong>.</li>
            <li>Select <strong>Upload from file</strong>.</li>
            <li>Browse to the <code>.ics</code> file and select it.</li>
            <li>Choose the calendar to import into (or create a new one).</li>
            <li>Click <strong>Import</strong>.</li>
            <li>Confirm the events. After import, verify that the events appear on the expected dates and times.</li>
            <li>Check the calendar view and event details to ensure the import succeeded.</li>
          </ol>
          <p className="text-slate-500">
            Notes: <code>.ics</code> imports generally add events to the selected calendar immediately. If you want a separate calendar, create a new calendar first and import into it. Some Outlook versions may label the file import step differently, but the <code>.ics</code> import option is usually under calendar actions or <code>Open &amp; Export</code>.
          </p>
        </div>
      </Modal>
    </AppShell>
  );
}
