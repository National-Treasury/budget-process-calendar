import { useNavigate } from "react-router-dom";
import type { ReportFilters } from "../../features/reports/hooks";
import Button from "../ui/Button";

interface ExportButtonGroupProps {
  filters?: ReportFilters;
}

export default function ExportButtonGroup({ filters }: ExportButtonGroupProps) {
  const navigate = useNavigate();

  return (
    <Button
      variant="ghost"
      onClick={() => {
        const params = new URLSearchParams();
        Object.entries(filters ?? {}).forEach(([key, value]) => {
          if (value === undefined || value === null || value === "") {
            return;
          }
          params.set(key, String(value));
        });
        navigate(`/exports${params.toString() ? `?${params.toString()}` : ""}`);
      }}
    >
      Export
    </Button>
  );
}
