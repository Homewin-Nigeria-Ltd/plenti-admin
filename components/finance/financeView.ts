import { cn } from "@/lib/utils";

export function filterChipClass(active: boolean) {
  return cn(
    "h-8 rounded-lg border px-3 text-[13px] font-medium",
    active
      ? "border-transparent bg-[#F2F4F7] text-[#101828]"
      : "border-[#EAECF0] bg-white text-[#667085]",
  );
}

export function currentMonthLabel(): string {
  return new Date().toLocaleDateString("en-GB", { month: "long" });
}

export function relativeAgo(iso?: string | null): string {
  if (!iso) return "-";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const diffMs = Date.now() - date.getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} day${days === 1 ? "" : "s"} ago`;
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

export function padCode(prefix: string, id: number | string): string {
  const n = String(id).replace(/\D/g, "") || String(id);
  return `${prefix}-${n.padStart(4, "0")}`;
}

export function refundStatusMeta(
  status: string,
  statusLabel?: string | null,
): {
  key: string;
  label: string;
  className: string;
  dot: string;
} {
  const raw = (status || "").trim().toLowerCase();
  const labelFromApi =
    typeof statusLabel === "string" && statusLabel.trim()
      ? statusLabel.trim()
      : null;

  if (raw.includes("reject") || raw === "rejected") {
    return {
      key: "rejected",
      label: labelFromApi ?? "Rejected",
      className: "text-[#B42318]",
      dot: "bg-[#F04438]",
    };
  }
  if (raw.includes("plan")) {
    return {
      key: "plan",
      label: labelFromApi ?? "Needs plan change",
      className: "text-[#B42318]",
      dot: "bg-[#F04438]",
    };
  }
  if (
    raw === "paid" ||
    raw === "processed" ||
    raw === "completed" ||
    raw.includes("paid")
  ) {
    return {
      key: "paid",
      label: labelFromApi ?? "Paid",
      className: "text-[#027A48]",
      dot: "bg-[#12B76A]",
    };
  }
  if (
    raw === "approved" ||
    raw === "awaiting_processing" ||
    raw === "awaiting-processing"
  ) {
    return {
      key: "approved",
      label: labelFromApi ?? "Approved",
      className: "text-[#027A48]",
      dot: "bg-[#12B76A]",
    };
  }
  if (
    raw === "waiting_for_approval" ||
    raw === "awaiting_approval" ||
    raw === "awaiting-approval" ||
    raw.includes("pending") ||
    raw.includes("waiting")
  ) {
    return {
      key: "waiting",
      label: labelFromApi ?? "Waiting for approval",
      className: "text-[#B54708]",
      dot: "bg-[#F79009]",
    };
  }
  return {
    key: "waiting",
    label: labelFromApi ?? "Waiting for approval",
    className: "text-[#B54708]",
    dot: "bg-[#F79009]",
  };
}

export function settlementStatusMeta(status: string): {
  key: string;
  label: string;
  className: string;
  dot: string;
} {
  const raw = status.toLowerCase();
  if (raw.includes("fail") || raw.includes("reject")) {
    return { key: "failed", label: "Failed", className: "text-[#B42318]", dot: "bg-[#F04438]" };
  }
  if (raw.includes("hold") || raw.includes("suspend")) {
    return { key: "hold", label: "On hold", className: "text-[#B54708]", dot: "bg-[#F79009]" };
  }
  if (raw.includes("process") || raw.includes("settled") || raw.includes("paid") || raw.includes("approv")) {
    return { key: "processed", label: "Processed", className: "text-[#027A48]", dot: "bg-[#12B76A]" };
  }
  return { key: "pending", label: "Pending", className: "text-primary", dot: "bg-primary" };
}

export function payLaterStatusMeta(status: string): {
  key: string;
  label: string;
  className: string;
} {
  const raw = status.toLowerCase();
  if (raw.includes("mismatch") || raw.includes("invoice") || raw.includes("don")) {
    return { key: "mismatch", label: "Doesn't match", className: "text-[#B42318]" };
  }
  if (raw.includes("bank") || raw.includes("account")) {
    return { key: "bank", label: "Bank account doesn't match", className: "text-[#B42318]" };
  }
  if (raw.includes("hold") || raw.includes("refund")) {
    return { key: "hold", label: "Held · refund open", className: "text-[#B54708]" };
  }
  if (raw.includes("schedul") || raw.includes("pending")) {
    return { key: "scheduled", label: "Scheduled Friday", className: "text-primary" };
  }
  if (raw.includes("active") || raw.includes("paid") || raw.includes("approv")) {
    return { key: "paid", label: "Paid", className: "text-[#027A48]" };
  }
  return { key: raw || "open", label: status || "-", className: "text-[#344054]" };
}

export const REFUND_REASONS = [
  "Damaged on delivery",
  "Charged twice",
  "Returned item",
  "Order cancelled",
  "Wrong colour",
  "Item not working",
  "Never delivered",
];

export const REJECT_REFUND_REASONS = [
  "Already reversed by the bank",
  "Return window expired",
  "No proof of damage",
  "Duplicate request",
];

export function settlementPeriodLabel(): string {
  const end = new Date();
  const start = new Date();
  start.setDate(end.getDate() - 6);
  const fmt = (date: Date) =>
    date.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  return `${fmt(start)} to ${fmt(end)}`;
}

export function last4(value?: string | null): string {
  const digits = (value ?? "").replace(/\D/g, "");
  return digits.slice(-4);
}

export function shortBankName(value?: string | null): string {
  if (!value?.trim()) return "";
  return value.replace(/\s+bank$/i, "").trim();
}

export function accountMask(value?: string | null, fallback = "8131"): string {
  return `··· ${last4(value) || fallback}`;
}

export function formatAmountInput(value: string): string {
  const raw = value.replace(/[^\d.]/g, "");
  if (!raw) return "";
  const [intPart, decPart] = raw.split(".");
  const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return decPart != null ? `${grouped}.${decPart.slice(0, 2)}` : grouped;
}

export function parseAmountInput(value: string): number {
  return Number(value.replace(/,/g, "")) || 0;
}
