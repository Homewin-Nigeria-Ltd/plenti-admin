"use client";

import * as React from "react";
import { useDebounce } from "use-debounce";
import api from "@/lib/api";
import { INVENTORY_API } from "@/data/inventory";
import type {
  AuditLogEntry,
  AuditLogResponse,
  AuditLogSummary,
  AuditLogSummaryResponse,
} from "@/types/InventoryTypes";
import { useInventoryStore } from "@/store/useInventoryStore";
import { Input } from "@/components/ui/input";
import { SlideOver } from "@/components/common/SlideOver";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { Search } from "lucide-react";
import {
  formatClock,
  initials,
  movementLabel,
  relativeTimeLabel,
} from "./inventoryView";

const RANGE_OPTIONS = [
  { value: "today", label: "Today" },
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
  { value: "90d", label: "Last 90 days" },
  { value: "all", label: "All time" },
] as const;

const MOVEMENT_OPTIONS = [
  { value: "all", label: "All movements" },
  { value: "stock_in", label: "Stock in" },
  { value: "sold", label: "Sold" },
  { value: "returned", label: "Returned" },
  { value: "transfer_in", label: "Transfer in" },
  { value: "transfer_out", label: "Transfer out" },
  { value: "adjustment", label: "Adjustment" },
] as const;

type RangeValue = (typeof RANGE_OPTIONS)[number]["value"];

type RecorderOption = {
  id: number;
  name: string;
};

const EMPTY_SUMMARY: AuditLogSummary = {
  stock_in: { units: 0, deliveries: 0 },
  stock_out: { units: 0, orders: 0 },
  transfers: { count: 0 },
  adjustments: { count: 0 },
};

function detailString(
  details: Record<string, unknown> | null | undefined,
  key: string,
): string | null {
  const value = details?.[key];
  if (typeof value === "string" && value.trim()) return value;
  if (typeof value === "number") return String(value);
  return null;
}

function entryMovement(entry: AuditLogEntry): string {
  return entry.movement || entry.action_type || "";
}

function refFor(entry: AuditLogEntry): string {
  if (entry.batch_number) return entry.batch_number;
  const fromDetails =
    detailString(entry.details, "batch_number") ||
    detailString(entry.details, "reference") ||
    detailString(entry.details, "order_number") ||
    detailString(entry.details, "invoice") ||
    detailString(entry.details, "transfer_id");
  if (fromDetails) {
    const transferId = detailString(entry.details, "transfer_id");
    if (transferId && fromDetails === transferId) return `TR-${transferId}`;
    return fromDetails;
  }
  return `AUD-${entry.id}`;
}

function qtyLabel(change: number | null | undefined): {
  text: string;
  className: string;
} {
  const value = Number(change) || 0;
  if (value > 0)
    return { text: `+${value}`, className: "text-[#027A48] font-semibold" };
  if (value < 0)
    return { text: String(value), className: "text-[#B42318] font-semibold" };
  return { text: "0", className: "text-[#667085]" };
}

function filterSelectClassName(): string {
  return "h-10 rounded-lg border border-[#EAECF0] bg-white px-3 text-[13px] text-[#344054]";
}

export function AuditLogView() {
  const warehouses = useInventoryStore((s) => s.warehouses);
  const selectedWarehouseId = useInventoryStore((s) => s.selectedWarehouseId);
  const setSelectedWarehouseId = useInventoryStore(
    (s) => s.setSelectedWarehouseId,
  );
  const fetchWarehouses = useInventoryStore((s) => s.fetchWarehouses);

  const [entries, setEntries] = React.useState<AuditLogEntry[]>([]);
  const [summary, setSummary] = React.useState<AuditLogSummary>(EMPTY_SUMMARY);
  const [recorders, setRecorders] = React.useState<RecorderOption[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [page, setPage] = React.useState(1);
  const [lastPage, setLastPage] = React.useState(1);
  const [total, setTotal] = React.useState(0);
  const [search, setSearch] = React.useState("");
  const [debouncedSearch] = useDebounce(search, 400);
  const [range, setRange] = React.useState<RangeValue>("today");
  const [warehouseId, setWarehouseId] = React.useState(
    selectedWarehouseId === "all" ? "all" : selectedWarehouseId,
  );
  const [movementFilter, setMovementFilter] = React.useState("all");
  const [userFilter, setUserFilter] = React.useState("all");
  const [selected, setSelected] = React.useState<AuditLogEntry | null>(null);

  React.useEffect(() => {
    setWarehouseId(
      selectedWarehouseId === "all" ? "all" : selectedWarehouseId,
    );
  }, [selectedWarehouseId]);

  React.useEffect(() => {
    void fetchWarehouses({ per_page: 100 });
  }, [fetchWarehouses]);

  React.useEffect(() => {
    let cancelled = false;
    api
      .get<{
        data?: Array<
          | string
          | {
              id?: number | string | null;
              name?: string | null;
              full_name?: string | null;
            }
        >;
      }>(INVENTORY_API.getWarehouseManagersList)
      .then(({ data }) => {
        if (cancelled) return;
        const list = Array.isArray(data?.data) ? data.data : [];
        const options = list
          .map((entry): RecorderOption | null => {
            if (typeof entry === "string") return null;
            const id = Number(entry?.id);
            const name = (entry?.name ?? entry?.full_name ?? "").trim();
            if (!Number.isFinite(id) || id <= 0 || !name) return null;
            return { id, name };
          })
          .filter((entry): entry is RecorderOption => entry !== null);
        setRecorders(
          Array.from(new Map(options.map((item) => [item.id, item])).values()),
        );
      })
      .catch((error) => {
        if (cancelled) return;
        console.error("Audit log recorders fetch error:", error);
        setRecorders([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const listParams = React.useMemo(() => {
    const params: Record<string, string | number> = {
      page,
      range,
    };
    const q = debouncedSearch.trim();
    if (q) params.search = q;
    if (warehouseId !== "all") params.warehouse_id = Number(warehouseId);
    if (movementFilter !== "all") params.movement = movementFilter;
    if (userFilter === "system") params.user_id = "";
    else if (userFilter !== "all") params.user_id = Number(userFilter);
    return params;
  }, [page, range, debouncedSearch, warehouseId, movementFilter, userFilter]);

  const summaryParams = React.useMemo(() => {
    const params: Record<string, string | number> = { range };
    if (warehouseId !== "all") params.warehouse_id = Number(warehouseId);
    return params;
  }, [range, warehouseId]);

  const fetchSummary = React.useCallback(async () => {
    try {
      const { data } = await api.get<AuditLogSummaryResponse>(
        INVENTORY_API.auditLogSummary,
        { params: summaryParams },
      );
      const payload = data?.data;
      if (!payload) {
        setSummary(EMPTY_SUMMARY);
        return;
      }
      setSummary({
        stock_in: {
          units: Number(payload.stock_in?.units) || 0,
          deliveries: Number(payload.stock_in?.deliveries) || 0,
        },
        stock_out: {
          units: Number(payload.stock_out?.units) || 0,
          orders: Number(payload.stock_out?.orders) || 0,
        },
        transfers: {
          count: Number(payload.transfers?.count) || 0,
        },
        adjustments: {
          count: Number(payload.adjustments?.count) || 0,
        },
      });
    } catch (err) {
      console.error("Audit log summary fetch error:", err);
      setSummary(EMPTY_SUMMARY);
    }
  }, [summaryParams]);

  const fetchAuditLog = React.useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get<AuditLogResponse>(INVENTORY_API.auditLog, {
        params: listParams,
      });
      const payload = data?.data;
      const rows = Array.isArray(payload?.data) ? payload.data : [];
      setEntries(rows);
      setLastPage(Number(payload?.last_page) || 1);
      setTotal(Number(payload?.total) || 0);
    } catch (err) {
      console.error("Audit log fetch error:", err);
      toast.error("Failed to load audit log");
      setEntries([]);
      setLastPage(1);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [listParams]);

  React.useEffect(() => {
    void fetchSummary();
  }, [fetchSummary]);

  React.useEffect(() => {
    void fetchAuditLog();
  }, [fetchAuditLog]);

  React.useEffect(() => {
    setPage(1);
  }, [debouncedSearch, range, warehouseId, movementFilter, userFilter]);

  const stockInUnits = summary.stock_in.units;
  const stockOutUnits = summary.stock_out.units;
  const transfersCount = summary.transfers.count;
  const adjustmentsCount = summary.adjustments.count;
  const stockInLabel = range === "today" ? "Stock in today" : "Stock in";
  const stockOutLabel = range === "today" ? "Stock out today" : "Stock out";

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label={stockInLabel}
          value={`${stockInUnits >= 0 ? "+" : ""}${stockInUnits} units`}
          hint={`${summary.stock_in.deliveries} deliver${summary.stock_in.deliveries === 1 ? "y" : "ies"}`}
          valueClass="text-[#027A48]"
        />
        <StatCard
          label={stockOutLabel}
          value={`${stockOutUnits > 0 ? "−" : ""}${stockOutUnits} units`}
          hint={`${summary.stock_out.orders} order${summary.stock_out.orders === 1 ? "" : "s"}`}
        />
        <StatCard
          label="Transfers"
          value={String(transfersCount)}
          hint="between warehouses"
        />
        <StatCard
          label="Adjustments & write-offs"
          value={String(adjustmentsCount)}
          hint="need a reason note"
          valueClass="text-[#B54708]"
        />
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex h-10 max-w-md flex-1 items-center gap-2 rounded-lg border border-[#EAECF0] bg-white px-3">
          <Search className="size-4 text-[#98A2B3]" />
          <Input
            className="h-9 border-0 p-0 shadow-none placeholder:text-[#98A2B3] focus-visible:ring-0"
            placeholder="Product, reference or person"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={range}
            onChange={(e) => setRange(e.target.value as RangeValue)}
            className={filterSelectClassName()}
            aria-label="Date range"
          >
            {RANGE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <select
            value={warehouseId}
            onChange={(e) => {
              const next = e.target.value;
              setWarehouseId(next);
              setSelectedWarehouseId(next);
            }}
            className={filterSelectClassName()}
            aria-label="Warehouse"
          >
            <option value="all">All warehouses</option>
            {warehouses.map((warehouse) => (
              <option key={warehouse.id} value={String(warehouse.id)}>
                {warehouse.name}
              </option>
            ))}
          </select>
          <select
            value={movementFilter}
            onChange={(e) => setMovementFilter(e.target.value)}
            className={filterSelectClassName()}
            aria-label="Movement"
          >
            {MOVEMENT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <select
            value={userFilter}
            onChange={(e) => setUserFilter(e.target.value)}
            className={filterSelectClassName()}
            aria-label="Recorded by"
          >
            <option value="all">Anyone</option>
            <option value="system">System</option>
            {recorders.map((person) => (
              <option key={person.id} value={String(person.id)}>
                {person.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-[#EAECF0] bg-white">
        {loading ? (
          <p className="px-4 py-10 text-center text-sm text-[#667085]">
            Loading audit log...
          </p>
        ) : entries.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-[#667085]">
            No audit log entries found.
          </p>
        ) : (
          <table className="min-w-[1080px] w-full text-left">
            <thead>
              <tr className="border-b border-[#EAECF0] text-[12px] font-medium text-[#667085]">
                <th className="px-4 py-3">When</th>
                <th className="px-3 py-3">Movement</th>
                <th className="px-3 py-3">Product</th>
                <th className="px-3 py-3">Warehouse</th>
                <th className="px-3 py-3">Qty</th>
                <th className="px-3 py-3">Balance</th>
                <th className="px-3 py-3">Ref</th>
                <th className="px-3 py-3">Recorded by</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry) => {
                const clock = formatClock(entry.created_at);
                const movement = movementLabel(entryMovement(entry));
                const qty = qtyLabel(entry.quantity_change);
                const person = entry.user?.name ?? "System";
                const subtitle =
                  entry.description?.trim() ||
                  entry.product?.sku ||
                  "—";
                return (
                  <tr
                    key={entry.id}
                    className="cursor-pointer border-b border-[#EAECF0] last:border-0 hover:bg-[#F9FAFB]"
                    onClick={() => setSelected(entry)}
                  >
                    <td className="px-4 py-3">
                      <p className="text-[13px] font-medium text-[#101828]">
                        {clock.time}
                      </p>
                      <p className="text-[12px] text-[#98A2B3]">{clock.day}</p>
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium",
                          movement.className,
                        )}
                      >
                        <span
                          className={cn("size-1.5 rounded-full", movement.dotClass)}
                        />
                        {movement.label}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <p className="text-[13px] font-medium text-[#101828]">
                        {entry.product?.name ?? "—"}
                      </p>
                      <p className="text-[12px] text-[#98A2B3]">{subtitle}</p>
                    </td>
                    <td className="px-3 py-3 text-[13px] text-[#344054]">
                      {entry.warehouse?.name ?? "—"}
                    </td>
                    <td className={cn("px-3 py-3 text-[13px]", qty.className)}>
                      {qty.text}
                    </td>
                    <td className="px-3 py-3 text-[13px] text-[#344054]">
                      {entry.new_quantity ?? "—"}
                    </td>
                    <td className="px-3 py-3 text-[13px] font-medium text-primary">
                      {refFor(entry)}
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-2">
                        <span className="flex size-6 items-center justify-center rounded-full bg-[#EEF2FF] text-[10px] font-semibold text-[#0B1E66]">
                          {initials(person)}
                        </span>
                        <span className="text-[13px] text-[#344054]">
                          {person}
                        </span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-sm text-[#667085]">
          Showing page {page} of {lastPage} ({total} entries)
        </p>
        {lastPage > 1 ? (
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="h-9 rounded-lg border border-[#EAECF0] px-3 text-[13px] disabled:opacity-50"
            >
              Previous
            </button>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(lastPage, p + 1))}
              disabled={page >= lastPage}
              className="h-9 rounded-lg border border-[#EAECF0] px-3 text-[13px] disabled:opacity-50"
            >
              Next
            </button>
          </div>
        ) : null}
      </div>

      <AuditReceiptSheet entry={selected} onClose={() => setSelected(null)} />
    </div>
  );
}

function StatCard({
  label,
  value,
  hint,
  valueClass,
}: {
  label: string;
  value: string;
  hint: string;
  valueClass?: string;
}) {
  return (
    <div className="rounded-xl border border-[#EAECF0] bg-white p-4">
      <p className="text-[12px] text-[#667085]">{label}</p>
      <p
        className={cn(
          "mt-1 text-[22px] font-semibold leading-7 text-[#101828]",
          valueClass,
        )}
      >
        {value}
      </p>
      <p className="mt-1 text-[12px] text-[#667085]">{hint}</p>
    </div>
  );
}

function AuditReceiptSheet({
  entry,
  onClose,
}: {
  entry: AuditLogEntry | null;
  onClose: () => void;
}) {
  if (!entry) {
    return (
      <SlideOver open={false} onClose={onClose} title="Receipt">
        {null}
      </SlideOver>
    );
  }

  const movement = movementLabel(entryMovement(entry));
  const qty = qtyLabel(entry.quantity_change);
  const person = entry.user?.name ?? "System";
  const details = entry.details ?? {};
  const detailRows = Object.entries(details).filter(
    ([, value]) => value !== null && value !== undefined && value !== "",
  );

  return (
    <SlideOver
      open={entry != null}
      onClose={onClose}
      title={refFor(entry)}
      widthClass="sm:max-w-[520px]"
    >
      <div className="flex h-full min-h-0 flex-col">
        <div className="border-b border-[#EAECF0] px-5 py-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-[18px] font-semibold text-[#101828]">
                  {refFor(entry)}
                </h2>
                <span
                  className={cn(
                    "inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium",
                    movement.className,
                  )}
                >
                  {movement.label}
                </span>
              </div>
              <p className="mt-1 text-[13px] text-[#667085]">
                {entry.warehouse?.name ?? "Warehouse"} ·{" "}
                {relativeTimeLabel(entry.created_at)} · {person}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="text-[13px] font-medium text-[#667085]"
            >
              Close
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5">
          <div className="rounded-xl border border-[#EAECF0] bg-[#F9FAFB] p-4">
            <p className="text-[13px] text-[#667085]">{entry.description}</p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Meta label="Product" value={entry.product?.name ?? "—"} />
            <Meta label="SKU" value={entry.product?.sku ?? "—"} />
            <Meta label="Warehouse" value={entry.warehouse?.name ?? "—"} />
            <Meta
              label="Batch"
              value={
                entry.batch_number ??
                detailString(details, "batch_number") ??
                "—"
              }
            />
            <Meta
              label="Qty change"
              value={qty.text}
              valueClass={qty.className}
            />
            <Meta
              label="Balance"
              value={`${entry.previous_quantity ?? "—"} → ${entry.new_quantity ?? "—"}`}
            />
            <Meta label="Recorded by" value={person} />
            <Meta
              label="When"
              value={new Date(entry.created_at).toLocaleString("en-NG", {
                day: "numeric",
                month: "short",
                year: "numeric",
                hour: "numeric",
                minute: "2-digit",
              })}
            />
          </div>

          {detailRows.length > 0 ? (
            <div>
              <p className="mb-2 text-[13px] font-semibold text-[#101828]">
                Transaction details
              </p>
              <div className="overflow-hidden rounded-xl border border-[#EAECF0]">
                {detailRows.map(([key, value]) => (
                  <div
                    key={key}
                    className="flex items-start justify-between gap-3 border-b border-[#EAECF0] px-4 py-2.5 last:border-0"
                  >
                    <p className="text-[12px] text-[#667085]">
                      {key.replace(/_/g, " ")}
                    </p>
                    <p className="max-w-[60%] text-right text-[13px] text-[#101828]">
                      {typeof value === "object"
                        ? JSON.stringify(value)
                        : String(value)}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          <div>
            <p className="mb-2 text-[13px] font-semibold text-[#101828]">
              Record trail
            </p>
            <ol className="space-y-3">
              <li className="flex items-start gap-3">
                <span className="mt-1 size-2.5 rounded-full bg-[#12B76A]" />
                <div>
                  <p className="text-[13px] text-[#344054]">
                    {entry.description}
                  </p>
                  <p className="text-[12px] text-[#98A2B3]">
                    {person} · {relativeTimeLabel(entry.created_at)}
                  </p>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <span className="mt-1 size-2.5 rounded-full bg-[#12B76A]" />
                <div>
                  <p className="text-[13px] text-[#344054]">
                    Receipt {refFor(entry)} created
                  </p>
                  <p className="text-[12px] text-[#98A2B3]">{person}</p>
                </div>
              </li>
            </ol>
          </div>
        </div>
      </div>
    </SlideOver>
  );
}

function Meta({
  label,
  value,
  valueClass,
}: {
  label: string;
  value: string;
  valueClass?: string;
}) {
  return (
    <div className="rounded-xl border border-[#EAECF0] px-3 py-2.5">
      <p className="text-[11px] text-[#98A2B3]">{label}</p>
      <p
        className={cn(
          "mt-0.5 text-[13px] font-medium text-[#101828]",
          valueClass,
        )}
      >
        {value}
      </p>
    </div>
  );
}
