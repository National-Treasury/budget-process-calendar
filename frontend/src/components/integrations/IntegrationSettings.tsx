import type { IntegrationSettings as IntegrationSettingsType } from "../../features/integrations/types";
import ICSLinkBox from "./ICSLinkBox";
import OutlookConnectButton from "./OutlookConnectButton";

interface IntegrationSettingsProps {
  settings: IntegrationSettingsType;
}

export default function IntegrationSettings({ settings }: IntegrationSettingsProps) {
  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_1fr]">
      <ICSLinkBox settings={settings} />
      <OutlookConnectButton settings={settings} />
    </div>
  );
}
