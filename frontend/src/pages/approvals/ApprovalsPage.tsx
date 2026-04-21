import { useEffect, useMemo, useState } from "react";
import AppShell from "../../components/layout/AppShell";
import PageContainer from "../../components/layout/PageContainer";
import ApprovalDetailPanel from "../../components/approvals/ApprovalDetailPanel";
import ApprovalInboxList from "../../components/approvals/ApprovalInboxList";
import ExportButtonGroup from "../../components/reports/ExportButtonGroup";
import ReportSummaryPanel from "../../components/reports/ReportSummaryPanel";
import Input from "../../components/ui/Input";
import PageCard from "../../components/ui/PageCard";
import Select from "../../components/ui/Select";
import { useApproval, useApprovals, useApproveRequest, useCancelRequest, useRejectRequest } from "../../features/approvals/hooks";
import type { ApprovalRequest } from "../../features/approvals/types";
import { getStoredUser } from "../../lib/auth";
import { getErrorMessage } from "../../lib/utils";

export default function ApprovalsPage() {
  const user = getStoredUser();
  const [statusFilter, setStatusFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [requesterFilter, setRequesterFilter] = useState("");
  const [assignedApproverFilter, setAssignedApproverFilter] = useState("");
  const [selectedApprovalId, setSelectedApprovalId] = useState<number | null>(null);
  const [pageSize] = useState(100);

  const approvalsQuery = useApprovals({
    status: statusFilter || undefined,
    approval_type: typeFilter || undefined,
    requester: requesterFilter || undefined,
    assigned_approver: assignedApproverFilter || undefined,
    page_size: pageSize,
  });
  const selectedApprovalQuery = useApproval(selectedApprovalId);

  const approveMutation = useApproveRequest();
  const rejectMutation = useRejectRequest();
  const cancelMutation = useCancelRequest();

  const approvals = approvalsQuery.data?.items ?? [];
  useEffect(() => {
    if (!selectedApprovalId && approvals.length) {
      setSelectedApprovalId(approvals[0].id);
      return;
    }
    if (selectedApprovalId && approvals.every((item) => item.id !== selectedApprovalId)) {
      setSelectedApprovalId(approvals[0]?.id ?? null);
    }
  }, [approvals, selectedApprovalId]);

  const selectedApproval = useMemo<ApprovalRequest | null>(() => {
    if (selectedApprovalQuery.data) {
      return selectedApprovalQuery.data;
    }
    return approvals.find((item) => item.id === selectedApprovalId) ?? null;
  }, [approvals, selectedApprovalId, selectedApprovalQuery.data]);

  return (
    <AppShell>
      <PageContainer
        title="Approvals"
        description="Review protected change requests, inspect payloads, and apply governed decisions."
        action={<ExportButtonGroup />}
      >
        <ReportSummaryPanel />

        <PageCard className="grid gap-4 md:grid-cols-4">
          <Select
            label="Status"
            placeholder="All statuses"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            options={[
              { label: "Pending", value: "pending" },
              { label: "Approved", value: "approved" },
              { label: "Rejected", value: "rejected" },
              { label: "Cancelled", value: "cancelled" },
            ]}
          />
          <Select
            label="Approval type"
            placeholder="All types"
            value={typeFilter}
            onChange={(event) => setTypeFilter(event.target.value)}
            options={[
              { label: "Event update", value: "event_update" },
              { label: "Event delete", value: "event_delete" },
              { label: "Year unlock", value: "financial_year_unlock" },
              { label: "Year unarchive", value: "financial_year_unarchive" },
              { label: "Bulk status override", value: "bulk_status_override" },
            ]}
          />
          <Input
            label="Requester ID"
            type="number"
            min={1}
            value={requesterFilter}
            onChange={(event) => setRequesterFilter(event.target.value)}
          />
          <Input
            label="Assigned approver ID"
            type="number"
            min={1}
            value={assignedApproverFilter}
            onChange={(event) => setAssignedApproverFilter(event.target.value)}
          />
        </PageCard>

        {approvalsQuery.isError ? (
          <PageCard className="border border-rose-200 bg-rose-50/80 text-sm text-rose-700">
            {getErrorMessage(approvalsQuery.error, "Approvals could not be loaded.")}
          </PageCard>
        ) : null}

        <div className="grid gap-4 xl:grid-cols-[0.95fr_1.05fr]">
          <PageCard>
            <ApprovalInboxList
              items={approvals}
              selectedId={selectedApprovalId}
              onSelect={(item) => setSelectedApprovalId(item.id)}
            />
          </PageCard>

          <ApprovalDetailPanel
            approval={selectedApproval}
            currentRole={user?.role}
            currentUserId={user?.id}
            isApproving={approveMutation.isPending}
            isRejecting={rejectMutation.isPending}
            isCancelling={cancelMutation.isPending}
            onApprove={async (notes) => {
              if (!selectedApproval) {
                return;
              }
              await approveMutation.mutateAsync({ id: selectedApproval.id, decision_notes: notes });
            }}
            onReject={async (notes) => {
              if (!selectedApproval) {
                return;
              }
              await rejectMutation.mutateAsync({ id: selectedApproval.id, decision_notes: notes });
            }}
            onCancel={async () => {
              if (!selectedApproval) {
                return;
              }
              await cancelMutation.mutateAsync(selectedApproval.id);
            }}
          />
        </div>
      </PageContainer>
    </AppShell>
  );
}
