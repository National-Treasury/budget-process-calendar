import Badge from "../ui/Badge";

export default function ConflictBadge({ hasConflict }: { hasConflict: boolean }) {
  if (hasConflict) {
    return <Badge tone="danger">Conflict</Badge>;
  }
  return <Badge tone="success">Create</Badge>;
}
