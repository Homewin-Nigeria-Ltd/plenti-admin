import {
  isPaid,
  isPaymentFailed,
  isPlentiOrder,
  orderTimeLabel,
  riderName,
  statusLabel,
} from "@/components/order/orderManagementView";
import type { Order } from "@/types/OrderTypes";
import { format } from "date-fns";

export type OrderDetailPhase =
  | "pending"
  | "finding_rider"
  | "rider_assigned"
  | "in_transit"
  | "delivered"
  | "canceled";

export type TimelineEvent = {
  title: string;
  description?: string;
  time?: string;
  tone: "wait" | "ok" | "info" | "alert" | "done";
};

function clock(iso?: string | null, labeled?: string | null) {
  if (labeled) return labeled;
  if (!iso) return "";
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return "";
  return format(date, "h:mm a");
}

function dateAndTime(iso?: string | null) {
  if (!iso) return "";
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return "";
  return format(date, "d MMM yyyy, h:mm a");
}

function timelineTimestamp(order: Order, match: string): string | null {
  const entries =
    order.timeline?.tracking_timeline ??
    order.order_timeline?.tracking_timeline ??
    [];
  const found = entries.find((entry) =>
    (entry?.status ?? "").toLowerCase().includes(match.toLowerCase()),
  );
  return found?.timestamp || null;
}

export function deliveredAtIso(order: Order): string | null {
  return (
    order.plenti_delivery?.delivered_at ||
    order.delivered_at ||
    timelineTimestamp(order, "delivered") ||
    order.updated_at ||
    null
  );
}

export function deliveredAtLabel(order: Order): string {
  return dateAndTime(deliveredAtIso(order)) || "-";
}

export function canceledAtLabel(order: Order): string {
  return (
    dateAndTime(order.declined_at || order.plenti_delivery?.cancelled_at) || "-"
  );
}

export function refundAtLabel(order: Order): string {
  return dateAndTime(order.refund_requested_at) || "-";
}

export function waitingSinceLabel(order: Order): string {
  return (
    clock(order.plenti_delivery?.assigned_at || order.assigned_at) || "-"
  );
}

export function tripDurationLabel(order: Order): string {
  const startIso =
    order.plenti_delivery?.out_for_delivery_at ||
    order.in_transit_at ||
    order.plenti_delivery?.assigned_at ||
    order.assigned_at;
  const endIso = deliveredAtIso(order);
  if (!startIso || !endIso) return "-";
  const startMs = new Date(startIso).getTime();
  const endMs = new Date(endIso).getTime();
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs < startMs) {
    return "-";
  }
  const totalMinutes = Math.max(1, Math.round((endMs - startMs) / 60000));
  if (totalMinutes < 60) return `${totalMinutes} min`;
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const mins = totalMinutes % 60;
  if (days > 0) {
    return hours > 0 ? `${days}d ${hours}h` : `${days}d ${mins}m`;
  }
  return mins > 0 ? `${hours} hr ${mins} min` : `${hours} hr`;
}

export function orderDetailPhase(order: Order): OrderDetailPhase {
  const status = `${order.status ?? ""}`.toLowerCase();
  if (status.includes("cancel") || status.includes("refund")) return "canceled";
  if (
    status.includes("deliver") ||
    status.includes("success") ||
    status.includes("complete")
  ) {
    return "delivered";
  }
  if (status.includes("transit") || status.includes("ship")) return "in_transit";
  if (riderName(order)) return "rider_assigned";
  if (status.includes("pending")) return "pending";
  if (isPaymentFailed(order)) return "pending";
  return "finding_rider";
}

export function phaseHeadline(phase: OrderDetailPhase, label: string, order?: Order) {
  if (phase === "finding_rider" && (!order || isPlentiOrder(order))) {
    return `${label} · finding a rider`;
  }
  if (phase === "rider_assigned") return `${label} · rider assigned`;
  return label;
}

export function fulfillmentIndexForPhase(phase: OrderDetailPhase) {
  if (phase === "pending") return 1;
  if (phase === "finding_rider") return 2;
  if (phase === "rider_assigned") return 3;
  if (phase === "in_transit") return 4;
  if (phase === "delivered") return 5;
  if (phase === "canceled") return 2;
  return 1;
}

function toneForTimelineStatus(status: string): TimelineEvent["tone"] {
  const s = status.toLowerCase();
  if (s.includes("cancel") || s.includes("declin") || s.includes("fail")) {
    return "alert";
  }
  if (
    s.includes("deliver") ||
    s.includes("accept") ||
    s.includes("paid") ||
    s.includes("complete")
  ) {
    return "ok";
  }
  if (
    s.includes("ship") ||
    s.includes("transit") ||
    s.includes("process") ||
    s.includes("pack") ||
    s.includes("out") ||
    s.includes("assign")
  ) {
    return "info";
  }
  if (s.includes("pending") || s.includes("wait") || s.includes("refund")) {
    return "wait";
  }
  return "done";
}

function resolveTimelineEntryTimestamp(
  order: Order,
  status: string,
  rawTimestamp?: string | null,
): string | null {
  const s = status.toLowerCase();
  if (s.includes("deliver")) {
    return (
      order.plenti_delivery?.delivered_at ||
      order.delivered_at ||
      rawTimestamp ||
      null
    );
  }
  if (s.includes("ship") || s.includes("transit") || s.includes("out for")) {
    return (
      order.plenti_delivery?.out_for_delivery_at ||
      order.in_transit_at ||
      rawTimestamp ||
      null
    );
  }
  if (s.includes("process") || s.includes("pack")) {
    return order.plenti_delivery?.packed_at || rawTimestamp || null;
  }
  if (s.includes("accept")) {
    return order.accepted_at || rawTimestamp || null;
  }
  if (s.includes("placed")) {
    return rawTimestamp || order.created_at || null;
  }
  return rawTimestamp || null;
}

export function stepTimestamp(
  order: Order,
  index: number,
  phase: OrderDetailPhase,
) {
  const placed =
    clock(timelineTimestamp(order, "placed") || order.created_at) ||
    order.checkout_time ||
    order.time_placed ||
    orderTimeLabel(order) ||
    "-";
  const accepted =
    clock(
      order.accepted_at ||
        timelineTimestamp(order, "accepted") ||
        order.paid_at,
    ) ||
    order.payment_time ||
    "-";
  const assigned =
    clock(
      order.plenti_delivery?.assigned_at ||
        order.assigned_at ||
        timelineTimestamp(order, "processing"),
    ) || "-";
  const transit =
    clock(
      order.plenti_delivery?.out_for_delivery_at ||
        order.in_transit_at ||
        timelineTimestamp(order, "shipped"),
    ) || "-";
  const delivered = clock(deliveredAtIso(order)) || "-";

  if (index === 0) return placed;
  if (phase === "pending") return index === 1 ? "Now" : "";
  if (phase === "finding_rider") {
    if (index === 1) return accepted;
    if (index === 2) return "Now";
    return "";
  }
  if (phase === "rider_assigned") {
    if (index === 1) return accepted;
    if (index === 2) return assigned;
    return "";
  }
  if (phase === "in_transit") {
    if (index === 1) return accepted;
    if (index === 2) return assigned;
    if (index === 3) return transit;
    if (index === 4) return "Now";
    return "";
  }
  if (phase === "delivered") {
    if (index === 1) return accepted;
    if (index === 2) return assigned;
    if (index === 3) return transit;
    if (index === 4) return delivered;
    return "";
  }
  if (phase === "canceled") {
    if (index === 1) return accepted;
    return "";
  }
  return "";
}

export function timelineForPhase(
  phase: OrderDetailPhase,
  order: Order,
  amountLabel: string,
  paymentLabel: string,
  customerName: string,
  rider: string,
): TimelineEvent[] {
  const trackingEntries =
    order.timeline?.tracking_timeline ??
    order.order_timeline?.tracking_timeline ??
    [];

  if (trackingEntries.length > 0) {
    type SortableEvent = TimelineEvent & { sortMs: number; orderIdx: number };
    const mapped: SortableEvent[] = trackingEntries
      .filter((entry) => Boolean(entry?.status?.trim()))
      .map((entry, idx) => {
        const statusText = String(entry.status).trim();
        const iso = resolveTimelineEntryTimestamp(
          order,
          statusText,
          entry.timestamp,
        );
        const ms = iso ? new Date(iso).getTime() : NaN;
        const lower = statusText.toLowerCase();
        const description = lower.includes("deliver") && customerName && customerName !== "-"
          ? `Received by ${customerName}`
          : entry.description?.trim() || undefined;
        return {
          title: statusText,
          description,
          time: dateAndTime(iso) || undefined,
          tone: toneForTimelineStatus(statusText),
          sortMs: Number.isFinite(ms) ? ms : idx,
          orderIdx: idx,
        };
      });

    const assignedIso =
      order.plenti_delivery?.assigned_at || order.assigned_at || null;
    const hasAssignedEntry = mapped.some((item) =>
      item.title.toLowerCase().includes("assign"),
    );
    if (assignedIso && !hasAssignedEntry && rider && rider !== "-") {
      const assignedMs = new Date(assignedIso).getTime();
      mapped.push({
        title: `Rider assigned`,
        description: `${rider} accepted this delivery`,
        time: dateAndTime(assignedIso) || undefined,
        tone: "ok",
        sortMs: Number.isFinite(assignedMs) ? assignedMs : mapped.length,
        orderIdx: mapped.length,
      });
    }

    return mapped
      .sort((a, b) => b.sortMs - a.sortMs || b.orderIdx - a.orderIdx)
      .map(({ title, description, time, tone }) => ({
        title,
        description,
        time,
        tone,
      }));
  }

  const placed =
    dateAndTime(order.created_at) ||
    order.checkout_time ||
    order.time_placed ||
    orderTimeLabel(order) ||
    undefined;
  const paid = dateAndTime(order.paid_at) || order.payment_time || placed;
  const acceptedAt = dateAndTime(order.accepted_at) || undefined;
  const acceptedBy =
    typeof order.accepted_by === "string" && order.accepted_by.trim()
      ? order.accepted_by.trim()
      : null;
  const assignedAt =
    dateAndTime(order.plenti_delivery?.assigned_at || order.assigned_at) ||
    undefined;
  const packedAt = dateAndTime(order.plenti_delivery?.packed_at) || undefined;
  const transitAt =
    dateAndTime(
      order.plenti_delivery?.out_for_delivery_at || order.in_transit_at,
    ) || undefined;
  const deliveredIso = deliveredAtIso(order);
  const deliveredAt = deliveredIso ? dateAndTime(deliveredIso) : undefined;
  const canceledAt =
    dateAndTime(order.declined_at || order.plenti_delivery?.cancelled_at) ||
    undefined;
  const refundAt = dateAndTime(order.refund_requested_at) || undefined;
  const code = pickupCodeDigits(order);

  const events: TimelineEvent[] = [];

  if (phase === "delivered") {
    events.push({
      title: "Delivered",
      description:
        customerName && customerName !== "-"
          ? `Received by ${customerName}`
          : "Order has been delivered",
      time: deliveredAt,
      tone: "ok",
    });
  }

  if (phase === "in_transit" || (phase === "delivered" && transitAt)) {
    events.push({
      title: code ? `In Transit (pickup code ${code})` : "Out for delivery",
      time: transitAt,
      tone: "info",
    });
  }

  if (packedAt) {
    events.push({
      title: "Packed for dispatch",
      time: packedAt,
      tone: "ok",
    });
  }

  if (
    rider &&
    rider !== "-" &&
    (phase === "rider_assigned" ||
      phase === "in_transit" ||
      phase === "delivered")
  ) {
    events.push({
      title: "Rider assigned",
      description: `${rider} accepted this delivery`,
      time: assignedAt,
      tone: "ok",
    });
  }

  if (phase === "canceled") {
    if (refundAt) {
      events.push({
        title: `Refund of ${amountLabel} started`,
        time: refundAt,
        tone: "wait",
      });
    }
    events.push({
      title: "Order canceled",
      description: order.decline_reason || order.decline_message || undefined,
      time: canceledAt,
      tone: "alert",
    });
  }

  if (acceptedAt) {
    events.push({
      title: acceptedBy ? `Accepted by ${acceptedBy}` : "Order Accepted",
      time: acceptedAt,
      tone: "ok",
    });
  }

  if (phase === "pending") {
    events.unshift({
      title: "Waiting for someone to accept",
      tone: "wait",
    });
  }

  if (isPaid(order) || order.paid_at) {
    events.push({
      title: `Payment of ${amountLabel} confirmed by ${paymentLabel.toLowerCase()}`,
      time: paid,
      tone: "ok",
    });
  }

  events.push({
    title: "Order Placed",
    description: "Order received on the Plenti app",
    time: placed,
    tone: "done",
  });

  return events;
}

export function displayRiderName(order: Order) {
  return riderName(order) || "-";
}

export function displayStatusLabel(order: Order, phase: OrderDetailPhase) {
  const label = statusLabel(order);
  return phaseHeadline(phase, label, order);
}

export function pickupCodeDigits(order: Order) {
  const deliveryStatus = (order.plenti_delivery?.status || "").toLowerCase();
  const plentiCode = order.plenti_delivery?.pickup_code;
  const raw =
    plentiCode ||
    (deliveryStatus === "out_for_delivery" || deliveryStatus === "delivered"
      ? order.pickup_code || order.delivery_code || ""
      : "");
  const digits = String(raw || "").replace(/\D/g, "");
  if (!digits) return "";
  return digits.padStart(4, "0").slice(0, 4);
}
