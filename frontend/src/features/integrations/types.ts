export interface IntegrationSettings {
  ics_token: string;
  ics_url: string;
  microsoft_connected: boolean;
  microsoft_account_email: string;
  microsoft_token_expires_at: string | null;
  has_microsoft_access_token: boolean;
  has_microsoft_refresh_token: boolean;
  teams_notifications_enabled: boolean;
  teams_webhook_url: string;
  updated_at: string;
}
