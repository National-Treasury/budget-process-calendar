import { useMemo, useState } from "react";
import AppShell from "../../components/layout/AppShell";
import PageContainer from "../../components/layout/PageContainer";
import Modal from "../../components/ui/Modal";
import Button from "../../components/ui/Button";
import PageCard from "../../components/ui/PageCard";
import TemplateApplyWizard from "../../components/templates/TemplateApplyWizard";
import TemplateForm from "../../components/templates/TemplateForm";
import TemplateList from "../../components/templates/TemplateList";
import { listProcessOwners } from "../../features/process-owners/api";
import { listProcessTypes } from "../../features/process-types/api";
import { listFinancialYears } from "../../features/financial-years/api";
import {
  useApplyTemplate,
  useCreateTemplate,
  useDeleteTemplate,
  usePreviewTemplate,
  useTemplates,
  useUpdateTemplate,
} from "../../features/templates/hooks";
import type { EventTemplate } from "../../features/templates/types";
import { getStoredUser } from "../../lib/auth";
import { getErrorMessage, hasRole } from "../../lib/utils";
import { useQuery } from "@tanstack/react-query";

export default function TemplatesPage() {
  const user = getStoredUser();
  const canManage = hasRole(user?.role, ["SUPER_ADMIN", "CALENDAR_ADMIN"]);
  const canApply = hasRole(user?.role, ["SUPER_ADMIN", "CALENDAR_ADMIN", "EDITOR"]);

  const templatesQuery = useTemplates({ page_size: 100 });
  const createTemplateMutation = useCreateTemplate();
  const updateTemplateMutation = useUpdateTemplate();
  const deleteTemplateMutation = useDeleteTemplate();
  const previewTemplateMutation = usePreviewTemplate();
  const applyTemplateMutation = useApplyTemplate();

  const processTypesQuery = useQuery({ queryKey: ["templates", "process-types"], queryFn: () => listProcessTypes({ page_size: 100 }) });
  const processOwnersQuery = useQuery({ queryKey: ["templates", "process-owners"], queryFn: () => listProcessOwners({ page_size: 100 }) });
  const yearsQuery = useQuery({ queryKey: ["templates", "financial-years"], queryFn: () => listFinancialYears({ page_size: 100 }) });

  const [formOpen, setFormOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<EventTemplate | null>(null);
  const [applyOpen, setApplyOpen] = useState(false);
  const [applyTemplateTarget, setApplyTemplateTarget] = useState<EventTemplate | null>(null);

  const processTypeOptions = useMemo(
    () => (processTypesQuery.data?.items ?? []).map((item) => ({ label: item.name, value: item.id })),
    [processTypesQuery.data],
  );
  const processOwnerOptions = useMemo(
    () => (processOwnersQuery.data?.items ?? []).map((item) => ({ label: item.name, value: item.id })),
    [processOwnersQuery.data],
  );
  const financialYearOptions = useMemo(
    () => (yearsQuery.data?.items ?? []).map((item) => ({ label: item.name, value: item.id })),
    [yearsQuery.data],
  );

  const isSubmitting = createTemplateMutation.isPending || updateTemplateMutation.isPending;
  const submitError = createTemplateMutation.isError
    ? getErrorMessage(createTemplateMutation.error, "Template could not be created.")
    : updateTemplateMutation.isError
      ? getErrorMessage(updateTemplateMutation.error, "Template could not be updated.")
      : undefined;

  return (
    <AppShell>
      <PageContainer
        title="Templates"
        description="Create reusable event blueprints, preview generated dates, and apply setup patterns to financial years."
        action={
          canManage ? (
            <Button
              onClick={() => {
                setEditingTemplate(null);
                setFormOpen(true);
              }}
            >
              Create template
            </Button>
          ) : null
        }
      >
        {!canManage ? (
          <PageCard className="border-dashed border-slate-300 bg-slate-50/90 text-sm text-slate-600">
            You can apply active templates where allowed, but template maintenance is restricted to administrators.
          </PageCard>
        ) : null}

        {templatesQuery.isError ? (
          <PageCard className="border border-rose-200 bg-rose-50/80 text-sm text-rose-700">
            {getErrorMessage(templatesQuery.error, "Templates could not be loaded.")}
          </PageCard>
        ) : null}

        <TemplateList
          templates={templatesQuery.data?.items ?? []}
          canManage={canManage}
          canApply={canApply}
          onEdit={(template) => {
            setEditingTemplate(template);
            setFormOpen(true);
          }}
          onDelete={(template) => {
            if (window.confirm(`Delete template "${template.name}"?`)) {
              void deleteTemplateMutation.mutateAsync(template.id);
            }
          }}
          onApply={(template) => {
            setApplyTemplateTarget(template);
            setApplyOpen(true);
          }}
        />
      </PageContainer>

      <Modal
        open={formOpen}
        title={editingTemplate ? "Edit template" : "Create template"}
        description="Define defaults and offsets so annual setup can be applied consistently."
        onClose={() => {
          setFormOpen(false);
          setEditingTemplate(null);
        }}
      >
        <TemplateForm
          initialValues={
            editingTemplate
              ? {
                  name: editingTemplate.name,
                  description: editingTemplate.description,
                  title_template: editingTemplate.title_template,
                  default_process_type: editingTemplate.default_process_type,
                  default_process_owner: editingTemplate.default_process_owner,
                  default_reminder_days: editingTemplate.default_reminder_days,
                  default_status: editingTemplate.default_status,
                  relative_start_offset_days: editingTemplate.relative_start_offset_days,
                  relative_end_offset_days: editingTemplate.relative_end_offset_days,
                  is_active: editingTemplate.is_active,
                }
              : undefined
          }
          processTypeOptions={processTypeOptions}
          processOwnerOptions={processOwnerOptions}
          isSubmitting={isSubmitting}
          submitError={submitError}
          onCancel={() => {
            setFormOpen(false);
            setEditingTemplate(null);
          }}
          onSubmit={async (values) => {
            if (editingTemplate) {
              await updateTemplateMutation.mutateAsync({ id: editingTemplate.id, payload: values });
            } else {
              await createTemplateMutation.mutateAsync(values);
            }
            setFormOpen(false);
            setEditingTemplate(null);
          }}
        />
      </Modal>

      <Modal
        open={applyOpen && !!applyTemplateTarget}
        title="Apply template"
        description="Choose year and anchor date, preview generated events, then apply."
        onClose={() => {
          setApplyOpen(false);
          setApplyTemplateTarget(null);
          previewTemplateMutation.reset();
          applyTemplateMutation.reset();
        }}
      >
        {applyTemplateTarget ? (
          <TemplateApplyWizard
            templateName={applyTemplateTarget.name}
            financialYearOptions={financialYearOptions}
            processOwnerOptions={processOwnerOptions}
            onPreview={(payload) => previewTemplateMutation.mutateAsync({ id: applyTemplateTarget.id, payload })}
            onApply={async (payload) => {
              await applyTemplateMutation.mutateAsync({ id: applyTemplateTarget.id, payload });
            }}
            isPreviewing={previewTemplateMutation.isPending}
            isApplying={applyTemplateMutation.isPending}
            error={
              previewTemplateMutation.isError
                ? getErrorMessage(previewTemplateMutation.error, "Template preview failed.")
                : applyTemplateMutation.isError
                  ? getErrorMessage(applyTemplateMutation.error, "Template apply failed.")
                  : undefined
            }
            onClose={() => {
              setApplyOpen(false);
              setApplyTemplateTarget(null);
            }}
          />
        ) : null}
      </Modal>

    </AppShell>
  );
}
