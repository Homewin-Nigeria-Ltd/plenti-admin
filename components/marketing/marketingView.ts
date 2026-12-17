import { cn } from "@/lib/utils";

export function filterChipClass(active: boolean) {
  return cn(
    "h-8 rounded-lg border px-3 text-[13px] font-medium",
    active
      ? "border-transparent bg-[#F2F4F7] text-[#101828]"
      : "border-[#EAECF0] bg-white text-[#667085]",
  );
}

export function relativeUpdated(iso?: string | null): string {
  if (!iso) return "Updated 2 days ago";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Updated 2 days ago";
  const diffMs = Date.now() - date.getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "Updated just now";
  if (mins < 60) return `Updated ${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `Updated ${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "Updated 1 day ago";
  if (days < 30) return `Updated ${days} days ago`;
  return `Updated ${date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
  })}`;
}

export function currentMonthLabel(): string {
  return new Date().toLocaleDateString("en-GB", { month: "long" });
}

export function formatCount(value: number): string {
  return Number(value || 0).toLocaleString("en-US");
}

export function formatTapRate(value: number): string {
  const n = Number(value || 0);
  const label = Number.isInteger(n) ? String(n) : n.toFixed(1).replace(/\.0$/, "");
  return `${label}% tapped`;
}
