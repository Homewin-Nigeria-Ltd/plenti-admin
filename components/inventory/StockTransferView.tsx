"use client";

import * as React from "react";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { useTransfersStore } from "@/store/useTransfersStore";
import { useInventoryStore } from "@/store/useInventoryStore";
import type { TransferHistoryEntry } from "@/types/InventoryTypes";
import { Search } from "lucide-react";
import {
  avatarTone,
  initials,
  relativeTimeLabel,
  transferCode,
  transferStatusLabel,
  warehouseDisplayName,
} from "./inventoryView";
import { TransferDetailSheet } from "./TransferDetailSheet";

type StatusFilter =
  | "all"
  | "waiting"
  | "on_the_road"
  | "received"
  | "rejected";

const STATUS_FILTERS: Array<{ id: StatusFilter; label: string }> = [
  { id: "all", label: "All" },
  { id: "waiting", label: "Waiting for approval" },
  { id: "on_the_road", label: "On the road" },
  { id: "received", label: "Received" },
  { id: "rejected", label: "Rejected" },
];

function lookupWarehouse(
  warehouses: Array<{ id: number; name: string }>,
  id?: number,
): string {
  if (id == null || !Number.isFinite(id)) return "";
  return warehouses.find((wh) => Number(wh.id) === Number(id))?.name?.trim() ?? "";
}

function routeFrom(
  transfer: TransferHistoryEntry,
  warehouses: Array<{ id: number; name: string }> = [],
): string {
  const named = warehouseDisplayName(
    transfer.from_warehouse ?? transfer.source_warehouse,
    "",
  );
  if (named) return named;
  return (
    lookupWarehouse(
      warehouses,
      transfer.from_warehouse_id ?? transfer.source_warehouse_id,
    ) || "-"
  );
}

function routeTo(
  transfer: TransferHistoryEntry,
  warehouses: Array<{ id: number; name: string }> = [],
): string {
  const named = warehouseDisplayName(
    transfer.to_warehouse ?? transfer.destination_warehouse,
    "",
  );
  if (named) return named;
  return (
    lookupWarehouse(
      warehouses,
      transfer.to_warehouse_id ?? transfer.destination_warehouse_id,
    ) || "-"
  );
}

function routeLabel(
  transfer: TransferHistoryEntry,
  warehouses: Array<{ id: number; name: string }> = [],
): string {
  return `${routeFrom(transfer, warehouses)} → ${routeTo(transfer, warehouses)}`;
}

function personName(transfer: TransferHistoryEntry): string {
  return (
    transfer.transferred_by?.name ||
    transfer.requested_by?.name ||
    transfer.created_by?.name ||
    "Warehouse officer"
  );
}

function itemNames(transfer: TransferHistoryEntry): string {
  const names = (transfer.items ?? [])
    .map((item) => item.product?.name)
    .filter((name): name is string => Boolean(name));
  if (names.length > 0) return names.join(", ");
  return transfer.product?.name ?? "-";
}

function itemMeta(transfer: TransferHistoryEntry): string {
  const items = transfer.items ?? [];
  const qty =
    items.length > 0
      ? items.reduce(
          (sum, item) => sum + (Number(item.quantity ?? item.qty) || 0),
          0,
        )
      : Number(transfer.quantity) || 0;
  const count = items.length > 0 ? items.length : transfer.product?.name ? 1 : 0;
  if (count > 1) return `${qty} units · ${count} products`;
  return `${qty} units`;
}

function shortCount(transfer: TransferHistoryEntry): number {
  return Number(transfer.short_quantity ?? transfer.received_short) || 0;
}

function rowStatus(transfer: TransferHistoryEntry) {
  const status = transferStatusLabel(transfer.status);
  const short = shortCount(transfer);
  if (status.label === "Received" && short > 0) {
    return {
      label: `Received, ${short} short`,
      className: "bg-[#FEF3F2] text-[#B42318]",
    };
  }
  return status;
}

function updatedLabel(transfer: TransferHistoryEntry, statusLabel: string): string {
  if (statusLabel === "On the road") {
    const iso = transfer.dispatched_at || transfer.updated_at || transfer.created_at;
    const date = iso ? new Date(iso) : null;
    if (date && !Number.isNaN(date.getTime())) {
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      const then = new Date(date);
      then.setHours(0, 0, 0, 0);
      if (start.getTime() === then.getTime()) {
        const time = date.toLocaleTimeString("en-US", {
          hour: "numeric",
          minute: "2-digit",
          hour12: true,
        });
        return `Left ${time}`;
      }
    }
    return relativeTimeLabel(iso);
  }
  return relativeTimeLabel(transfer.updated_at || transfer.created_at);
}

export function StockTransferView() {
  const {
    transfers,
    loading,
    page,
    setPage,
    lastPage,
    total,
    fetchTransfers,
  } = useTransfersStore();
  const warehouses = useInventoryStore((s) => s.warehouses);
  const fetchWarehouses = useInventoryStore((s) => s.fetchWarehouses);
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<StatusFilter>("all");
  const [routeFilter, setRouteFilter] = React.useState("all");
  const [selected, setSelected] = React.useState<TransferHistoryEntry | null>(
    null,
  );

  React.useEffect(() => {
    fetchTransfers(page);
  }, [page, fetchTransfers]);

  React.useEffect(() => {
    void fetchWarehouses({ per_page: 100 });
  }, [fetchWarehouses]);

  const visible = transfers.filter((t) => {
    const hay =
      `${transferCode(t.id, t.reference)} ${itemNames(t)} ${personName(t)} ${routeLabel(t, warehouses)}`.toLowerCase();
    if (search.trim() && !hay.includes(search.trim().toLowerCase())) return false;
    const { label } = rowStatus(t);
    if (statusFilter === "waiting" && label !== "Waiting for approval") return false;
    if (statusFilter === "on_the_road" && label !== "On the road") return false;
    if (statusFilter === "received" && !label.startsWith("Received")) return false;
    if (statusFilter === "rejected" && label !== "Rejected") return false;
    if (
      routeFilter !== "all" &&
      routeFrom(t, warehouses) !== routeFilter &&
      routeTo(t, warehouses) !== routeFilter
    ) {
      return false;
    }
    return true;
  });

  const routeOptions = React.useMemo(() => {
    const names = new Set<string>();
    warehouses.forEach((wh) => {
      if (wh.name?.trim()) names.add(wh.name.trim());
    });
    transfers.forEach((t) => {
      const from = routeFrom(t, warehouses);
      const to = routeTo(t, warehouses);
      if (from !== "-") names.add(from);
      if (to !== "-") names.add(to);
    });
    return Array.from(names);
  }, [warehouses, transfers]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
        <div className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-full border border-[#E4E6EB] bg-white px-3 xl:max-w-[360px]">
          <Search className="size-4 shrink-0 text-[#98A2B3]" />
          <Input
            className="h-9 border-0 p-0 shadow-none placeholder:text-[#98A2B3] focus-visible:ring-0"
            placeholder="Search TR number, product or person"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          {STATUS_FILTERS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setStatusFilter(item.id)}
              className={cn(
                "h-9 rounded-full px-3.5 text-[13px] font-medium whitespace-nowrap",
                statusFilter === item.id
                  ? "bg-[#101828] text-white"
                  : "bg-[#F2F4F7] text-[#344054]",
              )}
            >
              {item.label}
            </button>
          ))}
          <div className="ml-auto">
            <Select value={routeFilter} onValueChange={setRouteFilter}>
              <SelectTrigger
                size="sm"
                className="h-9 rounded-full border-0 bg-[#F2F4F7] px-3 text-[13px] font-medium text-[#344054] shadow-none focus-visible:ring-0"
              >
                <SelectValue placeholder="All routes" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All routes</SelectItem>
                {routeOptions.map((name) => (
                  <SelectItem key={name} value={name}>
                    {name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-[#E4E6EB] bg-white">
        {loading && transfers.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-[#667085]">
            Loading transfers...
          </p>
        ) : visible.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-[#667085]">
            No transfers found.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-[920px] w-full text-left">
              <thead>
                <tr className="border-b border-[#E4E6EB] text-[12px] font-medium text-[#667085]">
                  <th className="px-4 py-3">Transfer</th>
                  <th className="px-3 py-3">Route</th>
                  <th className="px-3 py-3">Items</th>
                  <th className="px-3 py-3">Requested by</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3">Updated</th>
                  <th className="px-3 py-3" />
                </tr>
              </thead>
              <tbody>
                {visible.map((t) => {
                  const status = rowStatus(t);
                  const person = personName(t);
                  const action =
                    status.label === "Waiting for approval"
                      ? "Review"
                      : status.label === "On the road"
                        ? "Receive"
                        : "View";
                  return (
                    <tr
                      key={t.id}
                      className="border-b border-[#F2F4F7] last:border-0 hover:bg-[#F9FAFB]"
                    >
                      <td className="px-4 py-3 text-[13px] font-semibold text-[#101828]">
                        {transferCode(t.id, t.reference)}
                      </td>
                      <td className="px-3 py-3 text-[13px] text-[#344054]">
                        {routeLabel(t, warehouses)}
                      </td>
                      <td className="px-3 py-3 text-[13px] text-[#344054]">
                        <p className="max-w-[260px] truncate">{itemNames(t)}</p>
                        <p className="text-[12px] text-[#98A2B3]">{itemMeta(t)}</p>
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-2">
                          <span
                            className={cn(
                              "flex size-7 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold",
                              avatarTone(person),
                            )}
                          >
                            {initials(person)}
                          </span>
                          <span className="text-[13px] text-[#344054]">
                            {person}
                          </span>
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <span
                          className={cn(
                            "inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-medium",
                            status.className,
                          )}
                        >
                          {status.label}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-[13px] text-[#667085]">
                        {updatedLabel(t, status.label)}
                      </td>
                      <td className="px-3 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setSelected(t)}
                          className={cn(
                            "text-[13px] font-medium",
                            action === "View" ? "text-[#667085]" : "text-primary",
                          )}
                        >
                          {action}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className="flex items-center justify-between border-t border-[#E4E6EB] px-4 py-3 text-[12px] text-[#667085]">
          <p>
            Showing {visible.length} of {total || visible.length} transfers
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-lg border border-[#E4E6EB] px-3 py-1.5 text-[13px] text-[#344054] disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= lastPage}
              onClick={() => setPage((p) => Math.min(lastPage, p + 1))}
              className="rounded-lg border border-[#E4E6EB] px-3 py-1.5 text-[13px] text-[#344054] disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      <TransferDetailSheet
        transfer={selected}
        open={selected != null}
        onClose={() => setSelected(null)}
      />
    </div>
  );
}
