export interface EventTemplate {
  id: number;
  name: string;
  description: string;
  title_template: string;
  default_process_type: number | null;
  default_process_type_name: string;
  default_process_owner: number | null;
  default_process_owner_name: string;
  default_reminder_days: number;
  default_status: "draft" | "active" | "completed" | "cancelled";
  relative_start_offset_days: number;
  relative_end_offset_days: number;
  is_active: boolean;
  created_by: number;
  updated_by: number;
  created_at: string;
  updated_at: string;
}

export interface TemplatePreviewItem {
  index: number;
  title: string;
  start_date: string;
  end_date: string | null;
  process_type_id: number;
  process_owner_id: number;
  reminder_days: number;
  status: "draft" | "active" | "completed" | "cancelled";
  conflict: boolean;
}

export interface TemplatePreviewResponse {
  summary: {
    total_requested: number;
    total_conflicts: number;
    total_creatable: number;
  };
  items: TemplatePreviewItem[];
}

export interface TemplateApplyResponse {
  summary: {
    template_id: number;
    financial_year_id: number;
    count_requested: number;
    count_created: number;
    count_skipped: number;
  };
  created: Array<{
    event_id: number;
    title: string;
    start_date: string;
    end_date: string | null;
  }>;
  skipped: Array<{
    index: number;
    reason: string;
  }>;
  preview: TemplatePreviewResponse;
}
