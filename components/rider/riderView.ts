import type { AdminRider, RiderSummary, RiderTabCounts } from "@/types/RiderTypes";

export function isApiOk(data: { status?: unknown; success?: unknown } | undefined): boolean {
  if (!data) return false;
  if (data.success === true) return true;
  if (data.status === true || data.status === "success") return true;
  return false;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function formatNgPhone(value?: string | null): string {
  if (!value) return "-";
  const digits = value.replace(/\D/g, "");
  let local = digits;
  if (local.startsWith("234")) local = `0${local.slice(3)}`;
  if (local.length === 11 && local.startsWith("0")) {
    return `${local.slice(0, 4)} ${local.slice(4, 7)} ${local.slice(7)}`;
  }
  return value;
}

export function riderInitials(name: string): string {
  const parts = (name || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "R";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
}

const AVATAR_PALETTE = [
  { bg: "#D1FADF", text: "#027A48" },
  { bg: "#FCE7F6", text: "#C11574" },
  { bg: "#CFFAFE", text: "#0E7490" },
  { bg: "#E0E7FF", text: "#3538CD" },
  { bg: "#FEF0C7", text: "#B54708" },
  { bg: "#E9D7FE", text: "#6941C6" },
  { bg: "#FEE4E2", text: "#B42318" },
  { bg: "#D1E9FF", text: "#175CD3" },
] as const;

export function riderAvatarTone(name: string) {
  let hash = 0;
  for (let i = 0; i < (name || "?").length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return AVATAR_PALETTE[hash % AVATAR_PALETTE.length];
}

export function liveStatusTone(status?: string | null): {
  dot: string;
  text: string;
} {
  const raw = (status ?? "").toLowerCase();
  if (raw.includes("free")) return { dot: "bg-[#12B76A]", text: "text-[#027A48]" };
  if (raw.includes("offline") || raw.includes("suspend")) {
    return { dot: "bg-[#98A2B3]", text: "text-[#667085]" };
  }
  if (raw.includes("heading") || raw.includes("warehouse")) {
    return { dot: "bg-[#F79009]", text: "text-[#B54708]" };
  }
  return { dot: "bg-[#2E90FA]", text: "text-[#175CD3]" };
}

export function onboardingStageTone(stage?: string | null): {
  dot: string;
  text: string;
} {
  const raw = (stage ?? "").toLowerCase();
  if (raw.includes("ready")) return { dot: "bg-[#12B76A]", text: "text-[#027A48]" };
  if (raw.includes("document")) return { dot: "bg-[#F79009]", text: "text-[#B54708]" };
  return { dot: "bg-[#2E90FA]", text: "text-[#175CD3]" };
}

export function broadcastStatusTone(status?: string | null, warning?: boolean): {
  dot: string;
  text: string;
  row: string;
} {
  const raw = (status ?? "").toLowerCase();
  if (warning || raw.includes("no_rider") || raw.includes("no free")) {
    return { dot: "bg-[#F04438]", text: "text-[#B42318]", row: "bg-[#FEF3F2]" };
  }
  if (raw.includes("picked") || raw.includes("accepted")) {
    return { dot: "bg-[#12B76A]", text: "text-[#027A48]", row: "" };
  }
  return { dot: "bg-[#2E90FA]", text: "text-[#175CD3]", row: "" };
}

export function formatNaira(amount: number | null | undefined): string {
  const value = Number(amount);
  if (!Number.isFinite(value)) return "₦0";
  return `₦${Math.round(value).toLocaleString("en-NG")}`;
}

export function formatSummaryLine(summary: RiderSummary | null): string {
  if (!summary) return "-";
  return `${summary.total} riders · ${summary.free} free · ${summary.on_delivery} on delivery · ${summary.offline} offline`;
}

export function formatCount(value: number | null | undefined): string {
  if (value == null) return "-";
  return String(value);
}

export const MOCK_WAREHOUSES = [
  { id: 1, name: "Abuja North" },
  { id: 2, name: "Port Harcourt" },
  { id: 3, name: "Kano Main" },
];

export const MOCK_VEHICLES = [
  { value: "motorbike", label: "Motorbike", hint: "Up to 40 kg" },
  { value: "tricycle", label: "Tricycle", hint: "Up to 300 kg" },
  { value: "van", label: "Van", hint: "Up to 1 tonne" },
];

export const EMPTY_SUMMARY: RiderSummary = {
  total: 0,
  free: 0,
  on_delivery: 0,
  offline: 0,
};

export const EMPTY_TAB_COUNTS: RiderTabCounts = {
  all_riders: 0,
  onboarding: 0,
  order_assignments: 0,
  chat_unread: 0,
};

export function riderPhone(rider: AdminRider): string {
  return formatNgPhone(rider.phone_number || rider.phone);
}

export function vehicleLine(rider: AdminRider): string {
  const type = rider.vehicle_label || rider.vehicle_type || "-";
  const plate = rider.vehicle_plate_number?.trim();
  return plate ? `${type} · ${plate}` : String(type);
}
