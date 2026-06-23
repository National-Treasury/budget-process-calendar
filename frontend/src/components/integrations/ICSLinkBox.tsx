import { useState } from "react";
import type { IntegrationSettings } from "../../features/integrations/types";
import Button from "../ui/Button";

interface ICSLinkBoxProps {
  settings: IntegrationSettings;
}

export default function ICSLinkBox({ settings }: ICSLinkBoxProps) {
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

      <div className="mt-4">
        <p className="mb-2 text-sm font-medium text-slate-700">ICS URL</p>
        <div className="rounded-2xl border border-slate-300 bg-white p-3">
          <p className="break-all text-sm text-slate-700">{settings.ics_url}</p>
        </div>
      </div>

      {copyFeedback ? <p className="mt-2 text-sm text-slate-600">{copyFeedback}</p> : null}

      <div className="mt-4 flex flex-wrap gap-2">
        <Button variant="secondary" onClick={() => void handleCopy()}>
          Copy ICS URL
        </Button>
      </div>
    </div>
  );
}
