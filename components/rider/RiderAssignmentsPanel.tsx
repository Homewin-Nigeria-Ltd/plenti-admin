"use client";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { useRiderStore } from "@/store/useRiderStore";
import type { OrderAssignment } from "@/types/RiderTypes";
import { Bell, EyeOff, MapPin } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";
import { AssignBroadcastModal } from "./AssignBroadcastModal";
import {
  broadcastStatusTone,
  riderAvatarTone,
  riderInitials,
} from "./riderView";

export default function RiderAssignmentsPanel() {
  const [warehouseId, setWarehouseId] = React.useState<number | "all">("all");
  const [assignItem, setAssignItem] = React.useState<OrderAssignment | null>(null);
  const {
    assignments,
    warehouseReadiness,
    broadcastRules,
    warehouses,
    assignmentsLoading,
    fetchOrderAssignments,
    fetchRiders,
  } = useRiderStore();

  React.useEffect(() => {
    void fetchOrderAssignments({
      warehouse_id: warehouseId === "all" ? undefined : warehouseId,
    });
    void fetchRiders({ page: 1, status: "free" });
  }, [warehouseId, fetchOrderAssignments, fetchRiders]);

  const warehouseOptions = warehouses;
  const rules = broadcastRules ?? {
    radius_meters: 100,
    hide_while_on_delivery: true,
    alert_admin_after_minutes: 5,
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="text-[14px] font-medium text-[#101828]">How orders reach riders</p>
          <p className="text-[12px] text-[#667085]">Accepted orders are broadcast automatically</p>
        </div>
        <div className="flex flex-wrap gap-2 text-[12px] text-[#344054]">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5">
            <MapPin className="size-3.5 text-primary" />
            Within {rules.radius_meters ?? 100} m of the warehouse
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5">
            <EyeOff className="size-3.5 text-primary" />
            Hidden while on a delivery
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5">
            <Bell className="size-3.5 text-primary" />
            Alert admin after {rules.alert_admin_after_minutes ?? 5} min
          </span>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-[#E4E6EB] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E6EB] px-4 py-3">
          <p className="text-[14px] font-semibold text-[#101828]">Live broadcasts</p>
          <div className="flex w-full min-w-0 items-center gap-0.5 overflow-x-auto rounded-xl bg-[#F2F4F7] p-1 [scrollbar-width:thin] sm:w-[340px]">
            <Chip active={warehouseId === "all"} onClick={() => setWarehouseId("all")}>
              All
            </Chip>
            {warehouseOptions.map((warehouse) => (
              <Chip
                key={warehouse.id}
                active={warehouseId === warehouse.id}
                onClick={() => setWarehouseId(warehouse.id)}
              >
                {warehouse.name}
              </Chip>
            ))}
          </div>
        </div>
        {assignmentsLoading && assignments.length === 0 ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : assignments.length === 0 ? (
          <p className="p-10 text-center text-sm text-[#667085]">No live broadcasts</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-left">
              <thead>
                <tr className="border-b border-[#E4E6EB] text-[12px] font-medium text-[#667085]">
                  <th className="px-4 py-3">Order</th>
                  <th className="px-4 py-3">Warehouse</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Riders who see it</th>
                  <th className="px-4 py-3">Rider</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {assignments.map((row) => {
                  const tone = broadcastStatusTone(
                    row.broadcast_status,
                    row.broadcast_status_warning,
                  );
                  return (
                    <tr
                      key={row.plenti_delivery_id}
                      className={cn("border-b border-[#F2F4F7] last:border-0", tone.row)}
                    >
                      <td className="px-4 py-3 text-[13px] font-medium text-[#101828]">
                        {row.order_number}
                      </td>
                      <td className="px-4 py-3 text-[13px] text-[#344054]">
                        {row.warehouse_name || "-"}
                      </td>
                      <td className="px-4 py-3">
                        <p className={cn("flex items-center gap-1.5 text-[13px] font-medium", tone.text)}>
                          <span className={cn("size-1.5 rounded-full", tone.dot)} />
                          {row.broadcast_status_label || row.broadcast_status || "-"}
                        </p>
                        <p className="text-[12px] text-[#98A2B3]">
                          {row.broadcast_status_detail || "-"}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-[13px] text-[#344054]">
                        {row.riders_who_see_it?.label ??
                          row.riders_who_see_it?.visible_count ??
                          0}
                      </td>
                      <td className="px-4 py-3">
                        {row.rider?.name ? (
                          <span className="inline-flex items-center gap-2 text-[13px] text-[#101828]">
                            <MiniAvatar name={row.rider.name} src={row.rider.avatar} />
                            {row.rider.name}
                          </span>
                        ) : (
                          <span className="text-[13px] text-[#98A2B3]">Unassigned</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {row.can_manual_assign ? (
                          <Button
                            type="button"
                            className="btn-primary h-8 rounded-lg px-3 text-[12px]"
                            onClick={() => setAssignItem(row)}
                          >
                            Assign Rider
                          </Button>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {warehouseReadiness.length > 0 ? (
        <div>
          <p className="mb-3 text-[14px] font-semibold text-[#101828]">
            Who can get a request right now
          </p>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {warehouseReadiness.map((item) => (
              <div
                key={item.warehouse_id}
                className="rounded-xl border border-[#E4E6EB] bg-white p-4"
              >
                <p className="text-[13px] font-semibold text-[#101828]">{item.warehouse_name}</p>
                <div className="mt-3 flex gap-2">
                  <StatBox value={item.free_in_radius} label="Free, in 100 m" tone="green" />
                  <StatBox
                    value={item.on_delivery_hidden}
                    label="On delivery, hidden"
                    tone="blue"
                  />
                  <StatBox
                    value={item.free_too_far}
                    label="Free, too far"
                    tone={item.free_too_far && !item.is_healthy ? "red" : "muted"}
                  />
                </div>
                <p
                  className={cn(
                    "mt-3 text-[12px]",
                    item.is_healthy ? "text-[#667085]" : "text-[#D92D20]",
                  )}
                >
                  {item.health_message || "-"}
                </p>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <AssignBroadcastModal
        assignment={assignItem}
        open={assignItem != null}
        onClose={() => setAssignItem(null)}
        onAssigned={() => {
          toast.success("Rider assigned");
          void fetchOrderAssignments({
            warehouse_id: warehouseId === "all" ? undefined : warehouseId,
          });
        }}
      />
    </div>
  );
}

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "shrink-0 rounded-lg px-3 py-1.5 text-[13px] font-medium whitespace-nowrap transition-colors",
        active ? "bg-white text-[#101828] shadow-sm" : "text-[#475467] hover:text-[#101828]",
      )}
    >
      {children}
    </button>
  );
}

function MiniAvatar({ name, src }: { name: string; src?: string | null }) {
  const tone = riderAvatarTone(name);
  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={src} alt={name} className="size-6 rounded-full object-cover" />
    );
  }
  return (
    <span
      className="inline-flex size-6 items-center justify-center rounded-full text-[9px] font-semibold"
      style={{ backgroundColor: tone.bg, color: tone.text }}
    >
      {riderInitials(name)}
    </span>
  );
}

function StatBox({
  value,
  label,
  tone,
}: {
  value: number;
  label: string;
  tone: "green" | "blue" | "red" | "muted";
}) {
  const styles = {
    green: "bg-[#ECFDF3] text-[#027A48]",
    blue: "bg-[#EFF8FF] text-[#175CD3]",
    red: "bg-[#FEF3F2] text-[#B42318]",
    muted: "bg-[#F2F4F7] text-[#667085]",
  } as const;
  return (
    <div className={cn("min-w-0 flex-1 rounded-lg px-2 py-2", styles[tone])}>
      <p className="text-[16px] font-semibold">{value}</p>
      <p className="text-[10px] leading-tight">{label}</p>
    </div>
  );
}
