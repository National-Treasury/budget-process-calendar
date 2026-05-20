import { useMemo, useState } from "react";
import type { WebhookSubscription } from "../../types";
import Badge from "../ui/Badge";
import Button from "../ui/Button";
import Input from "../ui/Input";
import PageCard from "../ui/PageCard";

const availableEventTypes = [
  "event.created",
  "event.updated",
  "event.deleted",
  "event.moved",
  "event.inline_updated",
  "event.duplicated",
];

export default function WebhookManager({
  webhooks,
  isLoading,
  createWebhookAction,
  deleteWebhookAction,
  testWebhookAction,
}: {
  webhooks: WebhookSubscription[];
  isLoading?: boolean;
  createWebhookAction: (payload: { name: string; target_url: string; secret?: string; event_types: string[] }) => Promise<void>;
  deleteWebhookAction: (id: number) => Promise<void>;
  testWebhookAction: (id: number) => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [targetUrl, setTargetUrl] = useState("");
  const [secret, setSecret] = useState("");
  const [selectedEventTypes, setSelectedEventTypes] = useState<string[]>(["event.created"]);

  const hasFormData = useMemo(() => name.trim() && targetUrl.trim() && selectedEventTypes.length > 0, [name, selectedEventTypes, targetUrl]);

  return (
    <div className="grid gap-6">
      <PageCard className="grid gap-4">
        <p className="text-xs uppercase tracking-[0.24em] text-treasury-700">Create webhook</p>
        <div className="grid gap-4 md:grid-cols-2">
          <Input label="Name" placeholder="Operations Feed" value={name} onChange={(event) => setName(event.target.value)} />
          <Input
            label="Target URL"
            placeholder="https://example.com/webhooks/budget"
            value={targetUrl}
            onChange={(event) => setTargetUrl(event.target.value)}
          />
          <Input
            label="Secret (optional)"
            placeholder="shared-signing-secret"
            value={secret}
            onChange={(event) => setSecret(event.target.value)}
          />
          <div>
            <p className="mb-2 text-sm font-medium text-slate-700">Event types</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {availableEventTypes.map((eventType) => (
                <label key={eventType} className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={selectedEventTypes.includes(eventType)}
                    onChange={(event) => {
                      if (event.target.checked) {
                        setSelectedEventTypes((current) => [...current, eventType]);
                      } else {
                        setSelectedEventTypes((current) => current.filter((item) => item !== eventType));
                      }
                    }}
                  />
                  {eventType}
                </label>
              ))}
            </div>
          </div>
        </div>
        <div className="flex justify-end">
          <Button
            disabled={!hasFormData}
            onClick={async () => {
              await createWebhookAction({
                name: name.trim(),
                target_url: targetUrl.trim(),
                secret: secret.trim() || undefined,
                event_types: selectedEventTypes,
              });
              setName("");
              setTargetUrl("");
              setSecret("");
              setSelectedEventTypes(["event.created"]);
            }}
          >
            Save webhook
          </Button>
        </div>
      </PageCard>

      <PageCard className="grid gap-4">
        <p className="text-xs uppercase tracking-[0.24em] text-treasury-700">Registered webhooks</p>
        {isLoading ? <p className="text-sm text-slate-500">Loading webhooks...</p> : null}
        {!isLoading && !webhooks.length ? <p className="text-sm text-slate-500">No webhooks registered yet.</p> : null}
        {!isLoading
          ? webhooks.map((webhook) => (
              <div key={webhook.id} className="rounded-2xl border border-slate-200 bg-slate-50/70 px-4 py-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-slate-900">{webhook.name}</p>
                    <p className="mt-1 text-xs text-slate-600">{webhook.target_url}</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {webhook.event_types.map((eventType) => (
                        <Badge key={eventType} tone="neutral">
                          {eventType}
                        </Badge>
                      ))}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="ghost" onClick={() => testWebhookAction(webhook.id)}>
                      Test
                    </Button>
                    <Button variant="danger" onClick={() => deleteWebhookAction(webhook.id)}>
                      Delete
                    </Button>
                  </div>
                </div>
                <div className="mt-3 text-xs text-slate-500">
                  Last delivery: {webhook.last_delivery_at ?? "Not delivered yet"} | Last status: {webhook.last_status_code ?? "-"}
                </div>
                {webhook.last_error ? <p className="mt-2 text-xs text-rose-600">{webhook.last_error}</p> : null}
              </div>
            ))
          : null}
      </PageCard>
    </div>
  );
}
