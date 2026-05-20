import { useState } from "react";
import { Lock, Unlock } from "lucide-react";
import { lockFinancialYear, unlockFinancialYear } from "../../features/financial-years/api";
import Button from "../ui/Button";
import ConfirmationModal from "../ui/ConfirmationModal";

interface LockToggleProps {
  id: number;
  isLocked: boolean;
  onUpdate: () => void;
}

export function LockToggle({ id, isLocked, onUpdate }: LockToggleProps) {
  const [loading, setLoading] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const label = isLocked ? "Unlock financial year" : "Lock financial year";
  const Icon = isLocked ? Unlock : Lock;

  const handleConfirm = async () => {
    setLoading(true);
    try {
      if (isLocked) {
        await unlockFinancialYear(id);
      } else {
        await lockFinancialYear(id);
      }
      onUpdate();
      setConfirmOpen(false);
    } catch {
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Button
        variant={isLocked ? "ghost" : "secondary"}
        onClick={() => setConfirmOpen(true)}
        disabled={loading}
        className="h-9 w-9 !px-0 !py-0"
        aria-label={label}
        title={label}
      >
        <Icon aria-hidden="true" className="h-4 w-4" />
      </Button>

      <ConfirmationModal
        open={confirmOpen}
        title={isLocked ? "Unlock financial year?" : "Lock financial year?"}
        description={
          isLocked
            ? "Unlocking will allow event editing and bulk updates in this year again."
            : "Locking prevents event create/update/delete and bulk modifications for this year."
        }
        confirmLabel={isLocked ? "Unlock year" : "Lock year"}
        onConfirm={() => void handleConfirm()}
        onClose={() => setConfirmOpen(false)}
        isConfirming={loading}
      />
    </>
  );
}
