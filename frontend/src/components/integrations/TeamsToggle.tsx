import { useEffect, useState } from "react";
import { useUpdateIntegrationSettings } from "../../features/integrations/hooks";
import type { IntegrationSettings } from "../../features/integrations/types";
import { getErrorMessage } from "../../lib/utils";
import Button from "../ui/Button";
import Checkbox from "../ui/Checkbox";
import Input from "../ui/Input";

interface TeamsToggleProps {
  settings: IntegrationSettings;
}

export default function TeamsToggle({ settings }: TeamsToggleProps) {
  const updateSettingsMutation = useUpdateIntegrationSettings();
  const [enabled, setEnabled] = useState(settings.teams_notifications_enabled);
  const [webhookUrl, setWebhookUrl] = useState(settings.teams_webhook_url);

  useEffect(() => {
    setEnabled(settings.teams_notifications_enabled);
    setWebhookUrl(settings.teams_webhook_url);
  }, [settings.teams_notifications_enabled, settings.teams_webhook_url]);

  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
      <p className="text-xs uppercase tracking-[0.22em] text-treasury-700">Teams notifications</p>
      <h3 className="mt-2 text-xl font-semibold text-slate-950">Webhook delivery controls</h3>
      <p className="mt-3 text-sm text-slate-600">
        Enable delivery for event-created notices, overdue reminders, and approval status updates.
      </p>

      <div className="mt-4">
        <Checkbox
          label="Enable Teams notifications"
          checked={enabled}
          onChange={(event) => setEnabled(event.target.checked)}
        />
      </div>

      <Input
        className="mt-4"
        label="Teams webhook URL"
        placeholder="https://outlook.office.com/webhook/..."
        value={webhookUrl}
        onChange={(event) => setWebhookUrl(event.target.value)}
      />

      {updateSettingsMutation.isError ? (
        <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {getErrorMessage(updateSettingsMutation.error, "Teams settings update failed.")}
        </div>
      ) : null}

      <div className="mt-4">
        <Button
          onClick={() =>
            void updateSettingsMutation.mutateAsync({
              teams_notifications_enabled: enabled,
              teams_webhook_url: webhookUrl,
            })
          }
          disabled={updateSettingsMutation.isPending}
        >
          {updateSettingsMutation.isPending ? "Saving..." : "Save Teams settings"}
        </Button>
      </div>
    </div>
  );
}
