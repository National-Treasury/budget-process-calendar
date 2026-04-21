import { useState } from "react";
import type { ApprovalRequest } from "../../features/approvals/types";
import { hasRole } from "../../lib/utils";
import type { Role } from "../../types";
import Button from "../ui/Button";
import Textarea from "../ui/Textarea";

interface ApprovalDecisionFormProps {
  approval: ApprovalRequest;
  currentRole?: Role;
  currentUserId?: number;
  isApproving: boolean;
  isRejecting: boolean;
  isCancelling: boolean;
  onApprove: (notes?: string) => Promise<void>;
  onReject: (notes: string) => Promise<void>;
  onCancel: () => Promise<void>;
}

export default function ApprovalDecisionForm({
  approval,
  currentRole,
  currentUserId,
  isApproving,
  isRejecting,
  isCancelling,
  onApprove,
  onReject,
  onCancel,
}: ApprovalDecisionFormProps) {
  const [notes, setNotes] = useState("");
  const canApproveOrReject = approval.status === "pending" && hasRole(currentRole, ["SUPER_ADMIN", "CALENDAR_ADMIN"]);
  const canCancel =
    approval.status === "pending" &&
    (approval.requested_by === currentUserId || hasRole(currentRole, ["SUPER_ADMIN", "CALENDAR_ADMIN"]));

  return (
    <div className="space-y-4">
      {canApproveOrReject ? (
        <Textarea
          label="Decision notes"
          placeholder="Add review notes for this decision"
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
        />
      ) : null}
      <div className="flex flex-wrap gap-2">
        {canApproveOrReject ? (
          <Button onClick={() => void onApprove(notes)} disabled={isApproving || isRejecting || isCancelling}>
            {isApproving ? "Approving..." : "Approve"}
          </Button>
        ) : null}
        {canApproveOrReject ? (
          <Button
            variant="danger"
            onClick={() => void onReject(notes)}
            disabled={isApproving || isRejecting || isCancelling || !notes.trim()}
          >
            {isRejecting ? "Rejecting..." : "Reject"}
          </Button>
        ) : null}
        {canCancel ? (
          <Button variant="ghost" onClick={() => void onCancel()} disabled={isApproving || isRejecting || isCancelling}>
            {isCancelling ? "Cancelling..." : "Cancel request"}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
