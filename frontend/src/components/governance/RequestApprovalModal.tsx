import { useEffect, useState } from "react";
import { useCreateApprovalRequest } from "../../features/approvals/hooks";
import type { ApprovalType } from "../../features/approvals/types";
import { getErrorMessage } from "../../lib/utils";
import Button from "../ui/Button";
import Input from "../ui/Input";
import Modal from "../ui/Modal";
import Textarea from "../ui/Textarea";

interface RequestApprovalModalProps {
  open: boolean;
  approvalType: ApprovalType;
  relatedEventId?: number;
  relatedFinancialYearId?: number;
  requestedPayload?: Record<string, unknown>;
  defaultSummary?: string;
  onClose: () => void;
  onSubmitted?: () => void;
}

export default function RequestApprovalModal({
  open,
  approvalType,
  relatedEventId,
  relatedFinancialYearId,
  requestedPayload,
  defaultSummary,
  onClose,
  onSubmitted,
}: RequestApprovalModalProps) {
  const createApprovalMutation = useCreateApprovalRequest();
  const [summary, setSummary] = useState(defaultSummary ?? "");
  const [assignedApproverId, setAssignedApproverId] = useState("");

  useEffect(() => {
    setSummary(defaultSummary ?? "");
    setAssignedApproverId("");
  }, [defaultSummary, open]);

  async function handleSubmit() {
    await createApprovalMutation.mutateAsync({
      approval_type: approvalType,
      assigned_approver_id: assignedApproverId ? Number(assignedApproverId) : undefined,
      related_event_id: relatedEventId,
      related_financial_year_id: relatedFinancialYearId,
      change_summary: summary,
      requested_payload: requestedPayload ?? {},
    });
    onSubmitted?.();
    onClose();
  }

  return (
    <Modal
      open={open}
      title="Request approval"
      description="Submit a governed change request for administrator review and sign-off."
      onClose={onClose}
    >
      <div className="space-y-4">
        <Input label="Approval type" value={approvalType.replace(/_/g, " ")} disabled />
        <Textarea
          label="Change summary"
          placeholder="Summarize the required change and why it is needed"
          value={summary}
          onChange={(event) => setSummary(event.target.value)}
        />
        <Input
          type="number"
          min={1}
          label="Assigned approver ID (optional)"
          placeholder="Leave blank to keep unassigned"
          value={assignedApproverId}
          onChange={(event) => setAssignedApproverId(event.target.value)}
        />
        {createApprovalMutation.isError ? (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {getErrorMessage(createApprovalMutation.error, "Approval request could not be submitted.")}
          </div>
        ) : null}
        <div className="flex justify-end gap-3">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => void handleSubmit()} disabled={createApprovalMutation.isPending || !summary.trim()}>
            {createApprovalMutation.isPending ? "Submitting..." : "Submit request"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
