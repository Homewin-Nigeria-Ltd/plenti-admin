"use client";

import * as React from "react";
import type {
  OrderAssignment,
  OrderAssignmentsResponse,
  RiderSummary,
} from "@/types/RiderTypes";
import api from "@/lib/api";
import { RIDERS_API } from "@/data/riders";
import { AlertTriangle, Check, Info, Radio } from "lucide-react";
import { useRouter } from "next/navigation";

type DashboardOutToRidersProps = {
  assignments?: OrderAssignment[];
  summary?: RiderSummary | null;
  radiusMeters?: number;
};

type RiderRowStatus =
  | "finding"
  | "accepted"
  | "on_the_way"
  | "delivered"
  | "no_rider";

type RiderDisplayRow = {
  id: string;
  orderId?: number;
  kind: RiderRowStatus;
  title: string;
  titleClass: string;
  detail: string;
  subdetail?: string;
  name: string | null;
  asideLabel?: string;
  canManualAssign?: boolean;
};

const AVATAR_COLORS = ["#F79009", "#12B76A", "#0E9384", "#EE46BC"];

function formatAddressArea(address?: string | null): string {
  if (!address) return "";
  const parts = address
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length >= 2) {
    return parts.slice(-2).join(", ");
  }
  return parts[0] ?? "";
}

function buildRows(items: OrderAssignment[]): RiderDisplayRow[] {
  return items.slice(0, 4).map((item) => {
    const riderName = item.rider?.name?.trim() || null;
    const dStatus = (item.delivery_status || "").toLowerCase();
    const bStatus = (item.broadcast_status || "").toLowerCase();
    const place =
      formatAddressArea(item.delivery_address) ||
      item.warehouse_name?.trim() ||
      item.customer_name?.trim() ||
      "-";
    const detail = `${item.order_number} · ${place}`;

    if (
      item.broadcast_status_warning ||
      bStatus.includes("no_rider") ||
      bStatus.includes("expired") ||
      bStatus.includes("failed")
    ) {
      return {
        id: String(item.plenti_delivery_id || item.order_number),
        orderId: item.order_id,
        kind: "no_rider" as const,
        title: item.broadcast_status_label || "No rider accepted",
        titleClass: "text-[#F04438]",
        detail,
        subdetail: item.broadcast_status_detail?.trim() || undefined,
        name: riderName,
        canManualAssign: Boolean(item.can_manual_assign),
      };
    }

    if (!riderName) {
      return {
        id: String(item.plenti_delivery_id || item.order_number),
        orderId: item.order_id,
        kind: "finding" as const,
        title: item.broadcast_status_label || "Finding a rider",
        titleClass: "text-[#F79009]",
        detail,
        subdetail: item.broadcast_status_detail?.trim() || undefined,
        name: null,
        asideLabel: item.riders_who_see_it?.label || undefined,
      };
    }

    if (dStatus.includes("deliver") && !dStatus.includes("out_for_delivery")) {
      return {
        id: String(item.plenti_delivery_id || item.order_number),
        orderId: item.order_id,
        kind: "delivered" as const,
        title: `${riderName} delivered`,
        titleClass: "text-[#12B76A]",
        detail,
        name: riderName,
      };
    }

    if (
      dStatus.includes("out_for_delivery") ||
      dStatus.includes("transit") ||
      dStatus.includes("picked")
    ) {
      return {
        id: String(item.plenti_delivery_id || item.order_number),
        orderId: item.order_id,
        kind: "on_the_way" as const,
        title: `${riderName} on the way`,
        titleClass: "text-[#101828]",
        detail,
        name: riderName,
      };
    }

    return {
      id: String(item.plenti_delivery_id || item.order_number),
      orderId: item.order_id,
      kind: "accepted" as const,
      title: `${riderName} accepted`,
      titleClass: "text-[#101828]",
      detail,
      name: riderName,
    };
  });
}

function RowIcon({
  kind,
  name,
  color,
}: {
  kind: RiderRowStatus;
  name: string | null;
  color: string;
}) {
  if (kind === "finding") {
    return (
      <span className="size-8 rounded-full bg-[#FFF6ED] text-[#F79009] inline-flex items-center justify-center shrink-0">
        <Radio className="size-3.5" />
      </span>
    );
  }
  if (kind === "no_rider") {
    return (
      <span className="size-8 rounded-full bg-[#FEF3F2] text-[#F04438] inline-flex items-center justify-center shrink-0">
        <AlertTriangle className="size-3.5" />
      </span>
    );
  }
  return (
    <span
      className="size-8 rounded-full text-white text-xs font-medium inline-flex items-center justify-center shrink-0"
      style={{ backgroundColor: color }}
    >
      {name?.[0] || "R"}
    </span>
  );
}

function RowAside({
  row,
  onRetry,
}: {
  row: RiderDisplayRow;
  onRetry: () => void;
}) {
  if (row.kind === "no_rider") {
    return (
      <button
        type="button"
        className="text-[12px] font-medium text-[#2F5BDB] shrink-0"
        onClick={onRetry}
      >
        {row.canManualAssign ? "Assign" : "Retry"}
      </button>
    );
  }
  if (row.kind === "accepted" || row.kind === "on_the_way") {
    return (
      <span className="size-5 rounded-full bg-[#ECFDF3] text-[#12B76A] inline-flex items-center justify-center shrink-0">
        <Check className="size-3" strokeWidth={2.5} />
      </span>
    );
  }
  if (row.kind === "finding") {
    return (
      <p className="text-[12px] font-medium text-[#F79009] shrink-0">
        {row.asideLabel}
      </p>
    );
  }
  return (
    <p className="text-[12px] text-[#98A2B3] shrink-0">{row.asideLabel}</p>
  );
}

export default function DashboardOutToRiders({
  assignments: assignmentsProp,
  summary: summaryProp,
  radiusMeters: radiusProp,
}: DashboardOutToRidersProps) {
  const router = useRouter();
  const [localItems, setLocalItems] = React.useState<OrderAssignment[]>([]);
  const [localSummary, setLocalSummary] = React.useState<RiderSummary | null>(null);
  const [localRadius, setLocalRadius] = React.useState<number | undefined>(undefined);

  React.useEffect(() => {
    if (assignmentsProp !== undefined || summaryProp !== undefined) return;
    let cancelled = false;
    api
      .get<OrderAssignmentsResponse>(RIDERS_API.assignments, {
        params: { per_page: 4 },
      })
      .then(({ data }) => {
        if (cancelled) return;
        setLocalItems(data?.data?.items ?? []);
        setLocalSummary(data?.data?.summary ?? null);
        setLocalRadius(data?.data?.broadcast_rules?.radius_meters);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [assignmentsProp, summaryProp]);

  const items = assignmentsProp ?? localItems;
  const summary = summaryProp ?? localSummary;
  const radius = radiusProp ?? localRadius ?? 100;
  const counts = {
    free: summary?.free ?? 0,
    onDelivery: summary?.on_delivery ?? 0,
    offline: summary?.offline ?? 0,
  };
  const rows = buildRows(items);

  return (
    <section className="rounded-2xl border border-[#E4E6EB] bg-white p-4 sm:p-5 min-w-0">
      <div className="flex items-start justify-between gap-3 mb-3">
        <div>
          <h2 className="text-sm font-semibold text-[#101828]">Out to riders</h2>
          <p className="text-[12px] text-[#667085] mt-0.5">
            Accepted orders broadcast on their own
          </p>
        </div>
        <button
          type="button"
          className="text-[12px] font-medium text-[#2F5BDB]"
          onClick={() => router.push("/rider")}
        >
          Track
        </button>
      </div>

      <div className="grid grid-cols-3 gap-3 mb-4">
        <div>
          <p className="text-[12px] text-[#667085] inline-flex items-center gap-1.5">
            <span className="size-1.5 rounded-full bg-[#12B76A]" />
            Free
          </p>
          <p className="text-xl font-semibold text-[#12B76A] leading-tight">
            {counts.free}
          </p>
        </div>
        <div>
          <p className="text-[12px] text-[#667085] inline-flex items-center gap-1.5">
            <span className="size-1.5 rounded-full bg-[#2F5BDB]" />
            On delivery
          </p>
          <p className="text-xl font-semibold text-[#2F5BDB] leading-tight">
            {counts.onDelivery}
          </p>
        </div>
        <div>
          <p className="text-[12px] text-[#667085] inline-flex items-center gap-1.5">
            <span className="size-1.5 rounded-full bg-[#98A2B3]" />
            Offline
          </p>
          <p className="text-xl font-semibold text-[#667085] leading-tight">
            {counts.offline}
          </p>
        </div>
      </div>

      <div className="divide-y divide-[#E4E6EB]">
        {rows.length === 0 ? (
          <p className="py-8 text-center text-[13px] text-[#667085]">
            No orders out to riders
          </p>
        ) : null}
        {rows.map((row, index) => (
          <div key={row.id} className="flex items-start gap-2.5 py-3 first:pt-0 last:pb-0">
            <RowIcon
              kind={row.kind}
              name={row.name}
              color={AVATAR_COLORS[index % AVATAR_COLORS.length]}
            />
            <div className="min-w-0 flex-1">
              <p className={`text-sm font-medium ${row.titleClass}`}>{row.title}</p>
              <p className="text-[12px] text-[#667085] truncate">{row.detail}</p>
              {row.subdetail ? (
                <p className="text-[11px] text-[#98A2B3] truncate mt-0.5">
                  {row.subdetail}
                </p>
              ) : null}
            </div>
            <RowAside
              row={row}
              onRetry={() =>
                router.push(row.orderId ? `/order/${row.orderId}` : "/order")
              }
            />
          </div>
        ))}
      </div>
      <p className="text-[11px] text-[#98A2B3] mt-3 inline-flex items-start gap-1.5">
        <Info className="size-3.5 mt-0.5 shrink-0" />
        Only riders within {radius} m of the warehouse, and not on a delivery, see the
        request.
      </p>
    </section>
  );
}
