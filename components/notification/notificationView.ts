import { formatDistanceToNowStrict, format, isValid, parseISO } from "date-fns";
import type {
  Campaign,
  NotificationApiEntry,
  NotificationTemplate,
} from "@/types/NotificationTypes";

export type NotificationTabId =
  | "template"
  | "campaign"
  | "quick-send"
  | "audit";

export const NOTIFICATION_TABS: { id: NotificationTabId; label: string }[] = [
  { id: "template", label: "Template" },
  { id: "campaign", label: "Campaign" },
  { id: "quick-send", label: "Quick Send" },
  { id: "audit", label: "Audit Log" },
];

export const TEMPLATE_CATEGORY_FILTERS = [
  { id: "all", label: "All" },
  { id: "orders", label: "Orders" },
  { id: "payments", label: "Payments" },
  { id: "riders", label: "Riders" },
  { id: "sales", label: "Sales reps" },
  { id: "marketing", label: "Marketing" },
] as const;

export type TemplateCategoryId =
  (typeof TEMPLATE_CATEGORY_FILTERS)[number]["id"];

export const CHANNEL_OPTIONS = [
  { id: "push", label: "Push" },
  { id: "sms", label: "SMS" },
  { id: "email", label: "Email" },
  { id: "whatsapp", label: "WhatsApp" },
] as const;

const TRIGGER_CATEGORY_MAP: Record<string, TemplateCategoryId> = {
  order_placed: "orders",
  rider_assigned: "orders",
  out_for_delivery: "orders",
  order_delivered: "orders",
  order_declined: "orders",
  payment_confirmed: "payments",
  refund_processed: "payments",
  cart_abandoned: "marketing",
  target_assigned: "sales",
  withdrawal_approved: "sales",
  rider_payout: "riders",
};

/** Map template trigger/type into category filters */
export function templateCategory(template: NotificationTemplate): TemplateCategoryId {
  if (template.trigger && TRIGGER_CATEGORY_MAP[template.trigger]) {
    return TRIGGER_CATEGORY_MAP[template.trigger];
  }
  const key =
    `${template.trigger || ""} ${template.type} ${template.name} ${template.key ?? ""}`.toLowerCase();
  if (key.includes("payment") || key.includes("refund")) return "payments";
  if (key.includes("rider")) return "riders";
  if (key.includes("sales") || key.includes("target") || key.includes("withdrawal")) {
    return "sales";
  }
  if (key.includes("market") || key.includes("cart") || template.type === "promotional") {
    return "marketing";
  }
  if (
    key.includes("order") ||
    key.includes("deliver") ||
    template.type === "transactional" ||
    template.type === "alert"
  ) {
    return "orders";
  }
  return "all";
}

export function formatRelativeEdited(iso: string | null | undefined): string {
  if (!iso) return "Never sent";
  const date = parseISO(iso);
  if (!isValid(date)) return "Never sent";
  return `${formatDistanceToNowStrict(date)} ago`;
}

export function formatCampaignWhen(campaign: Campaign): string {
  if (campaign.when_label) return campaign.when_label;
  if (campaign.recurrence_label) return campaign.recurrence_label;
  if (campaign.status?.toLowerCase() === "repeating") return "Repeating";
  if (campaign.scheduled_at) {
    const date =
      typeof campaign.scheduled_at === "string"
        ? parseISO(campaign.scheduled_at)
        : new Date(campaign.scheduled_at);
    if (isValid(date)) {
      const prefix =
        campaign.status?.toLowerCase() === "sent" ? "Sent" : "Scheduled";
      return `${prefix} ${format(date, "d MMM, h:mm a")}`;
    }
  }
  if (campaign.sent_at) {
    const sent = parseISO(campaign.sent_at);
    if (isValid(sent)) return `Sent ${format(sent, "d MMM, h:mm a")}`;
  }
  if (campaign.created_at) {
    const created =
      campaign.created_at instanceof Date
        ? campaign.created_at
        : parseISO(String(campaign.created_at));
    if (isValid(created) && campaign.status?.toLowerCase() === "sent") {
      return `Sent ${format(created, "d MMM, h:mm a")}`;
    }
  }
  return campaign.status || "-";
}

export function formatNaira(value: number | string | null | undefined): string {
  if (value == null || value === "") return "-";
  const amount = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(amount)) return String(value);
  if (amount >= 1_000_000) {
    return `₦${(amount / 1_000_000).toFixed(1)}M`;
  }
  return `₦${amount.toLocaleString()}`;
}

export function campaignChannels(campaign: Campaign): string[] {
  if (Array.isArray(campaign.channels) && campaign.channels.length) {
    return campaign.channels;
  }
  return campaign.channel ? [campaign.channel] : [];
}

export function channelLabel(channel: string): string {
  const key = channel.toLowerCase().replace(/_/g, " ");
  if (key === "in app" || key === "in-app") return "Push";
  if (key === "whatsapp") return "WhatsApp";
  return key.charAt(0).toUpperCase() + key.slice(1);
}

export function statusTone(
  status: string,
): "success" | "warning" | "info" | "danger" | "neutral" {
  const s = status.toLowerCase();
  if (s.includes("active") || s.includes("sent") || s.includes("delivered")) {
    return "success";
  }
  if (s.includes("draft") || s.includes("pending")) return "warning";
  if (s.includes("repeat") || s.includes("opened") || s.includes("scheduled")) {
    return "info";
  }
  if (s.includes("fail")) return "danger";
  return "neutral";
}

/** UI-only helpers until dedicated notification APIs exist */
export const NOTIFICATION_DESIGN_DEFAULTS = {
  campaignKpis: {
    sent_label: "Sent this month",
    delivered_breakdown: "SMS / push mix from stats",
    orders_subtitle: "Within 3 days of sending",
  },
  templateTriggers: {
    transactional: "Triggered by system events",
    promotional: "Used in marketing campaigns",
    alert: "Sent for operational alerts",
    system: "System notification",
  } as Record<string, string>,
  /** Event-style triggers for New template — mapped to template `type` on save */
  sendWhenTriggers: [
    { value: "order_accepted", label: "Admin accepts an order", type: "transactional" },
    { value: "rider_assigned", label: "Rider accepts the broadcast", type: "transactional" },
    { value: "out_for_delivery", label: "Order marked In Transit", type: "transactional" },
    { value: "delivered", label: "Rider confirms the code", type: "transactional" },
    { value: "order_declined", label: "Order is declined", type: "alert" },
    { value: "refund_approved", label: "Finance approves a refund", type: "transactional" },
    { value: "rider_broadcast", label: "New broadcast for riders", type: "alert" },
    { value: "sales_target", label: "Sales rep passes 100% of target", type: "promotional" },
  ] as const,
  quietHoursHoldLabel: "Hold messages between 9 PM and 7 AM.",
  quietHoursLabel: "Quiet hours are on, so nothing goes out between 9 PM and 7 AM.",
  templateVariableChips: ["first name", "product", "warehouse", "cart total"],
  variableChips: [
    "first name",
    "order number",
    "product",
    "warehouse",
    "rider name",
    "cart total",
  ],
  openScreens: [
    { value: "home", label: "Home" },
    { value: "orders", label: "Orders" },
    { value: "order_detail", label: "Order detail" },
    { value: "wallet", label: "Wallet" },
    { value: "support", label: "Support" },
  ],
  audienceSegments: [
    { value: "customers", label: "Customers" },
    { value: "riders", label: "Riders" },
    { value: "sales_reps", label: "Sales reps" },
    { value: "vendors", label: "Vendors" },
  ],
  audienceConditions: [
    {
      id: "city",
      label: "Live in",
      values: [] as { value: string; label: string }[],
    },
    {
      id: "last_ordered",
      label: "Last ordered",
      values: [
        { value: "more than 7 days ago", label: "more than 7 days ago" },
        { value: "more than 30 days ago", label: "more than 30 days ago" },
        { value: "more than 60 days ago", label: "more than 60 days ago" },
        { value: "never", label: "never" },
      ],
    },
    {
      id: "allow_marketing",
      label: "Allow marketing",
      values: [
        { value: "Yes", label: "Yes" },
        { value: "No", label: "No" },
      ],
    },
    {
      id: "has_app",
      label: "Has the app",
      values: [
        { value: "Yes", label: "Yes" },
        { value: "No", label: "No" },
      ],
    },
  ],
  auditEmptyHint: "No delivery events found for this filter.",
  quickSendHistoryEmptyHint: "No recent quick sends yet.",
};

export function mapAuditLogEntry(entry: {
  id: number | string;
  channel?: string;
  channel_label?: string | null;
  recipient?: string | null;
  title: string;
  subtitle?: string | null;
  status: string;
  status_label?: string | null;
  time_label?: string | null;
  occurred_at?: string | null;
  sent_at?: string | null;
  sent_by?: string | null;
  by?: string | null;
  delivered_count?: number | null;
  total_count?: number | null;
  delivered_label?: string | null;
}) {
  const time =
    entry.time_label ||
    (entry.occurred_at || entry.sent_at
      ? (() => {
          const date = parseISO(entry.occurred_at || entry.sent_at || "");
          return isValid(date) ? format(date, "h:mm a") : "-";
        })()
      : "-");
  const delivered =
    entry.delivered_label ||
    (typeof entry.delivered_count === "number" &&
    typeof entry.total_count === "number"
      ? `${entry.delivered_count} of ${entry.total_count}`
      : "-");
  return {
    id: entry.id,
    time,
    title: entry.title,
    subtitle: entry.subtitle || entry.recipient || "",
    by: entry.sent_by || entry.by || "System",
    channel: entry.channel_label || channelLabel(entry.channel || "push"),
    deliveredLabel: delivered,
    status:
      entry.status_label ||
      (entry.status
        ? entry.status.charAt(0).toUpperCase() + entry.status.slice(1)
        : "-"),
  };
}

/** @deprecated inbox stand-in — prefer mapAuditLogEntry */
export function mapAuditRow(entry: NotificationApiEntry) {
  const delivered = entry.delivered_at ? 1 : 0;
  const total = 1;
  let status = "Delivered";
  if (entry.opened_at) status = "Opened";
  else if (!entry.delivered_at) status = "Failed";
  return {
    id: entry.id,
    time: entry.display_time || entry.relative_time || formatRelativeEdited(entry.created_at),
    title: entry.title,
    subtitle: entry.message,
    by: "System",
    channel: channelLabel(entry.channel || "push"),
    deliveredLabel: `${delivered} of ${total}`,
    status,
  };
}
