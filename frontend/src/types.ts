export type Role = "SUPER_ADMIN" | "CALENDAR_ADMIN" | "PROCESS_ADMIN" | "EDITOR" | "VIEWER";
export type EventStatus = "draft" | "active" | "completed" | "cancelled";
export type EventReminderPriority = "standard" | "critical";

export interface AuthUser {
  id: number;
  email: string;
  first_name: string;
  last_name: string;
  role: Role;
  assigned_process_owner: number | null;
  assigned_process_owner_name: string | null;
  assigned_process_types: number[];
  assigned_process_type_names: string[];
  created_at: string;
}

export interface FinancialYear {
  id: number;
  name: string;
  start_date: string;
  end_date: string;
  is_active: boolean;
  is_locked: boolean;
  locked_at: string | null;
  locked_by: number | null;
  is_archived: boolean;
  archived_at: string | null;
  archived_by: number | null;
  created_at: string;
  updated_at: string;
}

export interface ProcessType {
  id: number;
  name: string;
  description: string;
  color: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ProcessOwner {
  id: number;
  name: string;
  email: string;
  cd: string;
  division: string;
  process_types: number[];
  process_type_names: string[];
  is_active: boolean;
  responsible_users: number[];
  responsible_users_details: AuthUser[];
  created_at: string;
  updated_at: string;
}

export interface Holiday {
  id: number;
  name: string;
  date: string;
  observed_date: string | null;
  financial_year: number;
  financial_year_name: string;
  is_public_holiday: boolean;
  created_at: string;
  updated_at: string;
}

export interface CalendarEvent {
  id: number;
  title: string;
  description: string;
  process_category: "internal" | "external";
  start_date: string | null;
  end_date: string | null;
  is_unallocated: boolean;
  unallocated_window: string;
  summary_item: boolean;
  all_day: boolean;
  financial_year: number;
  financial_year_name: string;
  process_type: number;
  process_type_name: string;
  process_type_color: string | null;
  process_owner: number;
  process_owner_name: string;
  financial_year_locked: boolean;
  financial_year_archived: boolean;
  reminder_days: number;
  reminder_priority: EventReminderPriority;
  status: EventStatus;
  recurring_event: number | null;
  source_event: number | null;
  duplicated_from_financial_year: number | null;
  status_changed_at: string | null;
  status_changed_by: number | null;
  created_by: number;
  updated_by: number;
  created_at: string;
  updated_at: string;
}

export interface EventHistoryEntry {
  id: number;
  event: number | null;
  event_id_snapshot: number;
  field_name: string;
  old_value: string;
  new_value: string;
  action: "create" | "update" | "delete";
  changed_by: number | null;
  changed_by_email: string;
  change_reason: string;
  created_at: string;
}

export interface NotificationPreferences {
  id: number;
  email_enabled: boolean;
  in_app_enabled: boolean;
  reminder_days_default: number;
  digest_frequency: "realtime" | "daily" | "weekly";
  notify_on_due_soon: boolean;
  notify_on_overdue: boolean;
  notify_on_status_change: boolean;
  quiet_hours_start: string | null;
  quiet_hours_end: string | null;
  created_at: string;
  updated_at: string;
}

export interface InAppNotificationItem {
  id: number;
  notification_type: "event_change" | "scheduler_digest" | "system";
  title: string;
  message: string;
  grouped_key: string;
  batch_count: number;
  is_read: boolean;
  metadata: Record<string, unknown>;
  event: number | null;
  event_title: string;
  created_at: string;
  updated_at: string;
}

export interface RecurringEvent {
  id: number;
  base_event: number;
  base_event_title: string;
  recurrence_type: "daily" | "weekly" | "monthly";
  interval: number;
  end_date: string;
  generated_instances_count: number;
  created_at: string;
  updated_at: string;
}

export interface SavedView {
  id: number;
  name: string;
  filters: Record<string, unknown>;
  created_at: string;
}

export interface WebhookSubscription {
  id: number;
  name: string;
  target_url: string;
  event_types: string[];
  secret: string;
  is_active: boolean;
  last_tested_at: string | null;
  last_delivery_at: string | null;
  last_status_code: number | null;
  last_error: string;
  created_at: string;
  updated_at: string;
}

export interface SelectOption {
  label: string;
  value: string | number;
}
