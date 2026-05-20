import { useMutation, useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import {
  executeFinancialYearDuplication,
  listFinancialYears,
  previewFinancialYearDuplication,
  type DuplicationPreviewResponse,
} from "../../features/financial-years/api";
import { getErrorMessage, hasRole } from "../../lib/utils";
import { getStoredUser } from "../../lib/auth";
import Button from "../ui/Button";
import Checkbox from "../ui/Checkbox";
import ErrorState from "../ui/ErrorState";
import LoadingState from "../ui/LoadingState";
import PageCard from "../ui/PageCard";
import Select from "../ui/Select";
import ConfirmationModal from "../ui/ConfirmationModal";
import { DuplicationPreviewTable } from "./DuplicationPreviewTable";

type Step = "select" | "preview" | "complete";

export function DuplicationWizard() {
  const user = getStoredUser();
  const canDuplicate = hasRole(user?.role, ["SUPER_ADMIN", "CALENDAR_ADMIN"]);
  const [step, setStep] = useState<Step>("select");
  const [sourceYearId, setSourceYearId] = useState("");
  const [targetYearId, setTargetYearId] = useState("");
  const [showConflictsOnly, setShowConflictsOnly] = useState(false);
  const [previewData, setPreviewData] = useState<DuplicationPreviewResponse | null>(null);
  const [confirmExecuteOpen, setConfirmExecuteOpen] = useState(false);

  const yearsQuery = useQuery({
    queryKey: ["duplication", "financial-years"],
    queryFn: () => listFinancialYears({ page_size: 100 }),
  });

  const previewMutation = useMutation({
    mutationFn: ({ sourceId, targetId }: { sourceId: number; targetId: number }) =>
      previewFinancialYearDuplication(targetId, sourceId),
    onSuccess: (data) => {
      setPreviewData(data);
      setStep("preview");
    },
  });

  const executeMutation = useMutation({
    mutationFn: ({ sourceId, targetId, previewJobId }: { sourceId: number; targetId: number; previewJobId: number }) =>
      executeFinancialYearDuplication(targetId, {
        source_financial_year_id: sourceId,
        preview_job_id: previewJobId,
      }),
    onSuccess: () => {
      setStep("complete");
      setConfirmExecuteOpen(false);
    },
  });

  const options = useMemo(
    () => (yearsQuery.data?.items ?? []).map((year) => ({ label: year.name, value: year.id })),
    [yearsQuery.data],
  );

  const summaryCards = previewData
    ? [
        { label: "Source events", value: previewData.summary.total_source_events },
        { label: "Ready to create", value: previewData.summary.total_creatable },
        { label: "Conflicts", value: previewData.summary.total_conflicts },
      ]
    : [];

  if (!canDuplicate) {
    return (
      <ErrorState message="Year duplication is restricted to calendar administrators and super administrators." />
    );
  }

  if (yearsQuery.isLoading) {
    return <LoadingState message="Loading financial years for duplication..." />;
  }

  if (yearsQuery.isError) {
    return <ErrorState message="Financial years could not be loaded for duplication." onRetry={() => yearsQuery.refetch()} />;
  }

  return (
    <div className="space-y-6">
      <PageCard className="p-6">
        <div className="flex flex-wrap items-center gap-3">
          {[
            { label: "1. Select years", active: step === "select" },
            { label: "2. Preview conflicts", active: step === "preview" || step === "complete" },
            { label: "3. Execute duplication", active: step === "complete" },
          ].map((item) => (
            <span
              key={item.label}
              className={`rounded-full px-4 py-2 text-xs font-semibold uppercase tracking-[0.18em] ${
                item.active ? "bg-treasury-500 text-white" : "bg-slate-100 text-slate-500"
              }`}
            >
              {item.label}
            </span>
          ))}
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <Select
            label="Source financial year"
            placeholder="Choose source year"
            options={options}
            value={sourceYearId}
            onChange={(event) => setSourceYearId(event.target.value)}
          />
          <Select
            label="Target financial year"
            placeholder="Choose target year"
            options={options.filter((option) => String(option.value) !== sourceYearId)}
            value={targetYearId}
            onChange={(event) => setTargetYearId(event.target.value)}
          />
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <Button
            disabled={!sourceYearId || !targetYearId || previewMutation.isPending}
            onClick={() => {
              void previewMutation.mutateAsync({ sourceId: Number(sourceYearId), targetId: Number(targetYearId) });
            }}
          >
            {previewMutation.isPending ? "Generating preview..." : "Generate preview"}
          </Button>
          {step !== "select" ? (
            <Button
              variant="ghost"
              onClick={() => {
                setStep("select");
                setPreviewData(null);
                setShowConflictsOnly(false);
              }}
            >
              Reset wizard
            </Button>
          ) : null}
        </div>

        {previewMutation.isError ? (
          <div className="mt-5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {getErrorMessage(previewMutation.error, "Duplication preview could not be generated.")}
          </div>
        ) : null}
      </PageCard>

      {previewData ? (
        <>
          <div className="grid gap-4 md:grid-cols-3">
            {summaryCards.map((card) => (
              <PageCard key={card.label} className="p-5">
                <p className="text-xs uppercase tracking-[0.2em] text-slate-500">{card.label}</p>
                <p className="mt-3 text-3xl font-semibold text-slate-950">{card.value}</p>
              </PageCard>
            ))}
          </div>

          <PageCard className="p-5">
            <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
              <div>
                <p className="text-xs uppercase tracking-[0.24em] text-treasury-700">Preview</p>
                <h3 className="mt-2 text-2xl font-semibold text-slate-950">Review duplicated events and conflicts</h3>
              </div>
              <div className="w-full md:w-auto">
                <Checkbox
                  label="Show conflicts only"
                  checked={showConflictsOnly}
                  onChange={(event) => setShowConflictsOnly(event.target.checked)}
                />
              </div>
            </div>
          </PageCard>

          <DuplicationPreviewTable items={previewData.items} showConflictsOnly={showConflictsOnly} />

          <PageCard className="flex flex-wrap items-center justify-between gap-3 p-5">
            <p className="text-sm text-slate-600">
              Executing duplication creates only rows marked <strong>Create</strong> and skips conflicts safely.
            </p>
            <Button
              disabled={previewData.summary.total_creatable === 0}
              onClick={() => setConfirmExecuteOpen(true)}
            >
              Execute duplication
            </Button>
          </PageCard>
        </>
      ) : null}

      {step === "complete" ? (
        <PageCard className="border border-emerald-200 bg-emerald-50 p-6">
          <p className="text-xs uppercase tracking-[0.24em] text-emerald-700">Completed</p>
          <h3 className="mt-2 text-2xl font-semibold text-slate-950">Year duplication finished successfully</h3>
          <p className="mt-3 text-sm text-slate-700">
            The target financial year now includes duplicated draft events. Use Events bulk tools to shift dates or
            adjust ownership where required.
          </p>
        </PageCard>
      ) : null}

      <ConfirmationModal
        open={confirmExecuteOpen}
        title="Execute financial year duplication?"
        description="This will create processes in the target financial year for every row marked Create. Rows marked Conflict will be skipped."
        confirmLabel="Execute duplication"
        onConfirm={() => {
          if (!previewData) {
            return;
          }
          void executeMutation.mutateAsync({
            sourceId: Number(sourceYearId),
            targetId: Number(targetYearId),
            previewJobId: previewData.job_id,
          });
        }}
        onClose={() => setConfirmExecuteOpen(false)}
        isConfirming={executeMutation.isPending}
      />
      {executeMutation.isError ? (
        <PageCard className="border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {getErrorMessage(executeMutation.error, "Duplication execution failed.")}
        </PageCard>
      ) : null}
    </div>
  );
}
