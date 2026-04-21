import Button from "./Button";
import Modal from "./Modal";

interface ConfirmationModalProps {
  open: boolean;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  confirmTone?: "primary" | "danger";
  isConfirming?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export default function ConfirmationModal({
  open,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  confirmTone = "primary",
  isConfirming,
  onConfirm,
  onClose,
}: ConfirmationModalProps) {
  return (
    <Modal open={open} title={title} description={description} onClose={onClose}>
      <div className="flex justify-end gap-3">
        <Button variant="ghost" onClick={onClose}>
          {cancelLabel}
        </Button>
        <Button variant={confirmTone === "danger" ? "danger" : "primary"} onClick={onConfirm} disabled={isConfirming}>
          {isConfirming ? "Working..." : confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}
