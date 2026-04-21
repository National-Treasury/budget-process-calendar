import type { ApprovalRequest } from "../../features/approvals/types";
import type { Role } from "../../types";
import ApprovalDecisionForm from "./ApprovalDecisionForm";
import ApprovalStatusBadge from "./ApprovalStatusBadge";

interface ApprovalDetailPanelProps {
  approval: ApprovalRequest | null;
  currentRole?: Role;
  currentUserId?: number;
  isApproving: boolean;
  isRejecting: boolean;
  isCancelling: boolean;
  onApprove: (notes?: string) => Promise<void>;
  onReject: (notes: string) => Promise<void>;
  onCancel: () => Promise<void>;
}

export default function ApprovalDetailPanel({
  approval,
  currentRole,
  currentUserId,
  isApproving,
  isRejecting,
  isCancelling,
  onApprove,
  onReject,
  onCancel,
}: ApprovalDetailPanelProps) {
  if (!approval) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 px-4 py-8 text-sm text-slate-500">
        Select an approval request to review details and decision controls.
      </div>
    );
  }

  return (
    <div className="space-y-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-xl font-semibold text-slate-950">Approval #{approval.id}</h3>
        <ApprovalStatusBadge status={approval.status} />
      </div>
      <div className="space-y-1 text-sm text-slate-600">
        <p>Type: {approval.approval_type.replace(/_/g, " ")}</p>
        <p>Requester: {approval.requested_by_email}</p>
        <p>Assigned approver: {approval.assigned_approver_email || "Unassigned"}</p>
        <p>Related event: {approval.related_event_title || "N/A"}</p>
        <p>Related financial year: {approval.related_financial_year_name || "N/A"}</p>
      </div>
      <div>
        <p className="text-sm font-medium text-slate-900">Change summary</p>
        <p className="mt-1 text-sm text-slate-600">{approval.change_summary}</p>
      </div>
      <div>
        <p className="text-sm font-medium text-slate-900">Requested payload</p>
        <pre className="mt-1 overflow-x-auto rounded-2xl bg-slate-900 px-3 py-2 text-xs text-slate-100">
          {JSON.stringify(approval.requested_payload ?? {}, null, 2)}
        </pre>
      </div>
      {approval.decision_notes ? (
        <div>
          <p className="text-sm font-medium text-slate-900">Decision notes</p>
          <p className="mt-1 text-sm text-slate-600">{approval.decision_notes}</p>
        </div>
      ) : null}

      <ApprovalDecisionForm
        approval={approval}
        currentRole={currentRole}
        currentUserId={currentUserId}
        isApproving={isApproving}
        isRejecting={isRejecting}
        isCancelling={isCancelling}
        onApprove={onApprove}
        onReject={onReject}
        onCancel={onCancel}
      />
    </div>
  );
}
