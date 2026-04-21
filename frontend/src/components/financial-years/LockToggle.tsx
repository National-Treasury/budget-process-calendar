import { useState } from "react";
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
        className="flex items-center gap-2"
      >
        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          {isLocked ? (
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 11V7a4 4 0 118 0m-4 8v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2z" />
          ) : (
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
          )}
        </svg>
        {isLocked ? "Unlock" : "Lock"}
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
