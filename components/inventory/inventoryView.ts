import type { InventoryItemApi, WarehouseApi } from "@/types/InventoryTypes";

export type StockCellTone = "out" | "low" | "ok" | "elsewhere";

export const FALLBACK_WAREHOUSES = [
  { id: 1, name: "Abuja North" },
  { id: 2, name: "Port Harcourt" },
  { id: 3, name: "Kano Main" },
] as const;

export type SupplierRow = {
  id: string;
  name: string;
  phone: string;
  address: string;
  pastDeliveries: number;
  lastDeliveredAt: string | null;
};

export const MOCK_SUPPLIER_ROWS: SupplierRow[] = [
  {
    id: "1",
    name: "Tolaram Distribution Ltd",
    phone: "08034127768",
    address: "14 Ikorodu Road, Lagos",
    pastDeliveries: 0,
    lastDeliveredAt: null,
  },
  {
    id: "2",
    name: "Okafor & Sons Trading",
    phone: "07012209145",
    address: "Plot 8, Ogbete Market, Enugu",
    pastDeliveries: 0,
    lastDeliveredAt: null,
  },
  {
    id: "3",
    name: "Sahel Grains Cooperative",
    phone: "08095530021",
    address: "Kano Road, Kaduna",
    pastDeliveries: 0,
    lastDeliveredAt: null,
  },
  {
    id: "4",
    name: "BrightHome Appliances",
    phone: "08167743302",
    address: "27 Aba Road, Port Harcourt",
    pastDeliveries: 0,
    lastDeliveredAt: null,
  },
  {
    id: "5",
    name: "Lagos Mobile Hub",
    phone: "08051186620",
    address: "Computer Village, Ikeja, Lagos",
    pastDeliveries: 0,
    lastDeliveredAt: null,
  },
  {
    id: "6",
    name: "Delta Palm Produce",
    phone: "08123405517",
    address: "Warri, Delta State",
    pastDeliveries: 0,
    lastDeliveredAt: null,
  },
];

export const MOCK_SUPPLIERS = MOCK_SUPPLIER_ROWS.map((row) => ({
  ...row,
  contact: row.name,
  lastOn: row.lastDeliveredAt ?? "-",
}));

export function localNgPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  let local = digits;
  if (local.startsWith("234") && local.length >= 13) {
    local = `0${local.slice(3)}`;
  }
  if (local.length === 11) {
    return `${local.slice(0, 4)} ${local.slice(4, 7)} ${local.slice(7)}`;
  }
  return phone.trim() || "-";
}

export function toSupplierPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("234")) return `+${digits}`;
  if (digits.startsWith("0")) return `+234${digits.slice(1)}`;
  if (digits.length === 10) return `+234${digits}`;
  return `+${digits}`;
}

export function formatSupplierDate(iso: string | null | undefined): string {
  if (!iso) return "-";
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return "-";
  return parsed.toLocaleDateString("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export const TRANSFER_REASONS = [
  "Restock destination",
  "Balancing stock",
  "Customer demand",
  "Damaged or short at destination",
  "Other",
] as const;

export function warehouseColumns(warehouses: WarehouseApi[]) {
  if (warehouses.length > 0) {
    return warehouses.map((w) => ({ id: w.id, name: w.name }));
  }
  return FALLBACK_WAREHOUSES.map((w) => ({ id: w.id, name: w.name }));
}

export function qtyAtWarehouse(
  item: InventoryItemApi,
  warehouseId: number,
  warehouses?: Array<{ id: number }>,
): number {
  const list = item.warehouses_list;
  if (Array.isArray(list) && list.length > 0) {
    const match = list.find((w) => Number(w.id) === Number(warehouseId));
    return Number(match?.quantity) || 0;
  }
  if (warehouses?.[0] && Number(warehouses[0].id) === Number(warehouseId)) {
    return Number(item.stock) || 0;
  }
  return 0;
}

export function stockCellTone(qty: number): StockCellTone {
  if (qty <= 0) return "out";
  if (qty <= 10) return "low";
  return "ok";
}

export function stockCellClass(tone: StockCellTone): string {
  if (tone === "out") return "text-[#B42318] font-semibold";
  if (tone === "low") return "text-[#B54708] font-semibold";
  if (tone === "elsewhere") return "text-[#B42318] font-semibold";
  return "text-[#101828]";
}

export function stockChipClass(tone: StockCellTone): string {
  if (tone === "out") return "border-[#FECDCA] bg-[#FEF3F2] text-[#B42318]";
  if (tone === "low") return "border-[#FEDF89] bg-[#FFFAEB] text-[#B54708]";
  if (tone === "elsewhere") return "border-[#A6F4C5] bg-[#ECFDF3] text-[#027A48]";
  return "border-[#A6F4C5] bg-[#ECFDF3] text-[#027A48]";
}

export function relativeTimeLabel(iso: string | null | undefined): string {
  if (!iso) return "2 hours ago";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "2 hours ago";
  const diffMs = Date.now() - date.getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
  });
}

export function transferStatusLabel(status: string): {
  label: string;
  className: string;
} {
  const value = (status || "").toLowerCase();
  if (
    value === "pending" ||
    value === "waiting" ||
    value === "requested" ||
    value.includes("await")
  ) {
    return {
      label: "Waiting for approval",
      className: "bg-[#FFFAEB] text-[#B54708]",
    };
  }
  if (
    value === "in_transit" ||
    value === "on_the_road" ||
    value === "approved" ||
    value === "dispatched"
  ) {
    return {
      label: "On the road",
      className: "bg-[#EEF4FF] text-[#3538CD]",
    };
  }
  if (
    value === "completed" ||
    value === "complete" ||
    value === "received"
  ) {
    return { label: "Received", className: "bg-[#ECFDF3] text-[#027A48]" };
  }
  if (value === "rejected" || value === "cancelled" || value === "declined") {
    return { label: "Rejected", className: "bg-[#FEF3F2] text-[#B42318]" };
  }
  return {
    label: status.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase()) || "-",
    className: "bg-[#F2F4F7] text-[#344054]",
  };
}

const AVATAR_TONES = [
  "bg-[#DCFAE6] text-[#027A48]",
  "bg-[#F2F4F7] text-[#344054]",
  "bg-[#F4EBFF] text-[#6941C6]",
  "bg-[#FEE4E2] text-[#B42318]",
] as const;

export function avatarTone(name: string): string {
  const seed = name.trim() || "P";
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash + seed.charCodeAt(i) * (i + 1)) % AVATAR_TONES.length;
  }
  return AVATAR_TONES[hash];
}

export function transferCode(id: number, reference?: string | null): string {
  if (reference && reference.trim()) return reference.trim();
  return `TR-${String(id).padStart(4, "0")}`;
}

export function warehouseDisplayName(
  warehouse?: { id?: number; name?: string } | string | null,
  fallback = "-",
): string {
  if (typeof warehouse === "string" && warehouse.trim()) return warehouse.trim();
  if (warehouse && typeof warehouse === "object" && warehouse.name?.trim()) {
    return warehouse.name.trim();
  }
  return fallback;
}

export function naira(amount: number): string {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    minimumFractionDigits: 0,
  }).format(amount);
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "P";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export type MovementTone = {
  label: string;
  className: string;
  dotClass: string;
};

export function movementLabel(actionType: string): MovementTone {
  const value = (actionType || "").toLowerCase();
  if (value === "stock_in" || value === "received" || value === "returned") {
    const label =
      value === "returned" ? "Returned" : value === "received" ? "Received" : "Stock in";
    return {
      label,
      className: "bg-[#ECFDF3] text-[#027A48]",
      dotClass: "bg-[#12B76A]",
    };
  }
  if (value === "sold" || value === "stock_out" || value === "order") {
    return {
      label: "Sold",
      className: "bg-[#EEF4FF] text-[#3538CD]",
      dotClass: "bg-[#6172F3]",
    };
  }
  if (
    value === "stock_transfer" ||
    value === "transfer_out" ||
    value === "transfer_status_update"
  ) {
    return {
      label: value === "transfer_status_update" ? "Transfer" : "Transfer out",
      className: "bg-[#FFFAEB] text-[#B54708]",
      dotClass: "bg-[#F79009]",
    };
  }
  if (value === "adjustment" || value === "adjust") {
    return {
      label: "Adjustment",
      className: "bg-[#FEF0C7] text-[#B54708]",
      dotClass: "bg-[#F79009]",
    };
  }
  if (value === "damaged" || value === "write_off" || value === "write-off") {
    return {
      label: "Damaged",
      className: "bg-[#FEF3F2] text-[#B42318]",
      dotClass: "bg-[#F04438]",
    };
  }
  return {
    label: actionType.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase()) || "Movement",
    className: "bg-[#F2F4F7] text-[#344054]",
    dotClass: "bg-[#98A2B3]",
  };
}

export function formatClock(iso: string | null | undefined): { time: string; day: string } {
  if (!iso) return { time: "—", day: "—" };
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return { time: "—", day: "—" };
  const time = date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const then = new Date(date);
  then.setHours(0, 0, 0, 0);
  const diffDays = Math.round((start.getTime() - then.getTime()) / 86400000);
  const day =
    diffDays === 0
      ? "Today"
      : diffDays === 1
        ? "Yesterday"
        : date.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  return { time, day };
}

export const REJECT_TRANSFER_REASONS = [
  "Destination still needs this stock",
  "Sent from a closer warehouse",
  "Quantities are wrong",
  "Something else",
] as const;
