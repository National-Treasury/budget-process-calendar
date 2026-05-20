import { useState } from "react";
import { Archive, ArchiveRestore } from "lucide-react";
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
  const label = isArchived ? "Unarchive financial year" : "Archive financial year";
  const Icon = isArchived ? ArchiveRestore : Archive;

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
        className="h-9 w-9 !px-0 !py-0"
        aria-label={label}
        title={label}
      >
        <Icon aria-hidden="true" className="h-4 w-4" />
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
