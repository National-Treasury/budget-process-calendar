import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  applyTemplate,
  createTemplate,
  deleteTemplate,
  listTemplates,
  previewTemplate,
  updateTemplate,
  type TemplateApplyPayload,
  type TemplatePayload,
} from "./api";

export function useTemplates(params?: Record<string, string | number | undefined>) {
  return useQuery({
    queryKey: ["templates", params],
    queryFn: () => listTemplates(params),
  });
}

export function useCreateTemplate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: TemplatePayload) => createTemplate(payload),
    meta: {
      successMessage: "Template created successfully.",
      errorMessage: "Template could not be created.",
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["templates"] });
    },
  });
}

export function useUpdateTemplate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: TemplatePayload }) => updateTemplate(id, payload),
    meta: {
      successMessage: "Template updated successfully.",
      errorMessage: "Template could not be updated.",
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["templates"] });
    },
  });
}

export function useDeleteTemplate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => deleteTemplate(id),
    meta: {
      successMessage: "Template deleted successfully.",
      errorMessage: "Template could not be deleted.",
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["templates"] });
    },
  });
}

export function usePreviewTemplate() {
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: TemplateApplyPayload }) => previewTemplate(id, payload),
  });
}

export function useApplyTemplate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: TemplateApplyPayload }) => applyTemplate(id, payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["templates"] }),
        queryClient.invalidateQueries({ queryKey: ["events"] }),
      ]);
    },
  });
}
