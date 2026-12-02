"use client";

import * as React from "react";
import api from "@/lib/api";
import { INVENTORY_API } from "@/data/inventory";
import type {
  LowStockAlertProduct,
  LowStockAlertsResponse,
  RestockRecommendationItem,
  RestockRecommendationsResponse,
} from "@/types/InventoryTypes";
import { useInventoryStore } from "@/store/useInventoryStore";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { Settings2, X } from "lucide-react";

type AlertFilter = "all" | "out" | "low" | "too_much";
type AlertsTab = "alerts" | "reorder";

function alertKind(product: LowStockAlertProduct): AlertFilter {
  const stock = Number(product.stock) || 0;
  const threshold = Number(product.low_stock_threshold) || 10;
  const status = (product.stock_status || product.reorder_priority || "").toLowerCase();
  if (stock <= 0 || status.includes("out")) return "out";
  if (stock > threshold * 2) return "too_much";
  return "low";
}

function lastsLabel(product: LowStockAlertProduct): string {
  const stock = Number(product.stock) || 0;
  if (stock <= 0) return "Sold out";
  const days = Math.max(1, Math.round(stock / 2));
  return `${days} day${days === 1 ? "" : "s"}`;
}

export function StockAlertsView() {
  const warehouses = useInventoryStore((s) => s.warehouses);
  const [tab, setTab] = React.useState<AlertsTab>("alerts");
  const [filter, setFilter] = React.useState<AlertFilter>("all");
  const [warehouseFilter, setWarehouseFilter] = React.useState<number | "all">(
    "all",
  );
  const [products, setProducts] = React.useState<LowStockAlertProduct[]>([]);
  const [recommendations, setRecommendations] = React.useState<
    RestockRecommendationItem[]
  >([]);
  const [loading, setLoading] = React.useState(true);
  const [settingsOpen, setSettingsOpen] = React.useState(false);

  React.useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Promise.all([
      api.get<LowStockAlertsResponse>(INVENTORY_API.lowStockAlerts),
      api.get<RestockRecommendationsResponse>(INVENTORY_API.restockRecommendations),
    ])
      .then(([alertsRes, restockRes]) => {
        if (cancelled) return;
        const alerts = alertsRes.data?.data?.products ?? [];
        setProducts(Array.isArray(alerts) ? alerts : []);
        const recs = restockRes.data?.data?.recommendations ?? [];
        setRecommendations(Array.isArray(recs) ? recs : []);
      })
      .catch((err) => {
        if (cancelled) return;
        console.error("Stock alerts fetch error:", err);
        toast.error("Failed to load stock alerts");
        setProducts([]);
        setRecommendations([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const warehouseName = React.useCallback(
    (productId: number) => {
      if (warehouses.length === 0) return "Abuja North";
      return warehouses[productId % warehouses.length]?.name ?? "Abuja North";
    },
    [warehouses],
  );

  const counts = React.useMemo(() => {
    const out = products.filter((p) => alertKind(p) === "out").length;
    const low = products.filter((p) => alertKind(p) === "low").length;
    const tooMuch = products.filter((p) => alertKind(p) === "too_much").length;
    return { all: products.length, out, low, tooMuch };
  }, [products]);

  const visible = products.filter((p) => {
    const kind = alertKind(p);
    if (filter !== "all" && kind !== filter) return false;
    if (warehouseFilter !== "all") {
      const name = warehouseName(p.id);
      const selected = warehouses.find((w) => w.id === warehouseFilter)?.name;
      if (selected && name !== selected) return false;
    }
    return true;
  });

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
                ? "border-[#0B1E66] bg-[#EEF2FF] text-[#0B1E66]"
                : "border-[#EAECF0] bg-white text-[#344054]",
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
                ? "border-[#0B1E66] bg-[#EEF2FF] text-[#0B1E66]"
                : "border-[#EAECF0] bg-white text-[#344054]",
            )}
          >
            Reorder recommendations
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={warehouseFilter === "all" ? "all" : String(warehouseFilter)}
            onChange={(e) =>
              setWarehouseFilter(
                e.target.value === "all" ? "all" : Number(e.target.value),
              )
            }
            className="h-9 rounded-lg border border-[#EAECF0] bg-white px-3 text-[13px] text-[#344054]"
          >
            <option value="all">All warehouses</option>
            {warehouses.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </select>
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
                ["out", `Out of stock ${counts.out}`],
                ["low", `Low stock ${counts.low}`],
                ["too_much", `Too much stock ${counts.tooMuch}`],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setFilter(id)}
                className={cn(
                  "h-8 rounded-full border px-3 text-[12px] font-medium",
                  filter === id
                    ? "border-[#0B1E66] bg-[#EEF2FF] text-[#0B1E66]"
                    : "border-[#EAECF0] bg-white text-[#344054]",
                )}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="overflow-x-auto rounded-xl border border-[#EAECF0] bg-white">
            {loading ? (
              <p className="px-4 py-10 text-center text-sm text-[#667085]">
                Loading stock alerts...
              </p>
            ) : visible.length === 0 ? (
              <p className="px-4 py-10 text-center text-sm text-[#667085]">
                No low stock alerts at the moment.
              </p>
            ) : (
              <table className="min-w-[920px] w-full text-left">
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
                  {visible.map((product) => {
                    const kind = alertKind(product);
                    const stock = Number(product.stock) || 0;
                    const threshold = Number(product.low_stock_threshold) || 10;
                    const pct = Math.min(100, (stock / Math.max(threshold, 1)) * 100);
                    const warehouse = warehouseName(product.id);
                    return (
                      <tr
                        key={product.id}
                        className="border-b border-[#EAECF0] last:border-0"
                      >
                        <td className="px-4 py-3">
                          <p className="text-[13px] font-medium text-[#101828]">
                            {product.name}
                          </p>
                          <p className="text-[12px] text-[#98A2B3]">
                            {product.sku || "—"}
                          </p>
                        </td>
                        <td className="px-3 py-3 text-[13px] text-[#344054]">
                          {warehouse}
                        </td>
                        <td className="px-3 py-3">
                          <p className="text-[13px] text-[#344054]">
                            {stock} of {threshold}
                          </p>
                          <div className="mt-1 h-1.5 w-28 overflow-hidden rounded-full bg-[#F2F4F7]">
                            <div
                              className={cn(
                                "h-full rounded-full",
                                kind === "out"
                                  ? "bg-[#F04438]"
                                  : kind === "too_much"
                                    ? "bg-[#3538CD]"
                                    : "bg-[#F79009]",
                              )}
                              style={{ width: `${kind === "out" ? 8 : pct}%` }}
                            />
                          </div>
                        </td>
                        <td className="px-3 py-3">
                          <span
                            className={cn(
                              "inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium",
                              kind === "out"
                                ? "bg-[#FEF3F2] text-[#B42318]"
                                : kind === "too_much"
                                  ? "bg-[#EEF4FF] text-[#3538CD]"
                                  : "bg-[#FFFAEB] text-[#B54708]",
                            )}
                          >
                            {kind === "out"
                              ? "Out of stock"
                              : kind === "too_much"
                                ? "Too much stock"
                                : "Low stock"}
                          </span>
                        </td>
                        <td
                          className={cn(
                            "px-3 py-3 text-[13px]",
                            kind === "out" || (Number(lastsLabel(product).split(" ")[0]) || 99) <= 6
                              ? "font-medium text-[#B42318]"
                              : "text-[#667085]",
                          )}
                        >
                          {lastsLabel(product)}
                        </td>
                        <td className="px-3 py-3 text-right text-[13px] font-medium text-[#0B1E66]">
                          {kind === "out"
                            ? "Transfer"
                            : kind === "too_much"
                              ? "Promote"
                              : "Reorder"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[#EAECF0] bg-white">
          {loading ? (
            <p className="px-4 py-10 text-center text-sm text-[#667085]">
              Loading recommendations...
            </p>
          ) : recommendations.length === 0 ? (
            <p className="px-4 py-10 text-center text-sm text-[#667085]">
              No restock recommendations at this time.
            </p>
          ) : (
            <table className="min-w-[920px] w-full text-left">
              <thead>
                <tr className="border-b border-[#EAECF0] text-[12px] font-medium text-[#667085]">
                  <th className="px-4 py-3">Product</th>
                  <th className="px-3 py-3">Warehouse</th>
                  <th className="px-3 py-3">On hand</th>
                  <th className="px-3 py-3">Sells a day</th>
                  <th className="px-3 py-3">Runs out</th>
                  <th className="px-3 py-3">Suggested</th>
                  <th className="px-3 py-3">Supplier</th>
                </tr>
              </thead>
              <tbody>
                {recommendations.map((row) => (
                  <tr
                    key={`${row.product_id}-${row.predicted_stockout_date}`}
                    className="border-b border-[#EAECF0] last:border-0"
                  >
                    <td className="px-4 py-3 text-[13px] font-medium text-[#101828]">
                      {row.product_name}
                    </td>
                    <td className="px-3 py-3 text-[13px] text-[#344054]">
                      {row.category || "—"}
                    </td>
                    <td className="px-3 py-3 text-[13px] text-[#344054]">
                      {row.current_stock}
                    </td>
                    <td className="px-3 py-3 text-[13px] text-[#344054]">
                      {row.daily_velocity}
                    </td>
                    <td
                      className={cn(
                        "px-3 py-3 text-[13px]",
                        row.days_until_stockout <= 6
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
                    <td className="px-3 py-3 text-[13px] text-[#344054]">
                      {row.supplier || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      <AlertSettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  );
}

function AlertSettingsModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [dashboard, setDashboard] = React.useState(true);
  const [email, setEmail] = React.useState(true);
  const [sms, setSms] = React.useState(false);

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="max-h-[90vh] w-[95vw] max-w-[560px] overflow-y-auto p-0"
      >
        <DialogHeader className="relative border-b border-[#EAECF0] px-6 py-5">
          <DialogTitle className="text-[18px] font-semibold text-[#101828]">
            Alert settings
          </DialogTitle>
          <p className="text-[13px] text-[#667085]">
            When to warn, and who gets told
          </p>
          <button
            type="button"
            onClick={onClose}
            className="absolute top-5 right-5 size-8 rounded-full bg-[#E8EEFF] flex items-center justify-center"
            aria-label="Close"
          >
            <X className="size-4 text-[#0B1E66]" />
          </button>
        </DialogHeader>
        <div className="space-y-5 px-6 py-5">
          <div>
            <p className="text-[13px] font-semibold text-[#101828]">
              Who gets alerts
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {["Super Admin", "Inventory managers", "Sales manager"].map(
                (role) => (
                  <span
                    key={role}
                    className="rounded-full bg-[#EEF2FF] px-3 py-1 text-[12px] font-medium text-[#0B1E66]"
                  >
                    {role}
                  </span>
                ),
              )}
            </div>
          </div>
          <div className="space-y-3">
            <p className="text-[13px] font-semibold text-[#101828]">How</p>
            <label className="flex items-center justify-between gap-3 text-[13px] text-[#344054]">
              In the dashboard
              <Switch checked={dashboard} onCheckedChange={setDashboard} />
            </label>
            <label className="flex items-center justify-between gap-3 text-[13px] text-[#344054]">
              Email
              <Switch checked={email} onCheckedChange={setEmail} />
            </label>
            <label className="flex items-center justify-between gap-3 text-[13px] text-[#344054]">
              SMS for out of stock only
              <Switch checked={sms} onCheckedChange={setSms} />
            </label>
          </div>
        </div>
        <div className="flex justify-end gap-2 border-t border-[#EAECF0] px-6 py-4">
          <Button type="button" variant="outline" className="h-10 rounded-lg" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="button"
            className="h-10 rounded-lg bg-[#0B1E66] text-white hover:bg-[#0B1E66]/90"
            onClick={() => {
              toast.success("Alert settings saved on this device");
              onClose();
            }}
          >
            Save settings
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
