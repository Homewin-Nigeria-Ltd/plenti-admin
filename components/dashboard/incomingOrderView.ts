import type { Order } from "@/types/OrderTypes";
import type { WarehouseApi } from "@/types/InventoryTypes";
import { format } from "date-fns";

export type IncomingStockTone = "in" | "low" | "out";

export type IncomingOrderItemView = {
  id: string;
  name: string;
  image?: string;
  stockLabel: string;
  stockTone: IncomingStockTone;
  qty: number;
  price: number;
};

export type IncomingWarehouseOption = {
  id: string;
  name: string;
  hint?: string;
};

export type IncomingOrderDetail = {
  id: number | null;
  orderNumber: string;
  placedLabel: string;
  waitingLabel: string;
  isNew: boolean;
  customerName: string;
  customerInitial: string;
  customerColor: string;
  customerAvatar?: string;
  phone: string;
  orderCountLabel?: string;
  address: string;
  distanceLabel?: string;
  paid: boolean;
  paymentLabel: string;
  warehouseName: string;
  warehouseId: string;
  items: IncomingOrderItemView[];
  subtotal: number;
  deliveryFee: number;
  deliveryNote?: string;
  total: number;
  warehouses: IncomingWarehouseOption[];
};

export const DECLINE_REASONS = [
  { id: "out_of_stock", label: "An item is out of stock" },
  { id: "cannot_deliver", label: "We can't deliver to this address" },
  { id: "payment_concern", label: "Payment or fraud concern" },
  { id: "customer_requested", label: "Customer asked to cancel" },
  { id: "other", label: "Something else" },
] as const;

export type DeclineReason = (typeof DECLINE_REASONS)[number]["id"];

const AVATAR_COLORS = ["#F79009", "#EE46BC", "#2F5BDB", "#12B76A"];

function orderCountLabel(total?: number) {
  if (total == null || total <= 0) return undefined;
  const value = Math.max(1, total);
  const mod10 = value % 10;
  const mod100 = value % 100;
  const suffix =
    mod10 === 1 && mod100 !== 11
      ? "st"
      : mod10 === 2 && mod100 !== 12
        ? "nd"
        : mod10 === 3 && mod100 !== 13
          ? "rd"
          : "th";
  return `${value}${suffix} order`;
}

function paymentMethodLabel(method?: string | null) {
  const value = (method || "").toLowerCase();
  if (value.includes("wallet")) return "Plenti wallet";
  if (value.includes("paystack")) return "Paystack";
  if (value.includes("monnify")) return "Monnify";
  if (value.includes("transfer") || value.includes("bank")) return "Transfer";
  if (value.includes("card")) return "Card";
  return method || "Card";
}

export function buildIncomingDetail(
  order: Order,
  warehouses: WarehouseApi[],
  color: string = AVATAR_COLORS[0],
): IncomingOrderDetail {
  const created = new Date(order.created_at);
  const waitMs = Date.now() - created.getTime();
  const waitMin = Math.max(1, Math.round(waitMs / 60000));
  const paid = (order.payment_status || "").toLowerCase().includes("paid")
    || (order.payment_status || "").toLowerCase().includes("success");
  const shipment =
    order.shipments?.find((row) => row.pickup_address || row.warehouse_id) ??
    order.shipments?.[0];
  const shipmentWarehouse = warehouses.find(
    (warehouse) => warehouse.id === shipment?.warehouse_id,
  );
  const warehouseName =
    shipment?.pickup_address ||
    shipmentWarehouse?.name ||
    order.kwik_pickup_warehouse?.name ||
    warehouses[0]?.name ||
    "-";
  const items = (order.items ?? []).map((item, index) => {
    return {
      id: String(item.id ?? index),
      name: item.product_name || item.product?.name || "-",
      image: item.product?.image_url || item.product?.image_urls?.[0],
      stockLabel: "",
      stockTone: "in" as IncomingStockTone,
      qty: item.quantity,
      price: Number(item.price) || 0,
    };
  });
  const subtotal = Number(order.subtotal) || items.reduce((sum, item) => sum + item.price * item.qty, 0);
  const deliveryFee = Number(order.shipping_fee ?? order.shippingFee ?? 0);
  const warehouseOptions =
    warehouses.length > 0
      ? warehouses.map((warehouse, index) => ({
          id: String(warehouse.id),
          name: warehouse.name,
          hint: index === 0 ? "nearest, has every item" : undefined,
        }))
      : [];

  return {
    id: order.id,
    orderNumber: order.order_number,
    placedLabel: `Placed ${order.order_time || format(created, "h:mm a")}`,
    waitingLabel: `waiting ${waitMin} min`,
    isNew: waitMs < 15 * 60 * 1000,
    customerName: order.user?.name || "Customer",
    customerInitial: order.user?.name?.[0] || "U",
    customerColor: color,
    customerAvatar: order.user?.avatar || order.user?.avatar_url || undefined,
    phone: order.phone_number || order.user?.phone || "-",
    orderCountLabel: orderCountLabel(order.user?.total_orders),
    address: order.shipping_address || "-",
    distanceLabel: undefined,
    paid,
    paymentLabel: paid
      ? `Paid · ${paymentMethodLabel(order.payment_method)}`
      : "Pay on delivery",
    warehouseName,
    warehouseId: String(
      shipment?.warehouse_id ||
        order.kwik_pickup_warehouse_id ||
        warehouses[0]?.id ||
        "current",
    ),
    items,
    subtotal,
    deliveryFee,
    deliveryNote: undefined,
    total: Number(order.total) || subtotal + deliveryFee,
    warehouses: warehouseOptions,
  };
}

export function defaultDeclineMessage(detail: IncomingOrderDetail) {
  const item = detail.items[detail.items.length - 1]?.name || "item";
  return `Sorry, the ${item} sold out in ${detail.warehouseName}. We'll restock by Friday and send you a discount code.`;
}
