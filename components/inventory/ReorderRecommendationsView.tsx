"use client";

import * as React from "react";
import api from "@/lib/api";
import { INVENTORY_API } from "@/data/inventory";
import type {
  ReorderRecommendationsResponse,
  RestockRecommendationItem,
} from "@/types/InventoryTypes";
import { useInventoryStore } from "@/store/useInventoryStore";
import { toast } from "sonner";
import { normalizeReorderRecommendation, naira } from "./inventoryView";
import { ReorderRequestModal } from "./ReorderRequestModal";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";

function recommendationKey(row: RestockRecommendationItem): string {
  return `${row.product_id}-${row.warehouse_id ?? row.warehouse_name ?? "any"}-${row.supplier}`;
}

export function ReorderRecommendationsView() {
  const warehouses = useInventoryStore((s) => s.warehouses);
  const fetchWarehouses = useInventoryStore((s) => s.fetchWarehouses);
  const [recommendations, setRecommendations] = React.useState<
    RestockRecommendationItem[]
  >([]);
  const [loading, setLoading] = React.useState(true);
  const [page, setPage] = React.useState(1);
  const [lastPage, setLastPage] = React.useState(1);
  const [total, setTotal] = React.useState(0);
  const [warehouseFilter, setWarehouseFilter] = React.useState<number | "all">(
    "all",
  );
  const [selectedKeys, setSelectedKeys] = React.useState<Set<string>>(
    () => new Set(),
  );
  const [reorderOpen, setReorderOpen] = React.useState(false);
  const [refreshKey, setRefreshKey] = React.useState(0);

  React.useEffect(() => {
    void fetchWarehouses({ per_page: 100 });
  }, [fetchWarehouses]);

  React.useEffect(() => {
    setPage(1);
  }, [warehouseFilter]);

  React.useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const params: Record<string, string | number> = {
      page,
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
        const rows = (payload?.items ?? [])
          .map((item) => normalizeReorderRecommendation(item))
          .filter((item): item is RestockRecommendationItem => item !== null);
        setRecommendations(rows);
        setLastPage(Number(payload?.pagination?.last_page) || 1);
        setTotal(Number(payload?.pagination?.total) || rows.length);
        setSelectedKeys(new Set());
      })
      .catch((err) => {
        if (cancelled) return;
        console.error("Restock recommendations fetch error:", err);
        toast.error("Failed to load restock recommendations");
        setRecommendations([]);
        setLastPage(1);
        setTotal(0);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [page, warehouseFilter, refreshKey]);

  const selectedRows = recommendations.filter((row) =>
    selectedKeys.has(recommendationKey(row)),
  );

  const selectionTotal = selectedRows.reduce((sum, row) => {
    if (
      typeof row.estimated_cost === "number" &&
      Number.isFinite(row.estimated_cost)
    ) {
      return sum + row.estimated_cost;
    }
    const qty = Number(row.recommended_restock_quantity) || 0;
    const unit = Number(row.unit_price) || 0;
    return sum + qty * unit;
  }, 0);

  if (loading) {
    return (
      <div className="space-y-4">
        {Array.from({ length: 3 }).map((_, i) => (
          <div
            key={i}
            className="animate-pulse rounded-xl border border-[#EAECF0] bg-white p-4 sm:p-5"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1 space-y-2">
                <div className="h-5 w-48 rounded bg-neutral-200" />
                <div className="h-4 w-32 rounded bg-neutral-100" />
                <div className="h-4 w-40 rounded bg-neutral-100" />
              </div>
              <div className="h-6 w-16 rounded-full bg-neutral-100" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-[#667085]">
          {total} recommendation{total === 1 ? "" : "s"}
        </p>
        <select
          value={warehouseFilter === "all" ? "all" : String(warehouseFilter)}
          onChange={(e) =>
            setWarehouseFilter(
              e.target.value === "all" ? "all" : Number(e.target.value),
            )
          }
          className="h-10 rounded-lg border border-[#EAECF0] bg-white px-3 text-[13px] text-[#344054]"
        >
          <option value="all">All warehouses</option>
          {warehouses.map((warehouse) => (
            <option key={warehouse.id} value={String(warehouse.id)}>
              {warehouse.name}
            </option>
          ))}
        </select>
      </div>

      {recommendations.length === 0 ? (
        <div className="rounded-xl border border-[#EAECF0] bg-white p-8 text-center text-sm text-[#667085]">
          No restock recommendations at this time.
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-[#EAECF0] bg-white">
          <div className="divide-y divide-[#EAECF0]">
            {recommendations.map((r) => {
              const key = recommendationKey(r);
              const selected = selectedKeys.has(key);
              const already = Number(r.already_requested) || 0;
              return (
                <div
                  key={key}
                  className={cn(
                    "flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5",
                    selected && "bg-[#F5F8FF]",
                  )}
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <Checkbox
                      checked={selected}
                      onCheckedChange={(checked) => {
                        setSelectedKeys((prev) => {
                          const next = new Set(prev);
                          if (checked) next.add(key);
                          else next.delete(key);
                          return next;
                        });
                      }}
                      aria-label={`Select ${r.product_name}`}
                      className="mt-1"
                    />
                    <div className="min-w-0">
                      <p className="font-semibold text-[#0B1E66]">
                        {r.product_name}
                      </p>
                      <p className="mt-1 text-sm text-[#667085]">
                        {r.warehouse_name || "Warehouse"} · Current:{" "}
                        {r.current_stock} · Supplier: {r.supplier}
                      </p>
                      {already > 0 ? (
                        <p className="mt-1 text-sm text-[#667085]">
                          {already} already requested
                        </p>
                      ) : null}
                    </div>
                  </div>
                  <div className="shrink-0 sm:text-right">
                    <p className="font-semibold text-[#0B1E66]">
                      Order {r.recommended_restock_quantity} units
                    </p>
                    <p className="mt-1 text-sm text-[#667085]">
                      Runs out in {r.days_until_stockout} day
                      {r.days_until_stockout === 1 ? "" : "s"}
                      {r.estimated_cost != null
                        ? ` · ~${naira(r.estimated_cost)}`
                        : ""}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EAECF0] px-4 py-3 text-sm text-[#667085]">
            <p>
              Page {page} of {lastPage}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="h-9 rounded-lg border border-[#EAECF0] px-3 text-[13px] disabled:opacity-50"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= lastPage}
                onClick={() => setPage((p) => Math.min(lastPage, p + 1))}
                className="h-9 rounded-lg border border-[#EAECF0] px-3 text-[13px] disabled:opacity-50"
              >
                Next
              </button>
            </div>
          </div>

          {selectedRows.length > 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#344054] bg-[#1D2939] px-4 py-3 text-white">
              <p className="text-[13px]">
                {selectedRows.length} selected · about {naira(selectionTotal)}
              </p>
              <Button
                type="button"
                className="h-9 rounded-lg bg-primary px-3 text-[13px] font-medium text-white hover:bg-primary/90"
                onClick={() => setReorderOpen(true)}
              >
                Create reorder request
              </Button>
            </div>
          ) : null}
        </div>
      )}

      <ReorderRequestModal
        open={reorderOpen}
        onClose={() => setReorderOpen(false)}
        items={selectedRows}
        onSuccess={() => setRefreshKey((key) => key + 1)}
      />
    </div>
  );
}
