import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import AppShell from "../../components/layout/AppShell";
import PageContainer from "../../components/layout/PageContainer";
import NotificationSettings from "../../components/settings/NotificationSettings";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import PageCard from "../../components/ui/PageCard";
import { getNotificationPreferences, updateNotificationPreferences } from "../../features/notification-preferences/api";
import { getErrorMessage } from "../../lib/utils";

export default function NotificationPreferencesPage() {
  const queryClient = useQueryClient();
  const preferencesQuery = useQuery({
    queryKey: ["notification-preferences"],
    queryFn: getNotificationPreferences,
  });
  const mutation = useMutation({
    mutationFn: updateNotificationPreferences,
    meta: {
      successMessage: "Notification preferences saved successfully.",
      errorMessage: "Unable to save your preferences.",
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["notification-preferences"] });
    },
  });

  return (
    <AppShell>
      <PageContainer
        title="Notification Preferences"
        description="Control the reminder defaults and delivery channels each signed-in user experiences inside the planning workspace."
      >
        {preferencesQuery.isLoading ? <LoadingState message="Loading notification preferences..." /> : null}
        {preferencesQuery.isError ? <ErrorState message="Notification preferences could not be loaded." /> : null}

        {!preferencesQuery.isLoading && !preferencesQuery.isError ? (
          <div className="grid gap-6 xl:grid-cols-[0.95fr_1.05fr]">
            <PageCard className="p-6">
              <p className="text-xs uppercase tracking-[0.24em] text-orange-600">Settings</p>
              <h2 className="mt-2 text-3xl font-semibold text-slate-950">Personalized reminders for each planner</h2>
              <p className="mt-4 text-sm leading-7 text-slate-600">
                These defaults shape how reminder digests, quiet-hour suppression, and status-driven notifications
                behave for your account, without changing the shared event calendar for everyone else.
              </p>
              <div className="mt-6 space-y-3">
                {[
                  "Enable or suppress email and in-app delivery channels.",
                  "Choose realtime, daily, or weekly digest cadence.",
                  "Define quiet hours so non-urgent reminders are suppressed overnight.",
                  "Control due-soon, overdue, and status-change notification triggers.",
                ].map((item) => (
                  <div key={item} className="rounded-2xl bg-orange-50/70 px-4 py-4 text-sm text-slate-700">
                    {item}
                  </div>
                ))}
              </div>
            </PageCard>

            <PageCard className="p-6">
              <NotificationSettings
                initialValues={preferencesQuery.data}
                isSubmitting={mutation.isPending}
                submitError={mutation.isError ? getErrorMessage(mutation.error, "Unable to save your preferences.") : undefined}
                onSubmit={async (values) => {
                  await mutation.mutateAsync(values);
                }}
              />
            </PageCard>
          </div>
        ) : null}
      </PageContainer>
    </AppShell>
  );
}
