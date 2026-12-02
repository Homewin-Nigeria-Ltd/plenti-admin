"use client";

import * as React from "react";
import api from "@/lib/api";
import { INVENTORY_API } from "@/data/inventory";
import type { AuditLogEntry, AuditLogResponse } from "@/types/InventoryTypes";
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

function detailString(details: Record<string, unknown>, key: string): string | null {
  const value = details?.[key];
  if (typeof value === "string" && value.trim()) return value;
  if (typeof value === "number") return String(value);
  return null;
}

function refFor(entry: AuditLogEntry): string {
  if (entry.batch_number) return entry.batch_number;
  const fromDetails =
    detailString(entry.details, "batch_number") ||
    detailString(entry.details, "reference") ||
    detailString(entry.details, "order_number");
  if (fromDetails) return fromDetails;
  return `AUD-${entry.id}`;
}

function qtyLabel(change: number | null | undefined): { text: string; className: string } {
  const value = Number(change) || 0;
  if (value > 0) return { text: `+${value}`, className: "text-[#027A48] font-semibold" };
  if (value < 0) return { text: String(value), className: "text-[#B42318] font-semibold" };
  return { text: "0", className: "text-[#667085]" };
}

function isToday(iso: string): boolean {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return false;
  const now = new Date();
  return (
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate()
  );
}

export function AuditLogView() {
  const [entries, setEntries] = React.useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [page, setPage] = React.useState(1);
  const [lastPage, setLastPage] = React.useState(1);
  const [total, setTotal] = React.useState(0);
  const [search, setSearch] = React.useState("");
  const [movementFilter, setMovementFilter] = React.useState("all");
  const [todayOnly, setTodayOnly] = React.useState(false);
  const [selected, setSelected] = React.useState<AuditLogEntry | null>(null);

  const fetchAuditLog = React.useCallback(async (pageNum: number) => {
    setLoading(true);
    try {
      const { data } = await api.get<AuditLogResponse>(INVENTORY_API.auditLog, {
        params: { page: pageNum, per_page: 20 },
      });
      if (data?.status === "success" && data?.data) {
        setEntries(data.data.data ?? []);
        setLastPage(data.data.last_page ?? 1);
        setTotal(data.data.total ?? 0);
      } else {
        setEntries([]);
      }
    } catch (err) {
      console.error("Audit log fetch error:", err);
      toast.error("Failed to load audit log");
      setEntries([]);
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    fetchAuditLog(page);
  }, [page, fetchAuditLog]);

  const stockInToday = entries
    .filter((e) => e.action_type === "stock_in" && isToday(e.created_at))
    .reduce((sum, e) => sum + (Number(e.quantity_change) || 0), 0);
  const stockOutToday = entries
    .filter(
      (e) =>
        isToday(e.created_at) &&
        ["sold", "stock_out", "stock_transfer"].includes(e.action_type),
    )
    .reduce((sum, e) => sum + Math.abs(Number(e.quantity_change) || 0), 0);
  const transfersToday = entries.filter(
    (e) =>
      isToday(e.created_at) &&
      (e.action_type === "stock_transfer" || e.action_type === "transfer_status_update"),
  ).length;
  const adjustmentsToday = entries.filter(
    (e) =>
      isToday(e.created_at) &&
      (e.action_type === "adjustment" || e.action_type === "damaged"),
  ).length;

  const visible = entries.filter((entry) => {
    const hay = `${entry.product?.name ?? ""} ${entry.warehouse?.name ?? ""} ${entry.user?.name ?? ""} ${refFor(entry)} ${entry.description}`.toLowerCase();
    if (search.trim() && !hay.includes(search.trim().toLowerCase())) return false;
    if (todayOnly && !isToday(entry.created_at)) return false;
    if (movementFilter !== "all" && entry.action_type !== movementFilter) return false;
    return true;
  });

  const movements = Array.from(new Set(entries.map((e) => e.action_type))).filter(Boolean);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Stock in today"
          value={`${stockInToday >= 0 ? "+" : ""}${stockInToday} units`}
          hint="From this page"
          valueClass="text-[#027A48]"
        />
        <StatCard
          label="Stock out today"
          value={`${stockOutToday > 0 ? "−" : ""}${stockOutToday} units`}
          hint="Orders and transfers"
          valueClass="text-[#B42318]"
        />
        <StatCard label="Transfers" value={String(transfersToday)} hint="Between warehouses" />
        <StatCard
          label="Adjustments & write-offs"
          value={String(adjustmentsToday)}
          hint="Need a reason note"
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
          <button
            type="button"
            onClick={() => setTodayOnly((v) => !v)}
            className={cn(
              "h-9 rounded-lg border px-3 text-[13px] font-medium",
              todayOnly
                ? "border-[#0B1E66] bg-[#EEF2FF] text-[#0B1E66]"
                : "border-[#EAECF0] bg-white text-[#344054]",
            )}
          >
            Today
          </button>
          <select
            value={movementFilter}
            onChange={(e) => setMovementFilter(e.target.value)}
            className="h-9 rounded-lg border border-[#EAECF0] bg-white px-3 text-[13px] text-[#344054]"
          >
            <option value="all">All movements</option>
            {movements.map((m) => (
              <option key={m} value={m}>
                {movementLabel(m).label}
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
        ) : visible.length === 0 ? (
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
              {visible.map((entry) => {
                const clock = formatClock(entry.created_at);
                const movement = movementLabel(entry.action_type);
                const qty = qtyLabel(entry.quantity_change);
                const person = entry.user?.name ?? "System";
                return (
                  <tr
                    key={entry.id}
                    className="cursor-pointer border-b border-[#EAECF0] last:border-0 hover:bg-[#F9FAFB]"
                    onClick={() => setSelected(entry)}
                  >
                    <td className="px-4 py-3">
                      <p className="text-[13px] font-medium text-[#101828]">{clock.time}</p>
                      <p className="text-[12px] text-[#98A2B3]">{clock.day}</p>
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium",
                          movement.className,
                        )}
                      >
                        <span className={cn("size-1.5 rounded-full", movement.dotClass)} />
                        {movement.label}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <p className="text-[13px] font-medium text-[#101828]">
                        {entry.product?.name ?? "—"}
                      </p>
                      <p className="text-[12px] text-[#98A2B3]">
                        {entry.product?.sku || entry.description}
                      </p>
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
                    <td className="px-3 py-3 text-[13px] text-[#667085]">{refFor(entry)}</td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-2">
                        <span className="flex size-6 items-center justify-center rounded-full bg-[#EEF2FF] text-[10px] font-semibold text-[#0B1E66]">
                          {initials(person)}
                        </span>
                        <span className="text-[13px] text-[#344054]">{person}</span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <div className="flex items-center justify-between gap-4 flex-wrap">
        <p className="text-[#667085] text-sm">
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
      <p className={cn("mt-1 text-[22px] font-semibold leading-7 text-[#101828]", valueClass)}>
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
    return <SlideOver open={false} onClose={onClose} title="Receipt">{null}</SlideOver>;
  }

  const movement = movementLabel(entry.action_type);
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
                {entry.warehouse?.name ?? "Warehouse"} · {relativeTimeLabel(entry.created_at)} ·{" "}
                {person}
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

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 space-y-5">
          <div className="rounded-xl border border-[#EAECF0] bg-[#F9FAFB] p-4">
            <p className="text-[13px] text-[#667085]">{entry.description}</p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Meta label="Product" value={entry.product?.name ?? "—"} />
            <Meta label="SKU" value={entry.product?.sku ?? "—"} />
            <Meta label="Warehouse" value={entry.warehouse?.name ?? "—"} />
            <Meta label="Batch" value={entry.batch_number ?? detailString(details, "batch_number") ?? "—"} />
            <Meta label="Qty change" value={qty.text} valueClass={qty.className} />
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
                      {typeof value === "object" ? JSON.stringify(value) : String(value)}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          <div>
            <p className="mb-2 text-[13px] font-semibold text-[#101828]">Record trail</p>
            <ol className="space-y-3">
              <li className="flex items-start gap-3">
                <span className="mt-1 size-2.5 rounded-full bg-[#12B76A]" />
                <div>
                  <p className="text-[13px] text-[#344054]">{entry.description}</p>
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
      <p className={cn("mt-0.5 text-[13px] font-medium text-[#101828]", valueClass)}>
        {value}
      </p>
    </div>
  );
}
