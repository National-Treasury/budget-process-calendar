import { useState } from "react";
import { useMarkAllNotificationsRead, useMarkNotificationRead, useNotifications } from "../../features/notifications/hooks";
import { getErrorMessage } from "../../lib/utils";
import ErrorState from "../ui/ErrorState";
import LoadingState from "../ui/LoadingState";
import Pagination from "../ui/Pagination";
import NotificationPanel from "./NotificationPanel";

export default function NotificationCenter() {
  const [page, setPage] = useState(1);
  const notificationsQuery = useNotifications({ page, page_size: 10 });
  const markReadMutation = useMarkNotificationRead();
  const markAllMutation = useMarkAllNotificationsRead();

  if (notificationsQuery.isLoading) {
    return <LoadingState message="Loading notifications..." />;
  }

  if (notificationsQuery.isError) {
    return (
      <ErrorState
        message={getErrorMessage(notificationsQuery.error, "Notifications could not be loaded.")}
        onRetry={() => notificationsQuery.refetch()}
      />
    );
  }

  const data = notificationsQuery.data;
  if (!data) {
    return null;
  }

  return (
    <div className="space-y-4">
      <NotificationPanel
        items={data.items}
        isMarkingRead={markReadMutation.isPending}
        isMarkingAll={markAllMutation.isPending}
        onMarkRead={async (id) => {
          await markReadMutation.mutateAsync(id);
        }}
        onMarkAll={async () => {
          await markAllMutation.mutateAsync();
        }}
      />

      <Pagination
        currentPage={data.page}
        totalCount={data.total}
        pageSize={data.page_size}
        onPageChange={setPage}
      />
    </div>
  );
}

