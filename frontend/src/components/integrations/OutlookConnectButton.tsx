import { useState } from "react";
import { useConnectMicrosoft, useDisconnectMicrosoft, useSyncMicrosoft } from "../../features/integrations/hooks";
import type { IntegrationSettings } from "../../features/integrations/types";
import { formatDate, getErrorMessage } from "../../lib/utils";
import Badge from "../ui/Badge";
import Button from "../ui/Button";
import Input from "../ui/Input";

interface OutlookConnectButtonProps {
  settings: IntegrationSettings;
}

export default function OutlookConnectButton({ settings }: OutlookConnectButtonProps) {
  const connectMutation = useConnectMicrosoft();
  const disconnectMutation = useDisconnectMicrosoft();
  const syncMutation = useSyncMicrosoft();
  const [authorizationCode, setAuthorizationCode] = useState("");

  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.22em] text-treasury-700">Outlook sync</p>
          <h3 className="mt-2 text-xl font-semibold text-slate-950">Microsoft integration</h3>
        </div>
        <Badge tone={settings.microsoft_connected ? "success" : "neutral"}>
          {settings.microsoft_connected ? "Connected" : "Disconnected"}
        </Badge>
      </div>

      <p className="mt-3 text-sm text-slate-600">
        {settings.microsoft_connected
          ? `Connected account: ${settings.microsoft_account_email || "Linked account"}`
          : "Connect your Microsoft account to sync scheduled processes for your assigned process types with Outlook."}
      </p>
      {settings.microsoft_connected && settings.microsoft_token_expires_at ? (
        <p className="mt-1 text-xs text-slate-500">
          Access token refresh check: {formatDate(settings.microsoft_token_expires_at)}
        </p>
      ) : null}

      {!settings.microsoft_connected ? (
        <Input
          className="mt-4"
          label="Authorization code (optional)"
          placeholder="Paste Microsoft auth code or leave empty for local mock connect"
          value={authorizationCode}
          onChange={(event) => setAuthorizationCode(event.target.value)}
        />
      ) : null}

      {connectMutation.isError || disconnectMutation.isError || syncMutation.isError ? (
        <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {getErrorMessage(connectMutation.error ?? disconnectMutation.error ?? syncMutation.error, "Microsoft integration request failed.")}
        </div>
      ) : null}

      <div className="mt-4 flex flex-wrap gap-2">
        {settings.microsoft_connected ? (
          <>
            <Button
              variant="secondary"
              onClick={() => void syncMutation.mutateAsync()}
              disabled={syncMutation.isPending}
            >
              {syncMutation.isPending ? "Syncing..." : "Sync Outlook now"}
            </Button>
            <Button
              variant="danger"
              onClick={() => void disconnectMutation.mutateAsync()}
              disabled={disconnectMutation.isPending}
            >
              {disconnectMutation.isPending ? "Disconnecting..." : "Disconnect Outlook"}
            </Button>
          </>
        ) : (
          <Button
            onClick={() =>
              void connectMutation.mutateAsync({
                authorization_code: authorizationCode || undefined,
              })
            }
            disabled={connectMutation.isPending}
          >
            {connectMutation.isPending ? "Connecting..." : "Connect Outlook"}
          </Button>
        )}
      </div>
    </div>
  );
}
