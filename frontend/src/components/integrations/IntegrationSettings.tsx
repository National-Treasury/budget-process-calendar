import type { IntegrationSettings as IntegrationSettingsType } from "../../features/integrations/types";
import ICSLinkBox from "./ICSLinkBox";
// import OutlookConnectButton from "./OutlookConnectButton";

interface IntegrationSettingsProps {
  settings: IntegrationSettingsType;
}

export default function IntegrationSettings({ settings }: IntegrationSettingsProps) {
  return (
    <div className="grid gap-6">
      <ICSLinkBox settings={settings} />
      {/* Microsoft / Outlook sync is temporarily disabled until the feature is implemented fully. */}
      {/* <OutlookConnectButton settings={settings} /> */}
    </div>
  );
}
