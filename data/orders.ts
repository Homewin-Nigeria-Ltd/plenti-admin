export const ORDERS_API = {
  getOrders: "/api/admin/orders",
  getIncoming: "/api/admin/orders/incoming",
  incomingCount: "/api/admin/orders/incoming/count",
  acceptAll: "/api/admin/orders/accept-all",
  exportOrders: "/api/admin/orders/export",
  getOrder: "/api/admin/orders",
  deleteOrder: "/api/admin/orders",
  getStatistics: "/api/admin/orders/statistics",
  markInTransit: "/api/admin/orders",
  issueRefund: "/api/admin/orders",
  assignRider: "/api/admin/plenti/orders",
  getRiders: "/api/admin/riders",
  kwikPickupLocations: "/api/admin/kwik/pickup-locations",
} as const;

export function orderRiderLocationPath(orderId: number | string): string {
  return `${ORDERS_API.getOrders}/${orderId}/rider-location`;
}

export function orderStatusUpdatePath(orderId: number | string): string {
  return `${ORDERS_API.getOrders}/${orderId}/status`;
}

export function orderAcceptPath(orderId: number | string): string {
  return `${ORDERS_API.getOrders}/${orderId}/accept`;
}

export function orderAcceptAllPath(): string {
  return ORDERS_API.acceptAll;
}

export function orderDeclinePath(orderId: number | string): string {
  return `${ORDERS_API.getOrders}/${orderId}/decline`;
}

export function orderKwikPickupWarehousePath(orderId: number | string): string {
  return `${ORDERS_API.getOrders}/${orderId}/kwik-pickup-warehouse`;
}

export function orderSwitchToKwikPath(orderId: number | string): string {
  return `/api/admin/kwik/orders/${orderId}/switch-to-kwik`;
}

export function orderSwitchToSendboxPath(orderId: number | string): string {
  return `/api/admin/sendbox/orders/${orderId}/switch-to-sendbox`;
}

export function orderSwitchToPlentiPath(orderId: number | string): string {
  return `/api/admin/plenti/orders/${orderId}/create`;
}

export function orderAssignmentReassignPath(
  deliveryId: number | string,
): string {
  return `/api/admin/rider-management/order-assignments/${deliveryId}/reassign`;
}

export function plentiDeliveryBroadcastPath(
  deliveryId: number | string,
): string {
  return `/api/admin/plenti/deliveries/${deliveryId}/broadcast`;
}

/*
export const mockOrders = [
  {
    date: "Apr 12, 2023 | 09:32AM",
    id: 1,
    firstName: "Muhammad",
    lastName: "Lawan",
    customerEmail: "thekdfisher@email.com",
    value: 2300,
    qty: 30,
    status: "SUCCESSFUL",
  },
  {
    date: "Apr 12, 2023 | 09:32AM",
    id: "#0001",
    customerName: "Minabo Dokubo",
    customerEmail: "thekdfisher@email.com",
    value: 2300,
    qty: 1,
    status: "Processing",
  },
  {
    date: "Apr 12, 2023 | 09:32AM",
    id: "#0001",
    customerName: "Minabo Dokubo",
    customerEmail: "thekdfisher@email.com",
    value: 2300,
    qty: 2,
    status: "Cancelled",
  },
  {
    date: "Apr 12, 2023 | 09:32AM",
    id: "#0001",
    customerName: "Obinna Okafor",
    customerEmail: "thekdfisher@email.com",
    value: 2300,
    qty: 2,
    status: "Processing",
  },
  {
    date: "Apr 12, 2023 | 09:32AM",
    id: "#0001",
    customerName: "Chijioke Eze",
    customerEmail: "thekdfisher@email.com",
    value: 2300,
    qty: 1,
    status: "Successful",
  },
  {
    date: "Apr 12, 2023 | 09:32AM",
    id: "#0001",
    customerName: "Piraye Idamiebi",
    customerEmail: "thekdfisher@email.com",
    value: 2300,
    qty: 2,
    status: "Pending",
  },
  {
    date: "Apr 12, 2023 | 09:32AM",
    id: "#0001",
    customerName: "Perebuowei Ziworitin",
    customerEmail: "thekdfisher@email.com",
    value: 2300,
    qty: 4,
    status: "Successful",
  },
  {
    date: "Apr 12, 2023 | 09:32AM",
    id: "#0001",
    customerName: "Ummi Zubairu",
    customerEmail: "thekdfisher@email.com",
    value: 2300,
    qty: 2,
    status: "Pending",
  },
  {
    date: "Apr 12, 2023 | 09:32AM",
    id: "#0001",
    customerName: "Tobiloba Olanrewaju",
    customerEmail: "thekdfisher@email.com",
    value: 2300,
    qty: 4,
    status: "Successful",
  },
  {
    date: "Apr 12, 2023 | 09:32AM",
    id: "#0001",
    customerName: "Timothy Zubairu",
    customerEmail: "thekdfisher@email.com",
    value: 2300,
    qty: 2,
    status: "Pending",
  },
];
*/

import type { OrderStat } from "@/types/OrderTypes";

export const orderStats: OrderStat[] = [
  { title: "Pending Orders", value: 45823, changePercent: 10, increased: true },
  {
    title: "Processing Orders",
    value: 45823,
    changePercent: 10,
    increased: true,
  },
  {
    title: "In Transit Orders",
    value: 45823,
    changePercent: 10,
    increased: true,
  },
  {
    title: "Delivered Orders",
    value: 45823,
    changePercent: 10,
    increased: true,
  },
  {
    title: "Canceled Orders",
    value: 45823,
    changePercent: 10,
    increased: false,
  },
];
