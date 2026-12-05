import type { SupportTicketApi, TicketStatusApi } from "@/types/SupportTypes";
import { format, isToday } from "date-fns";

/**
 * UI-only SLA targets. The tickets endpoint does not return a "reply due"
 * time, so it is derived from real timestamps using these targets.
 */
export const FIRST_REPLY_TARGET_MIN = 30;
export const FOLLOW_UP_TARGET_HOURS = 4;

export function isClosedStatus(status: TicketStatusApi | string) {
  return status === "resolved" || status === "closed";
}

const CATEGORY_LABELS: Record<string, string> = {
  general: "General",
  order: "Order",
  payment: "Payment",
  delivery: "Delivery",
  product: "Product",
  account: "Account",
  technical: "Technical",
  other: "Other",
};

export function formatCategory(category: string) {
  const key = (category ?? "").toLowerCase().trim();
  if (CATEGORY_LABELS[key]) return CATEGORY_LABELS[key];
  const text = key.replace(/_/g, " ");
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : "-";
}

export function initials(name?: string | null) {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  return parts
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function parseTime(iso?: string | null): number | null {
  if (!iso) return null;
  const time = new Date(iso).getTime();
  return Number.isFinite(time) ? time : null;
}

/** "9:52 AM" today, "Nov 3, 9:52 AM" otherwise. */
export function formatClock(iso?: string | null) {
  const time = parseTime(iso);
  if (time == null) return "-";
  const date = new Date(time);
  return isToday(date) ? format(date, "h:mm a") : format(date, "MMM d, h:mm a");
}

export function priorityMeta(priority: string): {
  label: string;
  className: string;
} {
  const key = (priority ?? "").toLowerCase();
  if (key === "urgent") {
    return { label: "Urgent", className: "bg-[#FEE4E2] text-[#B42318]" };
  }
  if (key === "high") {
    return { label: "High", className: "bg-[#FEF0C7] text-[#B54708]" };
  }
  if (key === "normal" || key === "medium") {
    return {
      label: key === "normal" ? "Normal" : "Medium",
      className: "bg-[#F2F4F7] text-[#344054]",
    };
  }
  if (key === "low") {
    return { label: "Low", className: "bg-[#F2F4F7] text-[#344054]" };
  }
  return { label: key ? key.charAt(0).toUpperCase() + key.slice(1) : "-", className: "bg-[#F2F4F7] text-[#344054]" };
}

export function userAvatarUrl(
  user?: { avatar?: string | null; avatar_url?: string | null } | null,
) {
  const url = user?.avatar_url ?? user?.avatar;
  return typeof url === "string" && url.trim() ? url.trim() : undefined;
}

export function ticketStatusMeta(ticket: {
  status: TicketStatusApi;
  assigned_admin?: unknown;
  assigned_to?: number | null;
  first_response_at?: string | null;
}): { label: string; className: string; dot: string } {
  const { status } = ticket;
  const unassigned = !ticket.assigned_admin && !ticket.assigned_to;
  // Unassigned open tickets still use the backend status `open`, with a New badge for triage.
  if (status === "open" && unassigned && !ticket.first_response_at) {
    return {
      label: "Open",
      className: "bg-[#FFF6ED] text-[#B54708]",
      dot: "bg-[#F79009]",
    };
  }
  if (status === "open") {
    return {
      label: "Open",
      className: "bg-[#EEF4FF] text-primary",
      dot: "bg-primary",
    };
  }
  if (status === "in_progress") {
    return {
      label: "In progress",
      className: "bg-[#FEF0C7] text-[#B54708]",
      dot: "bg-[#F79009]",
    };
  }
  if (status === "waiting_user") {
    return {
      label: "Waiting user",
      className: "bg-[#F2F4F7] text-[#475467]",
      dot: "bg-[#98A2B3]",
    };
  }
  if (status === "resolved") {
    return {
      label: "Resolved",
      className: "bg-[#ECFDF3] text-[#027A48]",
      dot: "bg-[#12B76A]",
    };
  }
  return {
    label: "Closed",
    className: "bg-[#F2F4F7] text-[#667085]",
    dot: "bg-[#98A2B3]",
  };
}

function spanLabel(totalMinutes: number) {
  if (totalMinutes < 60) return `${Math.max(1, totalMinutes)} min`;
  if (totalMinutes < 60 * 24) {
    const hours = Math.round(totalMinutes / 60);
    return `${hours} hr${hours === 1 ? "" : "s"}`;
  }
  const days = Math.round(totalMinutes / (60 * 24));
  return `${days} day${days === 1 ? "" : "s"}`;
}

export type ReplyDue = {
  label: string;
  tone: "ok" | "soon" | "late" | "muted";
  late: boolean;
};

export function replyDue(
  ticket: Pick<
    SupportTicketApi,
    "status" | "created_at" | "updated_at" | "first_response_at"
  >,
  now: number = Date.now(),
): ReplyDue {
  if (isClosedStatus(ticket.status)) {
    return { label: "-", tone: "muted", late: false };
  }
  if (ticket.status === "waiting_user") {
    return { label: "Paused", tone: "muted", late: false };
  }
  const answered = Boolean(ticket.first_response_at);
  const base = parseTime(answered ? ticket.updated_at : ticket.created_at);
  if (base == null) return { label: "-", tone: "muted", late: false };
  const target = answered
    ? FOLLOW_UP_TARGET_HOURS * 60 * 60_000
    : FIRST_REPLY_TARGET_MIN * 60_000;
  const diffMin = Math.round((base + target - now) / 60_000);
  if (diffMin < 0) {
    return { label: `${spanLabel(-diffMin)} late`, tone: "late", late: true };
  }
  return {
    label: `Due in ${spanLabel(diffMin)}`,
    tone: diffMin < 60 ? "soon" : "ok",
    late: false,
  };
}

export function dueToneClass(tone: ReplyDue["tone"]) {
  if (tone === "late") return "text-[#D92D20] font-medium";
  if (tone === "soon") return "text-[#B54708] font-medium";
  return "text-[#667085]";
}

/** Order reference on a ticket. The API may or may not include it. */
export function ticketOrder(ticket: unknown): {
  label: string;
  id: number | null;
} | null {
  if (typeof ticket !== "object" || ticket === null) return null;
  const record = ticket as Record<string, unknown>;
  const order =
    typeof record.order === "object" && record.order !== null
      ? (record.order as Record<string, unknown>)
      : null;
  const numeric = Number(record.order_id ?? order?.id);
  const id = Number.isFinite(numeric) && numeric > 0 ? numeric : null;
  const number = order?.order_number ?? record.order_number;
  if (typeof number === "string" && number.trim()) {
    return { label: number.trim(), id };
  }
  const rawOrderId = record.order_id;
  if (typeof rawOrderId === "string" && rawOrderId.trim()) {
    return { label: rawOrderId.trim(), id };
  }
  if (id != null) return { label: `#${id}`, id };
  return null;
}

/** Display label for the ticket `channel` (in_app | live_chat | chatbot). */
export function channelLabel(channel?: string | null, fallback = "in app chat") {
  switch ((channel ?? "").toLowerCase()) {
    case "in_app":
      return "in app chat";
    case "live_chat":
      return "live chat";
    case "chatbot":
      return "chatbot";
    default:
      return fallback;
  }
}
