"use client";

import * as React from "react";
import Image from "next/image";
import api from "@/lib/api";
import { INVENTORY_API } from "@/data/inventory";
import type {
  ReorderRecommendationsResponse,
  RestockRecommendationItem,
  StockAlertItem,
  StockAlertsResponse,
  StockAlertStatus,
} from "@/types/InventoryTypes";
import { useInventoryStore } from "@/store/useInventoryStore";
import { useSuppliersStore } from "@/store/useSuppliersStore";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { Info, MapPin, Package, Settings2 } from "lucide-react";
import { naira, normalizeReorderRecommendation } from "./inventoryView";
import { InventoryAlertSettingsModal } from "./InventoryAlertSettingsModal";
import { ReorderRequestModal } from "./ReorderRequestModal";

type AlertFilter = "all" | "out_of_stock" | "low_stock" | "too_much_stock";
type AlertsTab = "alerts" | "reorder";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function recommendationKey(row: RestockRecommendationItem): string {
  return `${row.product_id}-${row.warehouse_id ?? row.warehouse_name ?? "any"}-${row.supplier}`;
}

function statusToFilter(status: string): AlertFilter {
  if (status === "out_of_stock") return "out_of_stock";
  if (status === "too_much_stock") return "too_much_stock";
  return "low_stock";
}

function lastsLabel(row: StockAlertItem): string {
  if (row.lasts_days === 0 || row.current_stock <= 0) return "Sold out";
  if (row.lasts_days == null) return "No recent sales";
  const days = Number(row.lasts_days);
  if (!Number.isFinite(days)) return "—";
  return `${days} day${days === 1 ? "" : "s"}`;
}

function actionLabel(row: StockAlertItem): string {
  if (row.pending_transfer?.request_ref) {
    return row.pending_transfer.request_ref;
  }
  const status = statusToFilter(String(row.status));
  if (status === "out_of_stock" || status === "low_stock") {
    if (row.transfer_from?.warehouse?.name) {
      return `Transfer from ${row.transfer_from.warehouse.name}`;
    }
    return status === "out_of_stock" ? "Transfer" : "Reorder";
  }
  return "Promote";
}

function normalizeAlertItem(raw: unknown): StockAlertItem | null {
  if (!isRecord(raw)) return null;
  const productId = Number(raw.product_id ?? raw.id);
  if (!Number.isFinite(productId) || productId <= 0) return null;
  const warehouseRaw = isRecord(raw.warehouse) ? raw.warehouse : null;
  const warehouseId = Number(warehouseRaw?.id ?? raw.warehouse_id);
  const warehouseName =
    typeof warehouseRaw?.name === "string"
      ? warehouseRaw.name
      : typeof raw.warehouse_name === "string"
        ? raw.warehouse_name
        : "Warehouse";
  const transferFrom = isRecord(raw.transfer_from)
    ? {
        warehouse: {
          id: Number(
            isRecord(raw.transfer_from.warehouse)
              ? raw.transfer_from.warehouse.id
              : 0,
          ),
          name: String(
            isRecord(raw.transfer_from.warehouse)
              ? raw.transfer_from.warehouse.name
              : "Warehouse",
          ),
        },
        quantity: Number(raw.transfer_from.quantity) || 0,
        spare: Number(raw.transfer_from.spare) || 0,
      }
    : null;
  const pending = isRecord(raw.pending_transfer)
    ? {
        id: Number(raw.pending_transfer.id) || 0,
        request_ref:
          typeof raw.pending_transfer.request_ref === "string"
            ? raw.pending_transfer.request_ref
            : null,
        quantity: Number(raw.pending_transfer.quantity) || 0,
        direction: String(raw.pending_transfer.direction || "in"),
        other_warehouse: isRecord(raw.pending_transfer.other_warehouse)
          ? {
              id: Number(raw.pending_transfer.other_warehouse.id) || 0,
              name: String(
                raw.pending_transfer.other_warehouse.name || "Warehouse",
              ),
            }
          : null,
      }
    : null;

  return {
    product_id: productId,
    product_name:
      typeof raw.product_name === "string"
        ? raw.product_name
        : typeof raw.name === "string"
          ? raw.name
          : `Product #${productId}`,
    sku: typeof raw.sku === "string" ? raw.sku : null,
    image_url: typeof raw.image_url === "string" ? raw.image_url : null,
    warehouse: {
      id: Number.isFinite(warehouseId) ? warehouseId : 0,
      name: warehouseName,
    },
    current_stock: Number(raw.current_stock ?? raw.stock) || 0,
    alert_level: Number(raw.alert_level ?? raw.low_stock_threshold) || 10,
    status: String(raw.status || "low_stock") as StockAlertStatus,
    lasts_days:
      raw.lasts_days == null ? null : Number(raw.lasts_days),
    days_without_sale:
      raw.days_without_sale == null ? null : Number(raw.days_without_sale),
    avg_daily_sales:
      raw.avg_daily_sales == null ? null : Number(raw.avg_daily_sales),
    transfer_from: transferFrom,
    pending_transfer: pending,
  };
}

export function StockAlertsView() {
  const warehouses = useInventoryStore((s) => s.warehouses);
  const setNewTransferOpen = useInventoryStore((s) => s.setNewTransferOpen);
  const suppliers = useSuppliersStore((s) => s.suppliers);
  const fetchSuppliers = useSuppliersStore((s) => s.fetchSuppliers);

  const [tab, setTab] = React.useState<AlertsTab>("alerts");
  const [filter, setFilter] = React.useState<AlertFilter>("all");
  const [warehouseFilter, setWarehouseFilter] = React.useState<number | "all">(
    "all",
  );
  const [items, setItems] = React.useState<StockAlertItem[]>([]);
  const [counts, setCounts] = React.useState({
    all: 0,
    out_of_stock: 0,
    low_stock: 0,
    too_much_stock: 0,
  });
  const [page, setPage] = React.useState(1);
  const [lastPage, setLastPage] = React.useState(1);
  const [reorderPage, setReorderPage] = React.useState(1);
  const [reorderLastPage, setReorderLastPage] = React.useState(1);
  const [reorderTotal, setReorderTotal] = React.useState(0);
  const [recommendations, setRecommendations] = React.useState<
    RestockRecommendationItem[]
  >([]);
  const [selectedKeys, setSelectedKeys] = React.useState<Set<string>>(
    () => new Set(),
  );
  const [loadingAlerts, setLoadingAlerts] = React.useState(true);
  const [loadingReorder, setLoadingReorder] = React.useState(false);
  const [settingsOpen, setSettingsOpen] = React.useState(false);
  const [reorderOpen, setReorderOpen] = React.useState(false);
  const [reorderRefreshKey, setReorderRefreshKey] = React.useState(0);

  React.useEffect(() => {
    void fetchSuppliers("", 1);
  }, [fetchSuppliers]);

  React.useEffect(() => {
    setPage(1);
  }, [filter, warehouseFilter]);

  React.useEffect(() => {
    setReorderPage(1);
  }, [warehouseFilter]);

  React.useEffect(() => {
    if (tab !== "alerts") return;
    let cancelled = false;
    setLoadingAlerts(true);
    const params: Record<string, string | number> = {
      page,
      per_page: 20,
    };
    if (filter !== "all") params.status = filter;
    if (warehouseFilter !== "all") params.warehouse_id = warehouseFilter;

    api
      .get<StockAlertsResponse>(INVENTORY_API.stockAlerts, { params })
      .then(({ data }) => {
        if (cancelled) return;
        const payload = data?.data;
        const rows = (payload?.items ?? [])
          .map((item) => normalizeAlertItem(item))
          .filter((item): item is StockAlertItem => item !== null);
        setItems(rows);
        setCounts({
          all: Number(payload?.counts?.all) || rows.length,
          out_of_stock: Number(payload?.counts?.out_of_stock) || 0,
          low_stock: Number(payload?.counts?.low_stock) || 0,
          too_much_stock: Number(payload?.counts?.too_much_stock) || 0,
        });
        setLastPage(Number(payload?.pagination?.last_page) || 1);
      })
      .catch((err) => {
        if (cancelled) return;
        console.error("Stock alerts fetch error:", err);
        toast.error("Failed to load stock alerts");
        setItems([]);
        setCounts({
          all: 0,
          out_of_stock: 0,
          low_stock: 0,
          too_much_stock: 0,
        });
      })
      .finally(() => {
        if (!cancelled) setLoadingAlerts(false);
      });

    return () => {
      cancelled = true;
    };
  }, [tab, filter, warehouseFilter, page]);

  React.useEffect(() => {
    if (tab !== "reorder") return;
    let cancelled = false;
    setLoadingReorder(true);
    const params: Record<string, string | number> = {
      page: reorderPage,
      per_page: 20,
    };
    if (warehouseFilter !== "all") params.warehouse_id = warehouseFilter;

    api
      .get<ReorderRecommendationsResponse>(INVENTORY_API.reorderRecommendations, {
        params,
      })
      .then(({ data }) => {
        if (cancelled) return;
        const payload = data?.data;
        const recs = payload?.items ?? [];
        const normalized = (Array.isArray(recs) ? recs : [])
          .map((item) => normalizeReorderRecommendation(item))
          .filter((item): item is RestockRecommendationItem => item !== null);
        setRecommendations(normalized);
        setReorderLastPage(Number(payload?.pagination?.last_page) || 1);
        setReorderTotal(Number(payload?.pagination?.total) || normalized.length);
        setSelectedKeys(new Set());
      })
      .catch((err) => {
        if (cancelled) return;
        console.error("Reorder recommendations fetch error:", err);
        toast.error("Failed to load reorder recommendations");
        setRecommendations([]);
        setReorderLastPage(1);
        setReorderTotal(0);
      })
      .finally(() => {
        if (!cancelled) setLoadingReorder(false);
      });
    return () => {
      cancelled = true;
    };
  }, [tab, warehouseFilter, reorderPage, reorderRefreshKey]);

  const enrichedRecommendations = React.useMemo(() => {
    return recommendations.map((row) => {
      const supplier = suppliers.find(
        (s) => s.name.toLowerCase() === (row.supplier || "").toLowerCase(),
      );
      const warehouseFromId =
        row.warehouse_id != null
          ? warehouses.find((w) => Number(w.id) === Number(row.warehouse_id))
              ?.name
          : null;
      return {
        ...row,
        warehouse_name: row.warehouse_name || warehouseFromId || null,
        supplier_phone: row.supplier_phone || supplier?.phone || null,
        supplier_contact: row.supplier_contact || null,
      };
    });
  }, [recommendations, suppliers, warehouses]);

  const selectedRows = enrichedRecommendations.filter((row) =>
    selectedKeys.has(recommendationKey(row)),
  );

  const selectionSummary = React.useMemo(() => {
    const supplierNames = new Set(
      selectedRows.map((row) => row.supplier?.trim() || "Unknown supplier"),
    );
    const total = selectedRows.reduce((sum, row) => {
      const qty = Number(row.recommended_restock_quantity) || 0;
      if (
        typeof row.estimated_cost === "number" &&
        Number.isFinite(row.estimated_cost)
      ) {
        return sum + row.estimated_cost;
      }
      const unit =
        typeof row.unit_price === "number" && Number.isFinite(row.unit_price)
          ? row.unit_price
          : row.potential_revenue_loss > 0 && qty > 0
            ? row.potential_revenue_loss / qty
            : 0;
      return sum + qty * unit;
    }, 0);
    return {
      count: selectedRows.length,
      suppliers: supplierNames.size,
      total,
    };
  }, [selectedRows]);

  const allVisibleSelected =
    enrichedRecommendations.length > 0 &&
    enrichedRecommendations.every((row) =>
      selectedKeys.has(recommendationKey(row)),
    );

  const toggleRow = (key: string, checked: boolean) => {
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (checked) next.add(key);
      else next.delete(key);
      return next;
    });
  };

  const toggleAllVisible = (checked: boolean) => {
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      for (const row of enrichedRecommendations) {
        const key = recommendationKey(row);
        if (checked) next.add(key);
        else next.delete(key);
      }
      return next;
    });
  };

  const handleAlertAction = (row: StockAlertItem) => {
    const status = statusToFilter(String(row.status));
    if (row.pending_transfer?.request_ref) {
      toast.message(`Pending ${row.pending_transfer.request_ref}`, {
        description: `${row.pending_transfer.quantity} units ${row.pending_transfer.direction}`,
      });
      return;
    }
    if (status === "out_of_stock" || status === "low_stock") {
      if (row.transfer_from) {
        setNewTransferOpen(true);
        return;
      }
      if (status === "low_stock") {
        setTab("reorder");
        return;
      }
      setNewTransferOpen(true);
      return;
    }
    toast.info("Promote action is not available yet");
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setTab("alerts")}
            className={cn(
              "h-9 rounded-lg border px-3 text-[13px] font-medium",
              tab === "alerts"
                ? "border-primary bg-primary text-white"
                : "border-[#EAECF0] bg-[#F2F4F7] text-[#344054]",
            )}
          >
            Alerts
          </button>
          <button
            type="button"
            onClick={() => setTab("reorder")}
            className={cn(
              "h-9 rounded-lg border px-3 text-[13px] font-medium",
              tab === "reorder"
                ? "border-primary bg-primary text-white"
                : "border-[#EAECF0] bg-[#F2F4F7] text-[#344054]",
            )}
          >
            Reorder recommendations
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <MapPin className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-[#667085]" />
            <select
              value={warehouseFilter === "all" ? "all" : String(warehouseFilter)}
              onChange={(e) =>
                setWarehouseFilter(
                  e.target.value === "all" ? "all" : Number(e.target.value),
                )
              }
              className="h-9 appearance-none rounded-lg border border-[#EAECF0] bg-white py-0 pr-8 pl-8 text-[13px] text-[#344054]"
            >
              <option value="all">All warehouses</option>
              {warehouses.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
          </div>
          <Button
            type="button"
            variant="outline"
            className="h-9 rounded-lg"
            onClick={() => setSettingsOpen(true)}
          >
            <Settings2 className="mr-1.5 size-4" />
            Alert settings
          </Button>
        </div>
      </div>

      {tab === "alerts" ? (
        <>
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                ["all", `All ${counts.all}`],
                ["out_of_stock", `Out of stock ${counts.out_of_stock}`],
                ["low_stock", `Low stock ${counts.low_stock}`],
                ["too_much_stock", `Too much stock ${counts.too_much_stock}`],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setFilter(id)}
                className={cn(
                  "h-8 rounded-full border px-3 text-[12px] font-medium",
                  filter === id
                    ? "border-primary/30 bg-[#EEF4FF] text-primary"
                    : "border-[#EAECF0] bg-white text-[#344054]",
                )}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="overflow-hidden rounded-xl border border-[#EAECF0] bg-white">
            {loadingAlerts ? (
              <p className="px-4 py-10 text-center text-sm text-[#667085]">
                Loading stock alerts...
              </p>
            ) : items.length === 0 ? (
              <p className="px-4 py-10 text-center text-sm text-[#667085]">
                No stock alerts at the moment.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-[960px] w-full text-left">
                  <thead>
                    <tr className="border-b border-[#EAECF0] text-[12px] font-medium text-[#667085]">
                      <th className="px-4 py-3">Product</th>
                      <th className="px-3 py-3">Warehouse</th>
                      <th className="px-3 py-3">Stock vs alert level</th>
                      <th className="px-3 py-3">Status</th>
                      <th className="px-3 py-3">Lasts</th>
                      <th className="px-3 py-3" />
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((row) => {
                      const kind = statusToFilter(String(row.status));
                      const stock = Number(row.current_stock) || 0;
                      const threshold = Number(row.alert_level) || 10;
                      const pct = Math.min(
                        100,
                        (stock / Math.max(threshold, 1)) * 100,
                      );
                      const lasts = lastsLabel(row);
                      const urgent =
                        kind === "out_of_stock" ||
                        (typeof row.lasts_days === "number" &&
                          row.lasts_days > 0 &&
                          row.lasts_days <= 6);
                      return (
                        <tr
                          key={`${row.product_id}-${row.warehouse.id}-${row.status}`}
                          className="border-b border-[#EAECF0] last:border-0"
                        >
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2.5">
                              <div className="relative size-9 shrink-0 overflow-hidden rounded-lg bg-[#F2F4F7]">
                                {row.image_url ? (
                                  <Image
                                    src={row.image_url}
                                    alt=""
                                    fill
                                    className="object-cover"
                                    unoptimized
                                  />
                                ) : (
                                  <span className="flex size-full items-center justify-center text-[#98A2B3]">
                                    <Package className="size-4" />
                                  </span>
                                )}
                              </div>
                              <div className="min-w-0">
                                <p className="truncate text-[13px] font-medium text-[#101828]">
                                  {row.product_name}
                                </p>
                                <p className="truncate text-[12px] text-[#98A2B3]">
                                  {row.sku || "—"}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-3 text-[13px] text-[#344054]">
                            {row.warehouse?.name || "—"}
                          </td>
                          <td className="px-3 py-3">
                            <p className="text-[13px] text-[#344054]">
                              {stock} of {threshold}
                            </p>
                            <div className="mt-1 h-1.5 w-28 overflow-hidden rounded-full bg-[#F2F4F7]">
                              <div
                                className={cn(
                                  "h-full rounded-full",
                                  kind === "out_of_stock"
                                    ? "bg-[#F04438]"
                                    : kind === "too_much_stock"
                                      ? "bg-[#3538CD]"
                                      : "bg-[#F79009]",
                                )}
                                style={{
                                  width: `${kind === "out_of_stock" ? 8 : pct}%`,
                                }}
                              />
                            </div>
                          </td>
                          <td className="px-3 py-3">
                            <span
                              className={cn(
                                "inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium",
                                kind === "out_of_stock"
                                  ? "bg-[#FEF3F2] text-[#B42318]"
                                  : kind === "too_much_stock"
                                    ? "bg-[#EEF4FF] text-[#3538CD]"
                                    : "bg-[#FFFAEB] text-[#B54708]",
                              )}
                            >
                              {kind === "out_of_stock"
                                ? "Out of stock"
                                : kind === "too_much_stock"
                                  ? "Too much stock"
                                  : "Low stock"}
                            </span>
                          </td>
                          <td
                            className={cn(
                              "px-3 py-3 text-[13px]",
                              urgent
                                ? "font-medium text-[#B42318]"
                                : "text-[#667085]",
                            )}
                          >
                            {lasts}
                          </td>
                          <td className="px-3 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => handleAlertAction(row)}
                              className="max-w-[220px] truncate text-[13px] font-medium text-primary"
                              title={
                                row.transfer_from
                                  ? `${row.transfer_from.warehouse.name} has ${row.transfer_from.quantity}`
                                  : undefined
                              }
                            >
                              {actionLabel(row)}
                            </button>
                            {row.transfer_from && !row.pending_transfer ? (
                              <p className="mt-0.5 text-[11px] text-[#98A2B3]">
                                {row.transfer_from.quantity} available
                              </p>
                            ) : null}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            <div className="flex items-center justify-between border-t border-[#EAECF0] px-4 py-3 text-[12px] text-[#667085]">
              <p>
                Page {page} of {lastPage}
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
        </>
      ) : (
        <div className="space-y-3">
          <div className="flex items-start gap-2 rounded-xl border border-[#B2DDFF] bg-[#F0F9FF] px-3.5 py-3 text-[13px] text-[#175CD3]">
            <Info className="mt-0.5 size-4 shrink-0" />
            <p>
              Suggestions use the past 30 days of sales, what&apos;s already on
              the way and each supplier&apos;s delivery time. Quantities cover
              the next 21 days.
            </p>
          </div>

          <div className="relative overflow-hidden rounded-xl border border-[#EAECF0] bg-white">
            {loadingReorder ? (
              <p className="px-4 py-10 text-center text-sm text-[#667085]">
                Loading recommendations...
              </p>
            ) : enrichedRecommendations.length === 0 ? (
              <p className="px-4 py-10 text-center text-sm text-[#667085]">
                No restock recommendations at this time.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-[980px] w-full text-left">
                  <thead>
                    <tr className="border-b border-[#EAECF0] text-[12px] font-medium text-[#667085]">
                      <th className="w-10 px-4 py-3">
                        <Checkbox
                          checked={allVisibleSelected}
                          onCheckedChange={(checked) =>
                            toggleAllVisible(Boolean(checked))
                          }
                          aria-label="Select all recommendations"
                        />
                      </th>
                      <th className="px-3 py-3">Product</th>
                      <th className="px-3 py-3">Warehouse</th>
                      <th className="px-3 py-3">On hand</th>
                      <th className="px-3 py-3">Sells a day</th>
                      <th className="px-3 py-3">Runs out</th>
                      <th className="px-3 py-3">Suggested</th>
                      <th className="px-3 py-3">Supplier</th>
                    </tr>
                  </thead>
                  <tbody>
                    {enrichedRecommendations.map((row) => {
                      const key = recommendationKey(row);
                      const selected = selectedKeys.has(key);
                      const urgent =
                        row.current_stock <= 0 ||
                        row.days_until_stockout <= 6 ||
                        row.urgency === "critical";
                      const lead =
                        row.supplier_lead_days != null
                          ? `${row.supplier_lead_days} day delivery`
                          : null;
                      const already = Number(row.already_requested) || 0;
                      return (
                        <tr
                          key={key}
                          className={cn(
                            "border-b border-[#EAECF0] last:border-0",
                            selected ? "bg-[#F5F8FF]" : "bg-white",
                          )}
                        >
                          <td className="px-4 py-3">
                            <Checkbox
                              checked={selected}
                              onCheckedChange={(checked) =>
                                toggleRow(key, Boolean(checked))
                              }
                              aria-label={`Select ${row.product_name}`}
                            />
                          </td>
                          <td className="px-3 py-3">
                            <div className="flex items-center gap-2.5">
                              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#F2F4F7] text-[#98A2B3]">
                                <Package className="size-4" />
                              </span>
                              <div className="min-w-0">
                                <p className="text-[13px] font-medium text-[#101828]">
                                  {row.product_name}
                                </p>
                                {already > 0 ? (
                                  <p className="text-[12px] text-[#667085]">
                                    {already} already requested
                                  </p>
                                ) : null}
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-3 text-[13px] text-[#344054]">
                            {row.warehouse_name || "—"}
                          </td>
                          <td className="px-3 py-3 text-[13px] text-[#344054]">
                            {row.current_stock}
                          </td>
                          <td className="px-3 py-3 text-[13px] text-[#344054]">
                            {Number(row.daily_velocity).toFixed(1)}
                          </td>
                          <td
                            className={cn(
                              "px-3 py-3 text-[13px]",
                              urgent
                                ? "font-medium text-[#B42318]"
                                : "text-[#667085]",
                            )}
                          >
                            {row.current_stock <= 0
                              ? "Sold out"
                              : `${row.days_until_stockout} days`}
                          </td>
                          <td className="px-3 py-3 text-[13px] font-semibold text-[#101828]">
                            {row.recommended_restock_quantity}
                          </td>
                          <td className="px-3 py-3">
                            <p className="text-[13px] text-[#344054]">
                              {row.supplier || "—"}
                            </p>
                            {lead ? (
                              <p className="text-[12px] text-[#98A2B3]">
                                {lead}
                              </p>
                            ) : null}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            <div className="flex items-center justify-between border-t border-[#EAECF0] px-4 py-3 text-[12px] text-[#667085]">
              <p>
                Page {reorderPage} of {reorderLastPage}
                {reorderTotal > 0 ? ` · ${reorderTotal} items` : ""}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={reorderPage <= 1}
                  onClick={() => setReorderPage((p) => Math.max(1, p - 1))}
                  className="rounded-lg border border-[#E4E6EB] px-3 py-1.5 text-[13px] text-[#344054] disabled:opacity-40"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={reorderPage >= reorderLastPage}
                  onClick={() =>
                    setReorderPage((p) => Math.min(reorderLastPage, p + 1))
                  }
                  className="rounded-lg border border-[#E4E6EB] px-3 py-1.5 text-[13px] text-[#344054] disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>

            {selectionSummary.count > 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#344054] bg-[#1D2939] px-4 py-3 text-white">
                <p className="text-[13px]">
                  {selectionSummary.count} selected · {selectionSummary.suppliers}{" "}
                  supplier{selectionSummary.suppliers === 1 ? "" : "s"} · about{" "}
                  {naira(selectionSummary.total)}
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    className="h-9 rounded-lg px-3 text-[13px] font-medium text-white/90 hover:bg-white/10"
                    onClick={() => setSelectedKeys(new Set())}
                  >
                    Clear
                  </button>
                  <Button
                    type="button"
                    className="h-9 rounded-lg bg-primary px-3 text-[13px] font-medium text-white hover:bg-primary/90"
                    onClick={() => setReorderOpen(true)}
                  >
                    Create reorder request
                  </Button>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}

      <InventoryAlertSettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
      />
      <ReorderRequestModal
        open={reorderOpen}
        onClose={() => setReorderOpen(false)}
        items={selectedRows}
        onSuccess={() => setReorderRefreshKey((key) => key + 1)}
      />
    </div>
  );
}
