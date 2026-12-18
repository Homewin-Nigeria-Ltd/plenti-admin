export const SALES_BORDER = "#E4E6EB";

export const AVATAR_PALETTE = [
  { bg: "#D1FADF", text: "#027A48" },
  { bg: "#FCE7F6", text: "#C11574" },
  { bg: "#CFFAFE", text: "#0E7490" },
  { bg: "#E0E7FF", text: "#3538CD" },
  { bg: "#FEF0C7", text: "#B54708" },
  { bg: "#E9D7FE", text: "#6941C6" },
  { bg: "#FEE4E2", text: "#B42318" },
  { bg: "#D1E9FF", text: "#175CD3" },
] as const;

export function salesInitials(name: string): string {
  const parts = (name || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
}

export function avatarTone(name: string) {
  const str = name || "?";
  let hash = 0;
  for (let i = 0; i < str.length; i += 1) {
    hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
  }
  return AVATAR_PALETTE[hash % AVATAR_PALETTE.length];
}

export function formatNairaCompact(amount: number | null | undefined): string {
  const value = Number(amount);
  if (!Number.isFinite(value)) return "₦0";
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  if (abs >= 1_000_000_000) {
    return `${sign}₦${trimDecimals(abs / 1_000_000_000)}B`;
  }
  if (abs >= 1_000_000) {
    return `${sign}₦${trimDecimals(abs / 1_000_000)}M`;
  }
  return `${sign}₦${Math.round(abs).toLocaleString("en-NG")}`;
}

export function formatNaira(amount: number | null | undefined): string {
  const value = Number(amount);
  if (!Number.isFinite(value)) return "₦0";
  return `₦${Math.round(value).toLocaleString("en-NG")}`;
}

function trimDecimals(n: number): string {
  const rounded = Math.round(n * 100) / 100;
  if (Number.isInteger(rounded)) return String(rounded);
  return rounded.toFixed(2).replace(/0+$/, "").replace(/\.$/, "");
}

export function currentMonthLabel(date = new Date()): string {
  return date.toLocaleDateString("en-GB", { month: "long", year: "numeric" });
}

export function daysLeftInMonth(date = new Date()): number {
  const last = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  return Math.max(0, last - date.getDate());
}

export function monthRange(date = new Date()): { start: string; end: string } {
  const start = new Date(date.getFullYear(), date.getMonth(), 1);
  const end = new Date(date.getFullYear(), date.getMonth() + 1, 0);
  return { start: toIsoDate(start), end: toIsoDate(end) };
}

export function toIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function relativeTime(input?: string | null): string {
  if (!input) return "-";
  const date = new Date(input);
  if (Number.isNaN(date.getTime())) return "-";
  const diffMs = Date.now() - date.getTime();
  if (diffMs < 0) return date.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} hr${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

export function dashWhileLoading(
  loading: boolean,
  value: string | number | null | undefined,
  fallback: string,
): string {
  if (loading) return "-";
  if (value == null || value === "") return fallback;
  return String(value);
}

export function num(value: unknown, fallback = 0): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

export function pickString(...values: unknown[]): string {
  for (const value of values) {
    if (typeof value === "string" && value.trim()) return value.trim();
    if (typeof value === "number" && Number.isFinite(value)) return String(value);
  }
  return "";
}

export type TeamPace = "ahead" | "on_pace" | "behind";

export function paceFromApi(status?: string | null): TeamPace | null {
  const s = (status || "").toLowerCase().replace(/[\s-]+/g, "_");
  if (s === "ahead") return "ahead";
  if (s === "behind") return "behind";
  if (s === "on_pace" || s === "onpace") return "on_pace";
  return null;
}

export function teamPace(
  achieved: number,
  target: number,
  dayOfMonth: number,
  daysInMonth: number,
): { pace: TeamPace; delta: number } {
  const expected = daysInMonth > 0 ? (target * dayOfMonth) / daysInMonth : target;
  const delta = achieved - expected;
  if (delta > target * 0.04) return { pace: "ahead", delta };
  if (delta < -target * 0.04) return { pace: "behind", delta };
  return { pace: "on_pace", delta };
}

export function progressTone(pct: number, pace: TeamPace): string {
  if (pace === "behind" || pct < 60) return "#F79009";
  return "var(--primary)";
}

export type MockRepLink = {
  id: string;
  name: string;
  team: string;
  slug: string;
  clicks: number;
  installs: number;
  signups: number;
  firstOrders: number;
  status: "Active" | "Deactivated";
  market: string;
  created: string;
  referralCode: string;
};

export function downloadBlob(data: BlobPart, filename: string, mime = "application/octet-stream") {
  const blob = data instanceof Blob ? data : new Blob([data], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function unwrapList<T = any>(payload: any): T[] {
  if (Array.isArray(payload)) return payload as T[];
  if (Array.isArray(payload?.data)) return payload.data as T[];
  if (Array.isArray(payload?.data?.data)) return payload.data.data as T[];
  return [];
}

export function unwrapItem<T = any>(payload: any): T | null {
  if (!payload) return null;
  if (payload.data && !Array.isArray(payload.data)) return payload.data as T;
  return payload as T;
}

export function teamNameOf(source: any, fallback: string): string {
  const name =
    pickString(
      source?.team?.name,
      source?.team_name,
      typeof source?.team === "string" ? source.team : "",
      source?.department,
    ) || fallback;
  return name.replace(/ team$/i, "");
}

export function leaderNameOf(source: any, fallback: string): string {
  return (
    pickString(
      source?.leader?.name,
      source?.lead?.name,
      source?.manager?.name,
      source?.led_by,
      source?.leader_name,
    ) || fallback
  );
}

export function membersCountOf(source: any, fallback: number): number {
  if (Array.isArray(source?.members)) return source.members.length;
  return num(source?.members_count ?? source?.reps_count ?? source?.member_count, fallback);
}

export function payToDetails(payTo: any, fallback: {
  bank: string;
  accountName: string;
  last4: string;
}) {
  if (!payTo || typeof payTo !== "object") {
    return {
      bank: fallback.bank,
      accountName: fallback.accountName,
      last4: maskAccount(null, fallback.last4),
      masked: formatAccountMask(null, fallback.last4),
    };
  }
  const accountNumber = pickString(
    payTo.account_number,
    payTo.last4,
    payTo.account_last4,
  );
  return {
    bank: pickString(payTo.bank, payTo.bank_name, payTo.name) || fallback.bank,
    accountName:
      pickString(payTo.account_name, payTo.accountName, payTo.account_holder) ||
      fallback.accountName,
    last4: maskAccount(accountNumber, fallback.last4),
    masked: formatAccountMask(accountNumber, fallback.last4),
  };
}

export function maskAccount(value?: string | null, last4Fallback = ""): string {
  const digits = (value || "").replace(/\D/g, "");
  if (digits.length >= 4) return `***${digits.slice(-4)}`;
  return last4Fallback && last4Fallback !== "-" ? `***${last4Fallback}` : "-";
}

export function formatAccountMask(
  value?: string | null,
  last4Fallback = "",
): string {
  const digits = (value || "").replace(/\D/g, "");
  if (digits.length >= 8) {
    return `${digits.slice(0, 4)} ••• ${digits.slice(-4)}`;
  }
  if (digits.length >= 4) {
    return `•••• ••• ${digits.slice(-4)}`;
  }
  return last4Fallback && last4Fallback !== "-"
    ? `•••• ••• ${last4Fallback}`
    : "-";
}

export function withdrawalCheckLines(checks?: {
  delivered_orders_count?: number;
  since_date?: string;
  since_date_label?: string;
  open_refunds_count?: number;
  in_progress_orders_count?: number;
  pending_commission_amount?: number;
} | null): string[] | null {
  if (!checks) return null;
  const delivered = num(checks.delivered_orders_count);
  const refunds = num(checks.open_refunds_count);
  const inProgress = num(checks.in_progress_orders_count);
  const pending = num(checks.pending_commission_amount);
  const since = checks.since_date_label || checks.since_date || "-";
  return [
    `Commission comes from ${delivered} delivered order${delivered === 1 ? "" : "s"} since ${since}`,
    refunds === 0
      ? "No open refunds on his orders"
      : `${refunds} open refund${refunds === 1 ? "" : "s"} on his orders`,
    `${inProgress} order${inProgress === 1 ? "" : "s"} still in progress. ${formatNaira(pending)} commission is pending and not included`,
  ];
}

export function withdrawalStatusLabel(
  status: string,
  displayStatus?: string | null,
  exceedsBalance?: boolean,
): string {
  if (exceedsBalance) return "More than balance";
  const s = (displayStatus || status || "").toLowerCase();
  if (s === "pending" || s === "waiting") return "Waiting";
  if (s === "approved" || s === "paid" || s === "success") return "Paid";
  if (s === "rejected" || s === "declined") return "Declined";
  if (s.includes("balance")) return "More than balance";
  return status ? status[0].toUpperCase() + status.slice(1) : "Waiting";
}

export function orderStatusTone(status: string): { bg: string; text: string } {
  const s = status.toLowerCase();
  if (s.includes("deliver")) return { bg: "#ECFDF3", text: "#027A48" };
  if (s.includes("transit")) return { bg: "#EEF4FF", text: "#3538CD" };
  if (s.includes("process")) return { bg: "#FFFAEB", text: "#B54708" };
  if (s.includes("cancel") || s.includes("refund")) return { bg: "#FEF3F2", text: "#B42318" };
  return { bg: "#F2F4F7", text: "#344054" };
}

export function pct(achieved: number, target: number): number {
  if (!target) return 0;
  return Math.round((achieved / target) * 100);
}
