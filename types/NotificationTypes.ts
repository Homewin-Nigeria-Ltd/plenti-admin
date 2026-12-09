export type NotificationApiEntry = {
  id: number;
  user_id?: number;
  type: string;
  module?: string;
  title: string;
  message: string;
  action_text?: string | null;
  display_time?: string | null;
  relative_time?: string | null;
  is_read?: boolean;
  read_at: string | null;
  is_important: boolean;
  action_url: string | null;
  data?: {
    order_id?: number;
    rider_id?: number;
    delivery_id?: number;
    order_number?: string;
    [key: string]: unknown;
  } | null;
  icon: string | null;
  channel: string;
  delivered_at: string | null;
  opened_at: string | null;
  campaign_id: number | null;
  created_at: string;
  updated_at: string;
};

export type NotificationsPaginatedData = {
  current_page: number;
  data: NotificationApiEntry[];
  first_page_url: string | null;
  last_page: number;
  last_page_url: string | null;
  next_page_url: string | null;
  prev_page_url: string | null;
  links: {
    url: string | null;
    label: string;
    page: number | null;
    active: boolean;
  }[];
  path: string;
  per_page: number;
  to: number;
  from: number;
  total: number;
};

export type NotificationsResponse = {
  status?: string;
  code?: number;
  message?: string;
  data?: {
    summary?: {
      total?: number;
      unread?: number;
      read?: number;
    };
    tabs?: {
      all?: number;
      unread?: number;
    };
    notifications?: NotificationsPaginatedData;
    // backward compatibility for flatter payloads
    current_page?: number;
    data?: NotificationApiEntry[];
    first_page_url?: string | null;
    last_page?: number;
    last_page_url?: string | null;
    next_page_url?: string | null;
    prev_page_url?: string | null;
    links?: {
      url: string | null;
      label: string;
      page: number | null;
      active: boolean;
    }[];
    path?: string;
    per_page?: number;
    to?: number;
    from?: number;
    total?: number;
  };
  timestamp?: string;
};

export type NotificationModalProps = {
  isOpen: boolean;
  onClose: () => void;
};

export interface NotificationStatsResponse {
  status: string;
  code: number;
  message: string;
  data: NotificationData;
  timestamp: string;
}

export interface NotificationData {
  summary: {
    total_sent: { value: number; comparison: number };
    delivery_rate: { value: number; comparison: number };
    open_rate: { value: number; comparison: number };
    click_rate: { value: number; comparison: number };
  };
  channel_breakdown: {
    channel: "Email" | "In-App" | "SMS";
    sent_count: number;
    delivery_rate: number;
    open_rate: number;
  }[];
  total_notifications: number;
}

export interface NotificationByType {
  admin: number;
  inventory: number;
  stock_transfer: number;
  order: number;
  // If you expect other types in the future, you can add:
  // [key: string]: number;
}

export interface ChannelDelivery {
  channel: string;
  total: number;
  delivered: number;
  opened: number;
  delivery_rate: number;
  open_rate: number;
}

export interface CreateTemplateRequest {
  name: string;
  type: TemplateTypes;
  trigger?: string;
  channel: TemplateChannels;
  channels?: string[];
  title: string;
  message: string;
  channel_contents?: Record<string, unknown>;
  opens_screen?: string;
  quiet_hours_enabled?: boolean;
  variable_definitions?: Record<string, unknown>;
  is_active?: boolean;
}

export type TemplateChannels =
  | "in_app"
  | "sms"
  | "email"
  | "push"
  | "whatsapp";

export type TemplateTypes =
  | "promotional"
  | "transactional"
  | "alert"
  | "system";

export interface NotificationTemplate {
  id: number;
  name: string;
  type: TemplateTypes;
  trigger?: string | null;
  channel: TemplateChannels;
  channels?: string[];
  title: string;
  message: string;
  is_active: boolean;
  opens_screen?: string | null;
  quiet_hours_enabled?: boolean;
  key?: string;
  variables?: string[];
  variable_definitions?: Record<string, unknown> | null;
  usage_count?: number;
  last_used_at?: string | null;
  created_by?: number;
  created_at?: string;
  updated_at?: string;
  deleted_at?: string | null;
}

export type TemplateOptions = {
  triggers: { value: string; label: string; category?: string }[];
  screens: { value: string; label: string }[];
  channels?: string[];
  placeholders?: string[];
  quiet_hours?: {
    start?: string;
    end?: string;
    label?: string;
  };
  /** legacy */
  variables?: { key: string; label: string }[];
};

export type CreateCampaignPayload = {
  name: string;
  subject: string;
  message: string;
  channel: "push" | "email" | "sms" | "whatsapp";
  channels?: string[];
  target_audience: string;
  audience_label?: string;
  notification_template_id: number;
  custom_filters?: Record<string, unknown>;
  scheduled_at?: string | Date;
  recurrence_rule?: string | null;
  recurrence_label?: string | null;
  is_draft?: boolean;
  is_repeating?: boolean;
};

export interface CampaignAudience {
  label?: string;
  target_audience?: string;
  recipients_count?: number;
}

export interface Campaign {
  id: number;
  name: string;
  subject?: string;
  message?: string;
  channel?: string;
  channels?: string[];
  audience?: CampaignAudience | null;
  target_audience?: string;
  audience_label?: string | null;
  notification_template_id?: number;
  custom_filters?: Record<string, unknown>;
  scheduled_at?: string | Date | null;
  sent_at?: string | null;
  when_label?: string | null;
  recurrence_rule?: string | null;
  recurrence_label?: string | null;
  status: string;
  delivered_count?: number;
  recipients_count?: number;
  delivered_pct?: number;
  opened_pct?: number;
  orders_revenue?: number | string | null;
  template?: NotificationTemplate;
  delivery_rate?: number;
  opened_count?: number;
  open_rate?: number;
  clicked_count?: number;
  click_rate?: number;
  failed_count?: number;
  failure_rate?: number;
  created_at?: string | Date;
  orders_attributed?: number | string | null;
}

export type CampaignKpis = {
  sent_this_month?: {
    month?: string;
    messages_count?: number;
    campaigns_count?: number;
  };
  delivered?: {
    rate_pct?: number;
    by_channel?: Record<string, number>;
  };
  opened_or_tapped?: {
    rate_pct?: number;
    previous_month?: string;
    pts_change?: number;
  };
  orders_from_campaigns?: {
    revenue?: number;
    window_days?: number;
  };
  /** legacy/docs shape */
  delivered_rate?: number;
  open_rate?: number;
  scheduled?: number;
};

export type AudienceEstimateRequest = {
  audience: string;
  conditions: { field: string; value: string | number | boolean }[];
};

export type AudienceEstimate = {
  audience: string;
  matched_count: number;
  channel_reach?: {
    push?: number;
    sms?: number;
    email?: number;
    whatsapp?: number;
  };
  /** legacy docs shape */
  push_reachable?: number;
  sms_reachable?: number;
  email_reachable?: number;
};

export type AudienceConditionOption = {
  value: string | number | boolean;
  label: string;
};

export type AudienceConditionDef = {
  field: string;
  label: string;
  value_type?: "select" | "number" | "boolean" | string;
  options?: AudienceConditionOption[];
};

export type AudienceOptions = {
  audiences: { value: string; label: string }[];
  conditions: AudienceConditionDef[];
  /** legacy shapes */
  categories?: { value: number | string; label: string }[];
  teams?: { value: number | string; label: string }[];
  cities?: string[];
};

export type AuditLogEntry = {
  id: number | string;
  source?: string;
  time_label?: string | null;
  occurred_at?: string | null;
  title: string;
  subtitle?: string | null;
  sent_by?: string | null;
  channels?: string[];
  channel?: string;
  channel_label?: string | null;
  recipient?: string | null;
  status: string;
  status_label?: string | null;
  sent_at?: string | null;
  by?: string | null;
  delivered_count?: number | null;
  total_count?: number | null;
  delivered_label?: string | null;
};

export type QuickSendRecipientUser = {
  id: number;
  name: string;
  avatar_url?: string | null;
  email?: string | null;
  phone?: string | null;
  phone_masked?: string | null;
  role?: string | null;
  role_label?: string | null;
  has_app?: boolean;
};

export type QuickSendGroup = {
  key: string;
  label: string;
  count: number;
};

export type QuickSendSmsPricing = {
  segment_length?: number;
  cost_per_segment_ngn?: number;
};

export type QuickSendRecipientsResult = {
  users: QuickSendRecipientUser[];
  groups: QuickSendGroup[];
  placeholders?: string[];
  sms_pricing?: QuickSendSmsPricing | null;
};

export type QuickSendItem = {
  id: number;
  subject?: string | null;
  title?: string | null;
  message?: string | null;
  recipient_label: string;
  channels: string[];
  recipients_count?: number;
  status: string;
  created_at?: string | null;
  sent_at?: string | null;
};

export type SendNotificationPayload = {
  send_to?: "person" | "group";
  channel: string;
  channels?: string[];
  recipient?: number;
  user_id?: number;
  recipient_ids?: number[];
  group_key?: string;
  group_label?: string;
  message_type?: string;
  subject?: string;
  title: string;
  message: string;
  scheduled_at?: string;
};

/** GET/PUT {{admin_url}}/notifications/settings */
export type NotificationLoginAttemptSettings = {
  email: boolean;
  push: boolean;
  sms: boolean;
};

export type NotificationPushSettings = {
  do_not_notify: boolean;
  all_reminders: boolean;
};

export type NotificationReminderSettings = {
  do_not_notify: boolean;
  important_reminders_only: boolean;
  all_reminders: boolean;
};

export type NotificationPreferenceSettings = {
  login_attempts: NotificationLoginAttemptSettings;
  push_notifications: NotificationPushSettings;
  reminders: NotificationReminderSettings;
};
