import { useState } from "react";
import { archiveFinancialYear, unarchiveFinancialYear } from "../../features/financial-years/api";
import Button from "../ui/Button";
import ConfirmationModal from "../ui/ConfirmationModal";

interface ArchiveToggleProps {
  id: number;
  isArchived: boolean;
  onUpdate: () => void;
}

export function ArchiveToggle({ id, isArchived, onUpdate }: ArchiveToggleProps) {
  const [loading, setLoading] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const handleConfirm = async () => {
    setLoading(true);
    try {
      if (isArchived) {
        await unarchiveFinancialYear(id);
      } else {
        await archiveFinancialYear(id);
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
        variant={isArchived ? "ghost" : "secondary"}
        onClick={() => setConfirmOpen(true)}
        disabled={loading}
        className="flex items-center gap-2"
      >
        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" />
        </svg>
        {isArchived ? "Unarchive" : "Archive"}
      </Button>

      <ConfirmationModal
        open={confirmOpen}
        title={isArchived ? "Unarchive financial year?" : "Archive financial year?"}
        description={
          isArchived
            ? "Unarchiving allows this year to be managed again by administrators."
            : "Archiving keeps the year readable but blocks duplication targets and operational edits."
        }
        confirmLabel={isArchived ? "Unarchive year" : "Archive year"}
        onConfirm={() => void handleConfirm()}
        onClose={() => setConfirmOpen(false)}
        isConfirming={loading}
      />
    </>
  );
}
