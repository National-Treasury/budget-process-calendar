import Button from "../ui/Button";
import Modal from "../ui/Modal";

interface GovernanceWarningModalProps {
  open: boolean;
  title: string;
  message: string;
  onClose: () => void;
  onRequestApproval: () => void;
  onProceedDirectly?: () => void;
}

export default function GovernanceWarningModal({
  open,
  title,
  message,
  onClose,
  onRequestApproval,
  onProceedDirectly,
}: GovernanceWarningModalProps) {
  return (
    <Modal open={open} title={title} description={message} onClose={onClose}>
      <div className="flex flex-wrap justify-end gap-3">
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        {onProceedDirectly ? (
          <Button variant="secondary" onClick={onProceedDirectly}>
            Proceed directly
          </Button>
        ) : null}
        <Button onClick={onRequestApproval}>Request approval</Button>
      </div>
    </Modal>
  );
}
