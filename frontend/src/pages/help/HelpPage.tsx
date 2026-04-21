import AppShell from "../../components/layout/AppShell";
import PageContainer from "../../components/layout/PageContainer";
import PageCard from "../../components/ui/PageCard";

type HelpSection = {
  id: string;
  title: string;
  path: string;
  screenshot: string;
  purpose: string;
  steps: string[];
};

const sections: HelpSection[] = [
  {
    id: "login",
    title: "Sign In",
    path: "/login",
    screenshot: "login.png",
    purpose: "Access the workspace using your platform credentials or Windows sign-in where enabled.",
    steps: [
      "Enter your email and password, then click Continue to workspace.",
      "If you received a Windows mode invite, use the Continue with Windows button.",
      "After successful authentication, you are redirected to the dashboard.",
    ],
  },
  {
    id: "dashboard",
    title: "Dashboard",
    path: "/",
    screenshot: "dashboard.png",
    purpose: "Monitor high-level calendar status, trends, and progress signals for budget operations.",
    steps: [
      "Use summary widgets to review event counts and current workload posture.",
      "Watch recent activity patterns to identify risks early.",
      "Navigate directly to operational pages from the sidebar for action.",
    ],
  },
  {
    id: "financial-years",
    title: "Financial Years",
    path: "/financial-years",
    screenshot: "financial-years.png",
    purpose: "Create and maintain the financial year windows used by all events, holidays, and planning flows.",
    steps: [
      "Add a financial year with a valid start and end date.",
      "Use lock/archive actions to control editability of events in that year.",
      "Edit or delete financial years as needed (role-permitted).",
    ],
  },
  {
    id: "year-duplication",
    title: "Year Duplication",
    path: "/financial-years/duplicate",
    screenshot: "year-duplication.png",
    purpose: "Preview and execute rollover of events from one financial year to another.",
    steps: [
      "Select source and target financial years.",
      "Run preview to inspect mapped dates and conflicts before execution.",
      "Execute duplication to create draft events in the target year.",
    ],
  },
  {
    id: "process-types",
    title: "Process Types",
    path: "/process-types",
    screenshot: "process-types.png",
    purpose: "Maintain process categories used to classify events.",
    steps: [
      "Create process types for each budget activity stream.",
      "Edit names/descriptions to keep taxonomy clear and current.",
      "Deactivate unused types instead of deleting historical context.",
    ],
  },
  {
    id: "process-owners",
    title: "Process Owners",
    path: "/process-owners",
    screenshot: "process-owners.png",
    purpose: "Manage responsible offices/teams and assign accountable users.",
    steps: [
      "Create owners with contact details and descriptions.",
      "Assign one or more responsible users per owner.",
      "Use this ownership model when creating and reporting on events.",
    ],
  },
  {
    id: "holidays",
    title: "Holidays",
    path: "/holidays",
    screenshot: "holidays.png",
    purpose: "Capture holiday calendars so planning can remain holiday-aware.",
    steps: [
      "Add holidays with date and observed-date details.",
      "Link holidays to the relevant financial year.",
      "Use calendar views to avoid scheduling critical milestones on restricted days.",
    ],
  },
  {
    id: "events",
    title: "Events",
    path: "/events",
    screenshot: "events.png",
    purpose: "Manage scheduled milestones, lifecycle status, recurrence, and bulk operations.",
    steps: [
      "Create or edit events with dates, owner, type, reminder days, and status.",
      "Use filters/saved views to focus on specific operational slices.",
      "Use bulk actions for coordinated updates across many events.",
    ],
  },
  {
    id: "unallocated-events",
    title: "Unallocated Events",
    path: "/events/unallocated",
    screenshot: "unallocated-events.png",
    purpose: "Capture milestones before dates are known and schedule them later.",
    steps: [
      "Create unallocated events without start/end dates.",
      "Track backlog items waiting for confirmed scheduling windows.",
      "Open an item and schedule it once dates are approved.",
    ],
  },
  {
    id: "users",
    title: "Users",
    path: "/users",
    screenshot: "users.png",
    purpose: "Administer platform users, roles, invite flow, and account discoverability.",
    steps: [
      "Create users and assign role access levels.",
      "Use search, sorting, and pagination to manage larger user lists.",
      "Support onboarding through invitation links and network authentication patterns.",
    ],
  },
  {
    id: "notifications",
    title: "Notification Center",
    path: "/notifications",
    screenshot: "notifications.png",
    purpose: "Review in-app notifications and important operational updates.",
    steps: [
      "Track unread items and event-related system messages.",
      "Mark notifications as read to keep your queue clean.",
      "Use this feed as your quick operational inbox.",
    ],
  },
  {
    id: "calendar",
    title: "Calendar Views",
    path: "/calendar",
    screenshot: "calendar.png",
    purpose: "Visualize milestones across monthly and annual calendar perspectives.",
    steps: [
      "Switch between monthly and annual context based on planning horizon.",
      "Use filters to focus by year, process type, process owner, or status.",
      "Open event detail context from calendar cells for quick inspection/editing.",
    ],
  },
  {
    id: "settings-notifications",
    title: "Notification Settings",
    path: "/settings/notifications",
    screenshot: "settings-notifications.png",
    purpose: "Control reminder behavior, digest style, and email/in-app preferences.",
    steps: [
      "Enable or disable preferred channels.",
      "Set reminder defaults and digest cadence.",
      "Adjust quiet-hour windows to reduce alert fatigue.",
    ],
  },
  {
    id: "settings-webhooks",
    title: "Webhooks",
    path: "/settings/webhooks",
    screenshot: "settings-webhooks.png",
    purpose: "Send event/activity payloads to external systems for integration automation.",
    steps: [
      "Create webhook endpoints with event subscriptions.",
      "Use test delivery tools to validate endpoint readiness.",
      "Review delivery status and errors for troubleshooting.",
    ],
  },
  {
    id: "settings-integrations",
    title: "Integrations",
    path: "/settings/integrations",
    screenshot: "settings-integrations.png",
    purpose: "Configure external connections like Outlook/ICS and collaboration notifications.",
    steps: [
      "Connect/disconnect Microsoft and calendar sync channels.",
      "Copy and share ICS subscription links where required.",
      "Configure Teams/webhook-style delivery options for broader communication.",
    ],
  },
];

export default function HelpPage() {
  return (
    <AppShell>
      <PageContainer
        title="Help & User Manual"
        description="Step-by-step guidance with screenshots for each major area of the Budget Process Calendar."
      >
        <PageCard>
          <h2 className="text-xl font-semibold text-slate-950">How To Use This Manual</h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            Follow the sections in sequence if you are onboarding, or jump directly to the module you need using the quick links.
            Features displayed depend on your role permissions.
          </p>
          <div className="mt-4 grid gap-2 md:grid-cols-3">
            {sections.map((section) => (
              <a
                key={section.id}
                href={`#${section.id}`}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 transition hover:border-orange-300 hover:text-slate-900"
              >
                {section.title}
              </a>
            ))}
          </div>
        </PageCard>

        <div className="space-y-6">
          {sections.map((section) => (
            <PageCard key={section.id}>
              <div id={section.id} className="scroll-mt-24" />
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div className="max-w-2xl">
                  <p className="text-xs uppercase tracking-[0.2em] text-orange-700">Path: {section.path}</p>
                  <h2 className="mt-2 text-2xl font-semibold text-slate-950">{section.title}</h2>
                  <p className="mt-2 text-sm leading-6 text-slate-600">{section.purpose}</p>
                  <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm leading-6 text-slate-700">
                    {section.steps.map((step) => (
                      <li key={step}>{step}</li>
                    ))}
                  </ol>
                </div>
                <img
                  src={`/help/${section.screenshot}`}
                  alt={`${section.title} screen`}
                  loading="lazy"
                  className="w-full max-w-3xl rounded-2xl border border-slate-200 bg-white object-cover shadow-sm"
                />
              </div>
            </PageCard>
          ))}
        </div>
      </PageContainer>
    </AppShell>
  );
}
