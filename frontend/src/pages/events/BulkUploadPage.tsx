import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Navigate } from "react-router-dom";

import AppShell from "../../components/layout/AppShell";
import PageContainer from "../../components/layout/PageContainer";
import Button from "../../components/ui/Button";
import PageCard from "../../components/ui/PageCard";
import Select from "../../components/ui/Select";
import { bulkUploadWorkbook, type BulkUploadResponse } from "../../features/events/api";
import { listFinancialYears } from "../../features/financial-years/api";
import { getStoredUser } from "../../lib/auth";
import { getErrorMessage, hasRole } from "../../lib/utils";

export default function BulkUploadPage() {
  const user = getStoredUser();
  const canUpload = hasRole(user?.role, ["SUPER_ADMIN", "CALENDAR_ADMIN"]);
  const [file, setFile] = useState<File | null>(null);
  const [financialYear, setFinancialYear] = useState("");
  const [result, setResult] = useState<BulkUploadResponse | null>(null);
  const yearsQuery = useQuery({
    queryKey: ["bulk-upload", "financial-years"],
    queryFn: () => listFinancialYears({ page_size: 100 }),
  });

  const financialYearOptions = useMemo(
    () => (yearsQuery.data?.items ?? []).map((year) => ({ label: year.name, value: year.name })),
    [yearsQuery.data?.items],
  );

  useEffect(() => {
    if (!financialYear && financialYearOptions.length) {
      setFinancialYear(String(financialYearOptions[0].value));
    }
  }, [financialYear, financialYearOptions]);

  const mutation = useMutation({
    mutationFn: async () => {
      if (!file) {
        throw new Error("Please choose an Excel file before uploading.");
      }
      if (!financialYear) {
        throw new Error("Please select a financial year.");
      }
      return bulkUploadWorkbook(file, financialYear);
    },
    meta: {
      successMessage: "Bulk upload completed successfully.",
      errorMessage: "Bulk upload failed.",
    },
    onSuccess: (data) => {
      setResult(data);
    },
  });

  const submitError = useMemo(
    () => (mutation.isError ? getErrorMessage(mutation.error, "Bulk upload failed.") : ""),
    [mutation.error, mutation.isError],
  );

  if (!canUpload) {
    return <Navigate to="/" replace />;
  }

  return (
    <AppShell>
      <PageContainer
        title="Bulk Upload"
        description="Upload the official workbook and import Allocated Dates plus Unallocated Dates in one action."
      >
        <PageCard className="space-y-4">
          <div className="space-y-2">
            <label htmlFor="bulk-upload-file" className="text-sm font-medium text-slate-700">
              Workbook (.xlsx)
            </label>
            <input
              id="bulk-upload-file"
              type="file"
              accept=".xlsx"
              onChange={(event) => {
                const selected = event.target.files?.[0] ?? null;
                setFile(selected);
                setResult(null);
                mutation.reset();
              }}
              className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 file:mr-4 file:rounded-xl file:border-0 file:bg-orange-100 file:px-3 file:py-2 file:text-sm file:font-medium file:text-orange-800"
            />
          </div>

          <Select
            label="Financial Year"
            value={financialYear}
            onChange={(event) => setFinancialYear(event.target.value)}
            options={financialYearOptions}
            placeholder={yearsQuery.isLoading ? "Loading financial years..." : "Choose a financial year"}
            disabled={yearsQuery.isLoading || yearsQuery.isError}
          />

          <div className="flex items-center gap-3">
            <Button onClick={() => mutation.mutate()} disabled={mutation.isPending || !file || !financialYear || yearsQuery.isLoading}>
              {mutation.isPending ? "Uploading..." : "Upload and Import"}
            </Button>
            {file ? <span className="text-sm text-slate-600">Selected: {file.name}</span> : null}
          </div>

          {yearsQuery.isError ? <p className="text-sm text-rose-600">Unable to load financial years.</p> : null}
          {submitError ? <p className="text-sm text-rose-600">{submitError}</p> : null}
        </PageCard>

        {result ? (
          <PageCard>
            <h2 className="text-lg font-semibold text-slate-950">Import Result</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200 p-3">
                <p className="text-xs uppercase tracking-wide text-slate-500">Allocated Rows</p>
                <p className="mt-1 text-2xl font-semibold text-slate-900">{result.allocated_rows_processed}</p>
              </div>
              <div className="rounded-xl border border-slate-200 p-3">
                <p className="text-xs uppercase tracking-wide text-slate-500">Unallocated Rows</p>
                <p className="mt-1 text-2xl font-semibold text-slate-900">{result.unallocated_rows_processed}</p>
              </div>
              <div className="rounded-xl border border-slate-200 p-3">
                <p className="text-xs uppercase tracking-wide text-slate-500">Events Created</p>
                <p className="mt-1 text-2xl font-semibold text-emerald-700">{result.events_created}</p>
              </div>
              <div className="rounded-xl border border-slate-200 p-3">
                <p className="text-xs uppercase tracking-wide text-slate-500">Events Updated</p>
                <p className="mt-1 text-2xl font-semibold text-blue-700">{result.events_updated}</p>
              </div>
              <div className="rounded-xl border border-slate-200 p-3">
                <p className="text-xs uppercase tracking-wide text-slate-500">Process Admins Created</p>
                <p className="mt-1 text-2xl font-semibold text-emerald-700">{result.process_admin_users_created}</p>
              </div>
              <div className="rounded-xl border border-slate-200 p-3">
                <p className="text-xs uppercase tracking-wide text-slate-500">Process Admins Updated</p>
                <p className="mt-1 text-2xl font-semibold text-blue-700">{result.process_admin_users_updated}</p>
              </div>
            </div>
          </PageCard>
        ) : null}
      </PageContainer>
    </AppShell>
  );
}
