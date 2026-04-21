import Button from "../ui/Button";

interface EventDuplicateButtonProps {
  onDuplicate: () => void;
  isDuplicating?: boolean;
  disabled?: boolean;
}

export default function EventDuplicateButton({ onDuplicate, isDuplicating, disabled }: EventDuplicateButtonProps) {
  return (
    <Button variant="ghost" onClick={onDuplicate} disabled={isDuplicating || disabled}>
      {isDuplicating ? "Duplicating..." : "Duplicate"}
    </Button>
  );
}
