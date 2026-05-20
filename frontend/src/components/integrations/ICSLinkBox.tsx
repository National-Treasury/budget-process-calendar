import { useState } from "react";
import { useUpdateIntegrationSettings } from "../../features/integrations/hooks";
import type { IntegrationSettings } from "../../features/integrations/types";
import { getErrorMessage } from "../../lib/utils";
import Button from "../ui/Button";
import Input from "../ui/Input";

interface ICSLinkBoxProps {
  settings: IntegrationSettings;
}

export default function ICSLinkBox({ settings }: ICSLinkBoxProps) {
  const updateSettingsMutation = useUpdateIntegrationSettings();
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(settings.ics_url);
      setCopyFeedback("ICS link copied.");
    } catch {
      setCopyFeedback("Unable to copy. Please copy the URL manually.");
    }
  }

  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
      <p className="text-xs uppercase tracking-[0.22em] text-treasury-700">ICS feed</p>
      <h3 className="mt-2 text-xl font-semibold text-slate-950">Read-only calendar subscription</h3>
      <p className="mt-3 text-sm text-slate-600">
        Subscribe in Outlook or any calendar client. This feed shows scheduled processes for your assigned process types.
        Super administrators and calendar administrators receive the full scheduled calendar.
      </p>

      <Input className="mt-4" label="ICS URL" value={settings.ics_url} readOnly />

      {copyFeedback ? <p className="mt-2 text-sm text-slate-600">{copyFeedback}</p> : null}
      {updateSettingsMutation.isError ? (
        <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {getErrorMessage(updateSettingsMutation.error, "ICS token update failed.")}
        </div>
      ) : null}

      <div className="mt-4 flex flex-wrap gap-2">
        <Button variant="secondary" onClick={() => void handleCopy()}>
          Copy ICS URL
        </Button>
        <Button
          variant="ghost"
          onClick={() => void updateSettingsMutation.mutateAsync({ regenerate_ics_token: true })}
          disabled={updateSettingsMutation.isPending}
        >
          {updateSettingsMutation.isPending ? "Regenerating..." : "Regenerate token"}
        </Button>
      </div>
    </div>
  );
}
