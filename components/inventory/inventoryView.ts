import type {
  InventoryItemApi,
  RestockRecommendationItem,
  WarehouseApi,
} from "@/types/InventoryTypes";

export type StockCellTone = "out" | "low" | "ok" | "elsewhere";

export type SupplierRow = {
  id: string;
  name: string;
  phone: string;
  address: string;
  pastDeliveries: number;
  lastDeliveredAt: string | null;
};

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
  return [];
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
  dotClass: string;
} {
  const value = (status || "").toLowerCase();
  if (
    value === "pending" ||
    value === "waiting" ||
    value === "waiting_for_approval" ||
    value === "requested" ||
    value.includes("await")
  ) {
    return {
      label: "Waiting for approval",
      className: "bg-[#FFFAEB] text-[#B54708]",
      dotClass: "bg-[#F79009]",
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
      className: "bg-[#EFF4FF] text-primary",
      dotClass: "bg-primary",
    };
  }
  if (
    value === "completed" ||
    value === "complete" ||
    value === "received"
  ) {
    return {
      label: "Received",
      className: "bg-[#ECFDF3] text-[#027A48]",
      dotClass: "bg-[#12B76A]",
    };
  }
  if (value === "rejected" || value === "cancelled" || value === "declined") {
    return {
      label: "Rejected",
      className: "bg-[#FEF3F2] text-[#B42318]",
      dotClass: "bg-[#F04438]",
    };
  }
  return {
    label: status.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase()) || "-",
    className: "bg-[#F2F4F7] text-[#344054]",
    dotClass: "bg-[#98A2B3]",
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
  if (value === "transfer_in") {
    return {
      label: "Transfer in",
      className: "bg-[#FFFAEB] text-[#B54708]",
      dotClass: "bg-[#F79009]",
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/** Map GET /admin/inventory/reorder-recommendations item → UI row. */
export function normalizeReorderRecommendation(
  raw: unknown,
): RestockRecommendationItem | null {
  if (!isRecord(raw)) return null;
  const productId = Number(raw.product_id ?? raw.id);
  if (!Number.isFinite(productId) || productId <= 0) return null;

  const warehouse = isRecord(raw.warehouse) ? raw.warehouse : null;
  const warehouseId = Number(raw.warehouse_id ?? warehouse?.id);
  let warehouseName: string | null = null;
  if (typeof raw.warehouse_name === "string" && raw.warehouse_name.trim()) {
    warehouseName = raw.warehouse_name.trim();
  } else if (typeof warehouse?.name === "string" && warehouse.name.trim()) {
    warehouseName = warehouse.name.trim();
  }

  const supplierObj = isRecord(raw.supplier) ? raw.supplier : null;
  const supplierName =
    typeof raw.supplier === "string"
      ? raw.supplier
      : typeof supplierObj?.name === "string"
        ? supplierObj.name
        : "Unknown supplier";
  const supplierId = Number(raw.supplier_id ?? supplierObj?.id);

  const qty =
    Number(
      raw.recommended_quantity ??
        raw.recommended_restock_quantity ??
        raw.suggested_qty,
    ) || 0;
  const unitCost = Number(raw.unit_cost ?? raw.unit_price ?? raw.price);
  const estimatedCost = Number(raw.estimated_cost);
  const avgDaily = Number(
    raw.avg_daily_sales ?? raw.daily_velocity,
  );
  const runsOut = Number(
    raw.runs_out_in_days ?? raw.days_until_stockout,
  );
  const sold30 = raw.units_sold_30_days ?? raw.units_sold_30days;
  const urgency =
    typeof raw.urgency === "string"
      ? raw.urgency
      : typeof raw.priority === "string"
        ? raw.priority
        : "medium";

  return {
    type: typeof raw.type === "string" ? raw.type : "recommendation",
    product_id: productId,
    product_name:
      typeof raw.product_name === "string"
        ? raw.product_name
        : typeof raw.name === "string"
          ? raw.name
          : `Product #${productId}`,
    sku: typeof raw.sku === "string" ? raw.sku : null,
    category: typeof raw.category === "string" ? raw.category : "",
    supplier: supplierName,
    current_stock: Number(raw.current_stock ?? raw.stock) || 0,
    daily_velocity: Number.isFinite(avgDaily) ? avgDaily : 0,
    units_sold_30days:
      sold30 == null || sold30 === ""
        ? ""
        : String(sold30),
    days_until_stockout: Number.isFinite(runsOut) ? runsOut : 0,
    predicted_stockout_date:
      typeof raw.predicted_stockout_date === "string"
        ? raw.predicted_stockout_date
        : "",
    recommended_restock_quantity: qty,
    already_requested: Number(raw.already_requested) || 0,
    priority: urgency,
    potential_revenue_loss: Number(raw.potential_revenue_loss) || 0,
    estimated_cost: Number.isFinite(estimatedCost) ? estimatedCost : null,
    reason: typeof raw.reason === "string" ? raw.reason : "",
    status: typeof raw.status === "string" ? raw.status : null,
    urgency: typeof raw.urgency === "string" ? raw.urgency : null,
    reorder_point:
      raw.reorder_point == null ? null : Number(raw.reorder_point),
    warehouse_id:
      Number.isFinite(warehouseId) && warehouseId > 0 ? warehouseId : null,
    warehouse_name: warehouseName,
    supplier_id:
      Number.isFinite(supplierId) && supplierId > 0 ? supplierId : null,
    unit_price: Number.isFinite(unitCost) ? unitCost : null,
    supplier_contact:
      typeof raw.supplier_contact === "string"
        ? raw.supplier_contact
        : typeof supplierObj?.contact_name === "string"
          ? supplierObj.contact_name
          : typeof supplierObj?.contact === "string"
            ? supplierObj.contact
            : null,
    supplier_phone:
      typeof raw.supplier_phone === "string"
        ? raw.supplier_phone
        : typeof supplierObj?.phone === "string"
          ? supplierObj.phone
          : null,
    supplier_lead_days: Number(
      raw.supplier_lead_days ??
        raw.lead_days ??
        supplierObj?.delivery_days,
    ) || null,
    image_url: typeof raw.image_url === "string" ? raw.image_url : null,
  };
}
