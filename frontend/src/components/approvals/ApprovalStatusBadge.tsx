import type { ApprovalStatus } from "../../features/approvals/types";
import Badge from "../ui/Badge";

export default function ApprovalStatusBadge({ status }: { status: ApprovalStatus }) {
  if (status === "approved") {
    return <Badge tone="success">Approved</Badge>;
  }
  if (status === "rejected") {
    return <Badge tone="danger">Rejected</Badge>;
  }
  if (status === "cancelled") {
    return <Badge tone="neutral">Cancelled</Badge>;
  }
  return <Badge tone="warning">Pending</Badge>;
}
