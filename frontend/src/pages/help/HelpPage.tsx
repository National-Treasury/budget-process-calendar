import AppShell from "../../components/layout/AppShell";
import PageContainer from "../../components/layout/PageContainer";
import PageCard from "../../components/ui/PageCard";

type HelpSection = {
  id: string;
  title: string;
  path: string;
  audience: string;
  purpose: string;
  steps: string[];
  notes?: string[];
};

const sections: HelpSection[] = [
  {
    id: "calendar",
    title: "Calendar",
    path: "/calendar",
    audience: "Public visitors and signed-in users",
    purpose: "View the budget process calendar by month, year, or list. Public visitors see external processes only.",
    steps: [
      "Open Calendar from the sidebar.",
      "Use the view controls to switch between monthly, annual, and list views.",
      "Use the financial year filter to move to the correct budget cycle.",
      "Select a process to view its details.",
      "Signed-in users can see more operational detail than public visitors.",
    ],
    notes: [
      "Public visitors do not see internal processes, process owner filters, reminders, or contact details.",
      "The financial year follows the visible month, so January to March falls in the closing financial year.",
    ],
  },
  {
    id: "integrations",
    title: "Integrations",
    path: "/settings/integrations",
    audience: "Public visitors and signed-in users",
    purpose: "Connect or use external calendar options where enabled.",
    steps: [
      "Open Integrations from the sidebar.",
      "Review available calendar connection options.",
      "Signed-in users can use their assigned integration options where enabled.",
      "Refresh connected tools if dates do not appear immediately.",
    ],
  },
  {
    id: "processes",
    title: "Processes",
    path: "/events",
    audience: "Signed-in users with process access",
    purpose: "Create, review, edit, duplicate, delete, and export scheduled budget processes.",
    steps: [
      "Open Processes from the sidebar.",
      "Use search, filters, and sortable column headings to find records.",
      "Use Add Process to create a scheduled process.",
      "Use the action icons to edit, duplicate, view history, or delete a process.",
      "Use Export to download CSV, Excel, or a report-style PDF.",
      "Use bulk actions only after selecting the correct processes.",
    ],
    notes: [
      "Super administrators can update past processes.",
      "Locked or archived financial years restrict operational changes.",
    ],
  },
  {
    id: "unknown-dates",
    title: "Unknown Dates Processes",
    path: "/events/unallocated",
    audience: "Signed-in users with process access",
    purpose: "Capture known processes before dates are confirmed.",
    steps: [
      "Open Unknown dates processes from the sidebar.",
      "Create a process with the known details and expected timing window.",
      "Use the schedule icon when dates are confirmed.",
      "Use the delete icon to remove records that should not continue.",
    ],
  },
  {
    id: "bulk-upload",
    title: "Bulk Upload",
    path: "/events/bulk-upload",
    audience: "Super administrators and calendar administrators",
    purpose: "Import process records in bulk from an approved workbook.",
    steps: [
      "Open Bulk Upload from the sidebar.",
      "Choose the workbook and required financial year options.",
      "Upload the file and review the import result.",
      "Correct any rejected rows in the workbook and upload again if needed.",
    ],
  },
  {
    id: "financial-years",
    title: "Financial Years",
    path: "/financial-years",
    audience: "Super administrators",
    purpose: "Maintain the annual budget cycles used by processes and public holidays.",
    steps: [
      "Open Financial Years from the sidebar.",
      "Use Add financial year to create a new budget cycle.",
      "Use the row action icons to edit, delete, archive, or lock a financial year.",
      "Use Rollover wizard to copy processes from one financial year to another.",
    ],
    notes: [
      "Financial year names such as 2030/31 automatically map to 01 Apr 2030 and 31 Mar 2031.",
      "The rollover wizard includes both scheduled and unknown-date processes in the preview.",
    ],
  },
  {
    id: "process-types",
    title: "Process Types",
    path: "/process-types",
    audience: "Super administrators",
    purpose: "Maintain the categories used for filtering, reporting, and calendar colours.",
    steps: [
      "Open Process Types from the sidebar.",
      "Use Add process type to create a category.",
      "Use sortable column headings to order the list.",
      "Use the row action icons to edit or delete where allowed.",
    ],
  },
  {
    id: "process-owners",
    title: "Process Owners",
    path: "/process-owners",
    audience: "Super administrators",
    purpose: "Maintain the offices, teams, or responsible groups linked to processes.",
    steps: [
      "Open Process Owners from the sidebar.",
      "Use Add process owner to create a responsible owner.",
      "Link owners to relevant process types.",
      "Use the row action icons to edit or delete where allowed.",
    ],
  },
  {
    id: "holidays",
    title: "Public Holidays",
    path: "/holidays",
    audience: "Super administrators",
    purpose: "Maintain public holidays so calendar planning reflects non-working days.",
    steps: [
      "Open Public Holidays from the sidebar.",
      "Use Add public holiday to create a holiday.",
      "Use Copy from year when preparing another financial year.",
      "Use the row action icons to edit or delete where allowed.",
    ],
  },
  {
    id: "notifications",
    title: "Notification Center",
    path: "/notifications",
    audience: "Super administrators",
    purpose: "Review system notifications and operational alerts.",
    steps: [
      "Open Notification Center from the sidebar.",
      "Review unread notifications.",
      "Use the check icons to mark notifications as read.",
      "Use the delete icon to remove notifications that no longer need attention.",
    ],
  },
  {
    id: "users",
    title: "Users",
    path: "/users",
    audience: "Super administrators",
    purpose: "Maintain user accounts, roles, and the contact users shown to signed-in users.",
    steps: [
      "Open Users from the sidebar.",
      "Use Add user to create an account.",
      "Capture name, surname, email, role, and process type assignments where needed.",
      "Use the row action icons to edit or delete users.",
      "Active Super Admin users appear as contact users for signed-in users.",
    ],
  },
];

const gettingStarted = [
  "Public users can open Calendar and Integrations without signing in.",
  "Signed-in users start on Calendar after login.",
  "Use the sidebar to move between the pages available to your role.",
  "Use sortable column headings on list pages to order records.",
  "Use icon buttons in action columns; hover over an icon to see the action name.",
];

const troubleshooting = [
  {
    problem: "I cannot see a menu item.",
    answer: "The sidebar only shows pages available to your role. Super administrators see the full administration menu.",
  },
  {
    problem: "The public calendar shows fewer items.",
    answer: "Public users see external processes only. Sign in to see internal operational processes.",
  },
  {
    problem: "The financial year changes when I navigate months.",
    answer: "The calendar aligns the financial year to the visible month. January to March belongs to the previous April-to-March financial year.",
  },
  {
    problem: "I cannot edit a process.",
    answer: "Check your role and whether the financial year is locked or archived.",
  },
  {
    problem: "PDF export looks different from CSV or Excel.",
    answer: "PDF is formatted as a readable report and only includes key fields. Use CSV or Excel when you need the full data extract.",
  },
];

function NumberedList({ items }: { items: string[] }) {
  return (
    <ol className="space-y-3">
      {items.map((item, index) => (
        <li key={item} className="flex gap-3 text-sm leading-6 text-slate-700">
          <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-treasury-100 text-xs font-semibold text-treasury-800">
            {index + 1}
          </span>
          <span>{item}</span>
        </li>
      ))}
    </ol>
  );
}

function SimpleList({ items }: { items: string[] }) {
  return (
    <ul className="space-y-2">
      {items.map((item) => (
        <li key={item} className="text-sm leading-6 text-slate-700">
          {item}
        </li>
      ))}
    </ul>
  );
}

export default function HelpPage() {
  return (
    <AppShell>
      <PageContainer
        title="Help & User Manual"
        description="Current guidance for the Budget Process Calendar. The actions you see depend on your role."
      >
        <PageCard>
          <div className="grid gap-6 lg:grid-cols-[1fr_0.8fr]">
            <div>
              <p className="text-sm font-semibold text-treasury-700">Start here</p>
              <h2 className="mt-2 text-2xl font-semibold text-slate-950">Getting Started</h2>
              <div className="mt-5">
                <NumberedList items={gettingStarted} />
              </div>
            </div>
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-4">
              <h3 className="text-base font-semibold text-slate-950">Before You Ask For Support</h3>
              <SimpleList
                items={[
                  "Confirm the page you are on.",
                  "Check whether filters are hiding records.",
                  "Check whether your role allows the action.",
                  "Capture any error message before contacting a Super Admin.",
                ]}
              />
            </div>
          </div>
        </PageCard>

        <PageCard>
          <h2 className="text-xl font-semibold text-slate-950">Quick Links</h2>
          <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {sections.map((section) => (
              <a
                key={section.id}
                href={`#${section.id}`}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:border-treasury-300 hover:text-slate-950"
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
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-treasury-100 px-3 py-1 text-xs font-semibold text-treasury-800">
                  {section.path}
                </span>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                  {section.audience}
                </span>
              </div>
              <h2 className="mt-3 text-2xl font-semibold text-slate-950">{section.title}</h2>
              <p className="mt-2 text-sm leading-6 text-slate-600">{section.purpose}</p>
              <section className="mt-5">
                <h3 className="text-base font-semibold text-slate-950">How To Use It</h3>
                <div className="mt-3">
                  <NumberedList items={section.steps} />
                </div>
              </section>
              {section.notes?.length ? (
                <section className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-4">
                  <h3 className="text-base font-semibold text-slate-950">Notes</h3>
                  <div className="mt-3">
                    <SimpleList items={section.notes} />
                  </div>
                </section>
              ) : null}
            </PageCard>
          ))}
        </div>

        <PageCard>
          <h2 className="text-2xl font-semibold text-slate-950">Troubleshooting</h2>
          <div className="mt-5 grid gap-3 md:grid-cols-2">
            {troubleshooting.map((item) => (
              <div key={item.problem} className="rounded-lg border border-slate-200 bg-white p-4">
                <h3 className="text-base font-semibold text-slate-950">{item.problem}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">{item.answer}</p>
              </div>
            ))}
          </div>
        </PageCard>
      </PageContainer>
    </AppShell>
  );
}
