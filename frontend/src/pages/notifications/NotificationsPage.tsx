import NotificationCenter from "../../components/notifications/NotificationCenter";
import NotificationPreferencesPanel from "../../components/notifications/NotificationPreferencesPanel";
import AppShell from "../../components/layout/AppShell";
import PageContainer from "../../components/layout/PageContainer";

export default function NotificationsPage() {
  return (
    <AppShell>
      <PageContainer
        title="Notification Center"
        description=""
      >
        <div className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
          <NotificationCenter />
          <NotificationPreferencesPanel />
        </div>
      </PageContainer>
    </AppShell>
  );
}
