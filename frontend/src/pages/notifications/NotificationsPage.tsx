import NotificationCenter from "../../components/notifications/NotificationCenter";
import AppShell from "../../components/layout/AppShell";
import PageContainer from "../../components/layout/PageContainer";

export default function NotificationsPage() {
  return (
    <AppShell>
      <PageContainer
        title="Notification Center"
        description=""
      >
        <NotificationCenter />
      </PageContainer>
    </AppShell>
  );
}

