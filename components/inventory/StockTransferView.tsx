"use client";

import * as React from "react";
import { useDebounce } from "use-debounce";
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
import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  MapPin,
  Search,
  Truck,
} from "lucide-react";
import {
  avatarTone,
  initials,
  relativeTimeLabel,
  transferCode,
  transferStatusLabel,
  warehouseDisplayName,
} from "./inventoryView";
import { TransferDetailSheet } from "./TransferDetailSheet";
import { ReceiveTransferModal } from "./ReceiveTransferModal";

type StatusFilter =
  | "all"
  | "waiting_for_approval"
  | "on_the_road"
  | "received"
  | "rejected";

const STATUS_FILTERS: Array<{ id: StatusFilter; label: string }> = [
  { id: "all", label: "All" },
  { id: "waiting_for_approval", label: "Waiting for approval" },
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
  return `${routeFrom(transfer, warehouses)} - ${routeTo(transfer, warehouses)}`;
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

function itemQty(transfer: TransferHistoryEntry): number {
  const items = transfer.items ?? [];
  if (items.length > 0) {
    return items.reduce(
      (sum, item) => sum + (Number(item.quantity ?? item.qty) || 0),
      0,
    );
  }
  return Number(transfer.quantity) || 0;
}

function itemMeta(transfer: TransferHistoryEntry): string {
  const items = transfer.items ?? [];
  const qty = Number(transfer.total_units) || itemQty(transfer);
  const count =
    Number(transfer.products_count) ||
    (items.length > 0 ? items.length : transfer.product?.name ? 1 : 0);
  if (count > 1) return `${qty} units · ${count} products`;
  return `${qty} units`;
}

function shortCount(transfer: TransferHistoryEntry): number {
  if (transfer.short_or_damaged) {
    const fromItems = (transfer.items ?? []).reduce(
      (sum, item) =>
        sum +
        (Number(item.short_quantity) || 0) +
        (Number(item.damaged_quantity) || 0),
      0,
    );
    if (fromItems > 0) return fromItems;
  }
  return Number(transfer.short_quantity ?? transfer.received_short) || 0;
}

function rowStatus(transfer: TransferHistoryEntry) {
  const status = transferStatusLabel(transfer.status);
  const short = shortCount(transfer);
  if (status.label === "Received" && short > 0) {
    return {
      label: `Received, ${short} short`,
      className: "bg-[#FEF3F2] text-[#B42318]",
      dotClass: "bg-[#F04438]",
    };
  }
  return status;
}

function updatedLabel(transfer: TransferHistoryEntry, statusLabel: string): string {
  if (statusLabel === "On the road") {
    const iso =
      transfer.sent_at ||
      transfer.dispatched_at ||
      transfer.status_changed_at ||
      transfer.updated_at ||
      transfer.created_at;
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
  return relativeTimeLabel(
    transfer.status_changed_at || transfer.updated_at || transfer.created_at,
  );
}

function oldestWaitingLabel(transfers: TransferHistoryEntry[]): string {
  const waiting = transfers
    .filter((t) => rowStatus(t).label === "Waiting for approval")
    .map((t) => t.created_at)
    .filter(Boolean)
    .sort(
      (a, b) => new Date(a).getTime() - new Date(b).getTime(),
    );
  if (!waiting[0]) return "None waiting";
  return `Oldest ${relativeTimeLabel(waiting[0])}`;
}

function averageReceiveLabel(transfers: TransferHistoryEntry[]): string {
  const received = transfers.filter((t) =>
    rowStatus(t).label.startsWith("Received"),
  );
  if (received.length === 0) return "No receives yet";
  const hours = received
    .map((t) => {
      const start = new Date(t.created_at).getTime();
      const end = new Date(t.updated_at || t.created_at).getTime();
      if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return null;
      return (end - start) / 3600000;
    })
    .filter((value): value is number => value != null);
  if (hours.length === 0) return "Average unavailable";
  const avg = hours.reduce((sum, value) => sum + value, 0) / hours.length;
  const days = Math.floor(avg / 24);
  const remHours = Math.round(avg % 24);
  if (days <= 0) return `Average ${remHours} hours`;
  return `Average ${days} day${days === 1 ? "" : "s"} ${remHours} hours`;
}

function isThisMonth(iso: string): boolean {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return false;
  const now = new Date();
  return (
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth()
  );
}

export function StockTransferView() {
  const {
    transfers,
    loading,
    page,
    setPage,
    lastPage,
    total,
    statusCounts,
    fetchTransfers,
  } = useTransfersStore();
  const warehouses = useInventoryStore((s) => s.warehouses);
  const selectedWarehouseId = useInventoryStore((s) => s.selectedWarehouseId);
  const fetchWarehouses = useInventoryStore((s) => s.fetchWarehouses);
  const [search, setSearch] = React.useState("");
  const [debouncedSearch] = useDebounce(search, 400);
  const [statusFilter, setStatusFilter] = React.useState<StatusFilter>("all");
  const [fromWarehouseId, setFromWarehouseId] = React.useState("all");
  const [toWarehouseId, setToWarehouseId] = React.useState("all");

  React.useEffect(() => {
    setToWarehouseId(
      selectedWarehouseId === "all" ? "all" : selectedWarehouseId,
    );
  }, [selectedWarehouseId]);
  const [selected, setSelected] = React.useState<TransferHistoryEntry | null>(
    null,
  );
  const [sheetReadOnly, setSheetReadOnly] = React.useState(true);
  const [receiveTarget, setReceiveTarget] =
    React.useState<TransferHistoryEntry | null>(null);

  React.useEffect(() => {
    void fetchWarehouses({ per_page: 100 });
  }, [fetchWarehouses]);

  React.useEffect(() => {
    setPage(1);
  }, [debouncedSearch, statusFilter, fromWarehouseId, toWarehouseId, setPage]);

  React.useEffect(() => {
    void fetchTransfers({
      page,
      per_page: 20,
      search: debouncedSearch.trim() || undefined,
      status: statusFilter === "all" ? undefined : statusFilter,
      from_warehouse_id:
        fromWarehouseId === "all" ? undefined : Number(fromWarehouseId),
      to_warehouse_id:
        toWarehouseId === "all" ? undefined : Number(toWarehouseId),
    });
  }, [
    page,
    debouncedSearch,
    statusFilter,
    fromWarehouseId,
    toWarehouseId,
    fetchTransfers,
  ]);

  const summary = React.useMemo(() => {
    const waitingRows = transfers.filter(
      (t) => rowStatus(t).label === "Waiting for approval",
    );
    const onRoadRows = transfers.filter(
      (t) => rowStatus(t).label === "On the road",
    );
    const receivedRows = transfers.filter((t) =>
      rowStatus(t).label.startsWith("Received"),
    );
    const receivedMonth = receivedRows.filter((t) =>
      isThisMonth(
        t.received_at || t.status_changed_at || t.updated_at || t.created_at,
      ),
    );
    const short = transfers.filter(
      (t) => shortCount(t) > 0 || Boolean(t.short_or_damaged),
    );
    const unitsMoving = onRoadRows.reduce(
      (sum, t) => sum + (Number(t.total_units) || itemQty(t)),
      0,
    );
    return {
      waitingCount:
        statusCounts?.waiting_for_approval ?? waitingRows.length,
      waitingHint: oldestWaitingLabel(transfers),
      onRoadCount: statusCounts?.on_the_road ?? onRoadRows.length,
      onRoadHint: `${unitsMoving} units moving`,
      receivedCount: statusCounts?.received ?? receivedMonth.length,
      receivedHint: averageReceiveLabel(
        receivedMonth.length > 0 ? receivedMonth : receivedRows,
      ),
      shortCount: short.length,
    };
  }, [transfers, statusCounts]);

  const openSheet = (
    transfer: TransferHistoryEntry,
    options?: { readOnly?: boolean },
  ) => {
    setSheetReadOnly(options?.readOnly ?? true);
    setSelected(transfer);
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          icon={<Clock3 className="size-4 text-[#F79009]" />}
          label="Waiting for approval"
          value={String(summary.waitingCount)}
          hint={summary.waitingHint}
          hintClass="text-[#B54708]"
        />
        <SummaryCard
          icon={<Truck className="size-4 text-primary" />}
          label="On the road"
          value={String(summary.onRoadCount)}
          hint={summary.onRoadHint}
        />
        <SummaryCard
          icon={<CheckCircle2 className="size-4 text-[#12B76A]" />}
          label="Received"
          value={String(summary.receivedCount)}
          hint={summary.receivedHint}
        />
        <SummaryCard
          icon={<AlertTriangle className="size-4 text-[#F04438]" />}
          label="Short or damaged"
          value={String(summary.shortCount)}
          hint="Logged in Audit Log"
          hintClass="text-[#B42318]"
        />
      </div>

      <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
        <div className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-lg border border-[#E4E6EB] bg-white px-3 xl:max-w-[360px]">
          <Search className="size-4 shrink-0 text-[#98A2B3]" />
          <Input
            className="h-9 border-0 p-0 shadow-none placeholder:text-[#98A2B3] focus-visible:ring-0"
            placeholder="Search TR number, product or person"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center rounded-xl bg-[#F2F4F7] p-1">
            {STATUS_FILTERS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setStatusFilter(item.id)}
                className={cn(
                  "h-8 rounded-lg px-3 text-[13px] font-medium whitespace-nowrap transition-colors",
                  statusFilter === item.id
                    ? "bg-white font-semibold text-primary shadow-sm"
                    : "text-[#475467] hover:text-[#101828]",
                )}
              >
                {item.label}
              </button>
            ))}
          </div>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <Select value={fromWarehouseId} onValueChange={setFromWarehouseId}>
              <SelectTrigger
                size="sm"
                className="h-9 rounded-lg border border-[#E4E6EB] bg-white px-3 text-[13px] font-medium text-[#344054] shadow-none focus-visible:ring-0"
              >
                <MapPin className="size-3.5 text-[#667085]" />
                <SelectValue placeholder="From warehouse" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All sources</SelectItem>
                {warehouses.map((warehouse) => (
                  <SelectItem
                    key={`from-${warehouse.id}`}
                    value={String(warehouse.id)}
                  >
                    From {warehouse.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={toWarehouseId} onValueChange={setToWarehouseId}>
              <SelectTrigger
                size="sm"
                className="h-9 rounded-lg border border-[#E4E6EB] bg-white px-3 text-[13px] font-medium text-[#344054] shadow-none focus-visible:ring-0"
              >
                <SelectValue placeholder="To warehouse" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All destinations</SelectItem>
                {warehouses.map((warehouse) => (
                  <SelectItem
                    key={`to-${warehouse.id}`}
                    value={String(warehouse.id)}
                  >
                    To {warehouse.name}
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
        ) : transfers.length === 0 ? (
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
                  <th className="px-3 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {transfers.map((t) => {
                  const status = rowStatus(t);
                  const person = personName(t);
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
                            "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium",
                            status.className,
                          )}
                        >
                          <span
                            className={cn(
                              "size-1.5 rounded-full",
                              status.dotClass,
                            )}
                          />
                          {status.label}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-[13px] text-[#667085]">
                        {updatedLabel(t, status.label)}
                      </td>
                      <td className="px-3 py-3 text-right">
                        {status.label === "On the road" ? (
                          <button
                            type="button"
                            onClick={() => setReceiveTarget(t)}
                            className="inline-flex h-9 min-w-[88px] items-center justify-center rounded-lg border border-[#D0D5DD] bg-white px-3.5 text-[13px] font-medium text-[#344054] hover:bg-[#F9FAFB]"
                          >
                            Receive
                          </button>
                        ) : status.label === "Waiting for approval" ? (
                          <button
                            type="button"
                            onClick={() => openSheet(t, { readOnly: false })}
                            className="inline-flex h-9 min-w-[88px] items-center justify-center rounded-lg bg-primary px-3.5 text-[13px] font-medium text-white hover:bg-primary/90"
                          >
                            Review
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openSheet(t)}
                            className="inline-flex h-9 min-w-[88px] items-center justify-center rounded-lg border border-[#D0D5DD] bg-white px-3.5 text-[13px] font-medium text-[#344054] hover:bg-[#F9FAFB]"
                          >
                            View
                          </button>
                        )}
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
            Showing {transfers.length} of {total || transfers.length} transfers
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="h-9 rounded-lg border border-[#E4E6EB] px-3 text-[13px] text-[#344054] disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= lastPage}
              onClick={() => setPage((p) => Math.min(lastPage, p + 1))}
              className="h-9 rounded-lg border border-[#E4E6EB] px-3 text-[13px] text-[#344054] disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      <TransferDetailSheet
        transfer={selected}
        open={selected != null}
        readOnly={sheetReadOnly}
        onClose={() => setSelected(null)}
        onReceive={(t) => setReceiveTarget(t)}
      />
      <ReceiveTransferModal
        transfer={receiveTarget}
        open={receiveTarget != null}
        onClose={() => setReceiveTarget(null)}
      />
    </div>
  );
}

function SummaryCard({
  icon,
  label,
  value,
  hint,
  hintClass,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  hint: string;
  hintClass?: string;
}) {
  return (
    <div className="rounded-xl border border-[#E4E6EB] bg-white px-4 py-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[12px] font-medium text-[#667085]">{label}</p>
          <p className="mt-1 text-[28px] font-semibold leading-none text-[#101828]">
            {value}
          </p>
          <p className={cn("mt-2 text-[12px] text-[#667085]", hintClass)}>
            {hint}
          </p>
        </div>
        <span className="flex size-8 items-center justify-center rounded-lg bg-[#F9FAFB]">
          {icon}
        </span>
      </div>
    </div>
  );
}
