"use client";

import * as React from "react";
import Image from "next/image";
import { Search } from "lucide-react";
import { useDebounce } from "use-debounce";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { useInventoryStore } from "@/store/useInventoryStore";
import { naira, stockCellClass, stockCellTone } from "./inventoryView";
import type { InventorySearchHit } from "@/types/InventoryTypes";

export default function InventoryStockView() {
  const {
    warehouses,
    fetchWarehouses,
    stockWarehouses,
    stockItems,
    stockCounts,
    stockPage,
    stockLastPage,
    stockTotal,
    stockLoading,
    stockFilter,
    fetchStockByWarehouse,
    searchHits,
    searchHitsLoading,
    fetchInventorySearch,
    selectedWarehouseId,
    setNewTransferOpen,
  } = useInventoryStore();

  const [searchQuery, setSearchQuery] = React.useState("");
  const [debouncedSearch] = useDebounce(searchQuery, 400);

  React.useEffect(() => {
    if (warehouses.length === 0) fetchWarehouses({ per_page: 100 });
  }, [warehouses.length, fetchWarehouses]);

  React.useEffect(() => {
    void fetchInventorySearch(debouncedSearch);
  }, [debouncedSearch, fetchInventorySearch]);

  const columns =
    stockWarehouses.length > 0
      ? stockWarehouses
      : warehouses.map((wh) => ({ id: wh.id, name: wh.name }));

  const tableItems = React.useMemo(() => {
    if (selectedWarehouseId === "all") return stockItems;
    const warehouseId = Number(selectedWarehouseId);
    return stockItems.filter((item) =>
      item.warehouses.some((cell) => Number(cell.warehouse_id) === warehouseId),
    );
  }, [stockItems, selectedWarehouseId]);

  const showSearchResults = debouncedSearch.trim().length >= 2;

  return (
    <div className="space-y-5">
      <section className="rounded-xl border border-[#E4E6EB] bg-white p-4">
        <h2 className="text-sm font-semibold text-[#101828]">
          Search every warehouse
        </h2>
        <p className="mt-0.5 text-xs text-[#667085]">
          Out of stock where you want it? See which warehouse has it and
          transfer.
        </p>
        <div className="mt-3 flex h-10 items-center gap-2 rounded-lg border border-[#E4E6EB] bg-white px-3">
          <Search className="size-4 shrink-0 text-[#98A2B3]" />
          <Input
            className="h-9 border-0 p-0 shadow-none placeholder:text-[#98A2B3] focus-visible:ring-0"
            placeholder="Search name, SKU or category"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          {showSearchResults ? (
            <span className="shrink-0 text-[12px] text-[#98A2B3]">
              {searchHits.length} result{searchHits.length === 1 ? "" : "s"}
            </span>
          ) : null}
        </div>

        {showSearchResults ? (
          <div className="mt-3 space-y-2">
            {searchHitsLoading ? (
              <Skeleton className="h-28 w-full rounded-xl" />
            ) : searchHits.length === 0 ? (
              <p className="py-6 text-center text-sm text-[#667085]">
                No products match that search.
              </p>
            ) : (
              searchHits.map((item, index) => (
                <SearchResultCard
                  key={item.id}
                  item={item}
                  columns={columns}
                  expanded={index === 0}
                  onTransfer={() => setNewTransferOpen(true)}
                />
              ))
            )}
          </div>
        ) : null}
      </section>

      <section className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-sm font-semibold text-[#101828]">
            Stock by warehouse
          </h2>
          <div className="flex flex-wrap items-center gap-1">
            <FilterChip
              active={stockFilter === "all"}
              onClick={() =>
                void fetchStockByWarehouse({ page: 1, stock_status: "all" })
              }
            >
              All
              {stockCounts.all > 0 ? (
                <span className="ml-1 tabular-nums opacity-75">
                  {stockCounts.all.toLocaleString("en-US")}
                </span>
              ) : null}
            </FilterChip>
            <FilterChip
              active={stockFilter === "low_stock"}
              tone="low"
              onClick={() =>
                void fetchStockByWarehouse({
                  page: 1,
                  stock_status: "low_stock",
                })
              }
            >
              Low
              {stockCounts.low_stock > 0 ? (
                <span className="ml-1 tabular-nums opacity-75">
                  {stockCounts.low_stock.toLocaleString("en-US")}
                </span>
              ) : null}
            </FilterChip>
            <FilterChip
              active={stockFilter === "out_of_stock"}
              tone="out"
              onClick={() =>
                void fetchStockByWarehouse({
                  page: 1,
                  stock_status: "out_of_stock",
                })
              }
            >
              Out
              {stockCounts.out_of_stock > 0 ? (
                <span className="ml-1 tabular-nums opacity-75">
                  {stockCounts.out_of_stock.toLocaleString("en-US")}
                </span>
              ) : null}
            </FilterChip>
            <FilterChip
              active={stockFilter === "elsewhere"}
              tone="elsewhere"
              onClick={() =>
                void fetchStockByWarehouse({
                  page: 1,
                  stock_status: "elsewhere",
                })
              }
            >
              Get somewhere
            </FilterChip>
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-[#E4E6EB] bg-white">
          {stockLoading ? (
            <div className="space-y-3 p-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : tableItems.length === 0 ? (
            <p className="py-10 text-center text-sm text-[#667085]">
              No inventory items found matching your search criteria.
            </p>
          ) : (
            <table className="min-w-[760px] w-full text-left">
              <thead>
                <tr className="border-b border-[#E4E6EB] text-[12px] font-medium text-[#667085]">
                  <th className="px-4 py-3">Product</th>
                  <th className="px-3 py-3">Category</th>
                  {columns.map((wh) => (
                    <th key={wh.id} className="px-3 py-3">
                      {wh.name}
                    </th>
                  ))}
                  <th className="px-3 py-3">Total</th>
                </tr>
              </thead>
              <tbody>
                {tableItems.map((item) => (
                  <tr
                    key={item.id}
                    className="border-b border-[#F2F4F7] last:border-0"
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="relative size-9 shrink-0 overflow-hidden rounded-lg bg-[#F8FAFC]">
                          {item.image_url ? (
                            <Image
                              src={item.image_url}
                              alt={item.name}
                              fill
                              className="object-contain p-1"
                              unoptimized
                            />
                          ) : null}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-[13px] font-medium text-[#101828]">
                            {item.name || "-"}
                          </p>
                          <p className="text-[12px] text-[#98A2B3]">
                            {[item.sku || `SKU-${item.id}`, item.brand]
                              .filter(Boolean)
                              .join(" · ")}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-[13px] text-[#344054]">
                      {item.category?.name || "-"}
                    </td>
                    {columns.map((wh) => {
                      const cell = item.warehouses.find(
                        (entry) => Number(entry.warehouse_id) === Number(wh.id),
                      );
                      const qty = cell ? cell.units : 0;
                      const tone =
                        cell?.stock_status === "out_of_stock" || qty <= 0
                          ? "out"
                          : cell?.stock_status === "low_stock"
                            ? "low"
                            : stockCellTone(qty);
                      return (
                        <td
                          key={wh.id}
                          className={cn(
                            "px-3 py-3 text-[13px]",
                            stockCellClass(tone),
                          )}
                        >
                          {qty}
                        </td>
                      );
                    })}
                    <td className="px-3 py-3 text-[13px] font-semibold text-[#101828]">
                      {item.total_units}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[12px] text-[#667085]">
            <span className="mr-3 text-[#B42318]">● Out of stock</span>
            <span className="text-[#B54708]">● Below reorder level</span>
          </p>
          <div className="flex items-center gap-3">
            <p className="text-[13px] text-[#667085]">
              Showing {tableItems.length} of{" "}
              {(stockFilter === "all"
                ? stockCounts.all || stockTotal
                : stockTotal
              ).toLocaleString("en-US")}
            </p>
            {stockLastPage > 1 ? (
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={stockPage <= 1 || stockLoading}
                  onClick={() =>
                    void fetchStockByWarehouse({
                      page: stockPage - 1,
                      stock_status: stockFilter,
                    })
                  }
                  className="h-9 rounded-lg border border-[#E4E6EB] px-3 text-[13px] font-medium text-[#344054] disabled:opacity-50"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={stockPage >= stockLastPage || stockLoading}
                  onClick={() =>
                    void fetchStockByWarehouse({
                      page: stockPage + 1,
                      stock_status: stockFilter,
                    })
                  }
                  className="h-9 rounded-lg border border-[#E4E6EB] px-3 text-[13px] font-medium text-[#344054] disabled:opacity-50"
                >
                  Next
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </section>
    </div>
  );
}

function FilterChip({
  active,
  onClick,
  children,
  tone,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
  tone?: "low" | "out" | "elsewhere";
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "rounded-full px-3 py-1.5 text-[13px] font-medium whitespace-nowrap",
        active
          ? "bg-[#101828] text-white"
          : tone === "low"
            ? "text-[#B54708] hover:bg-[#FFFAEB]"
            : tone === "out"
              ? "text-[#B42318] hover:bg-[#FEF3F2]"
              : tone === "elsewhere"
                ? "text-[#0E9384] hover:bg-[#F0FDFA]"
                : "text-[#667085] hover:bg-[#F2F4F7]",
      )}
    >
      {children}
    </button>
  );
}

function SearchResultCard({
  item,
  columns,
  expanded,
  onTransfer,
}: {
  item: InventorySearchHit;
  columns: Array<{ id: number; name: string }>;
  expanded: boolean;
  onTransfer: () => void;
}) {
  const qtys = columns.map((wh) => {
    const cell = item.warehouses.find(
      (entry) => Number(entry.warehouse_id) === Number(wh.id),
    );
    const qty = cell ? cell.units : 0;
    const held = cell != null;
    return {
      ...wh,
      qty,
      held,
      out: cell?.stock_status === "out_of_stock" || qty <= 0,
    };
  });
  const outName =
    qtys.find((wh) => wh.held && wh.out)?.name ??
    qtys.find((wh) => wh.out)?.name;
  const price = Number(item.price);
  const inStockEverywhere =
    qtys.length > 0 && qtys.every((wh) => !wh.out && wh.qty > 0);
  const heldCount = qtys.filter((wh) => wh.held).length;

  if (!expanded) {
    return (
      <div className="rounded-xl border border-[#E4E6EB] px-3 py-2.5">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[13px] font-medium text-[#101828]">{item.name}</p>
          <p className="text-[12px] text-[#667085]">
            {heldCount} warehouse{heldCount === 1 ? "" : "s"}
            <span
              className={cn(
                "ml-2 font-medium",
                inStockEverywhere ? "text-[#027A48]" : "text-[#B54708]",
              )}
            >
              {inStockEverywhere ? "In stock everywhere" : "Check warehouses"}
            </span>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-[#E4E6EB] p-3">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex items-start gap-3">
          <div className="relative size-12 shrink-0 overflow-hidden rounded-lg bg-[#F8FAFC]">
            {item.image_url ? (
              <Image
                src={item.image_url}
                alt={item.name}
                fill
                className="object-contain p-1"
                unoptimized
              />
            ) : null}
          </div>
          <div>
            <p className="text-[14px] font-semibold text-[#101828]">
              {item.name}
            </p>
            <p className="text-[12px] text-[#667085]">
              {[item.sku || `SKU-${item.id}`, item.category?.name, item.brand]
                .filter(Boolean)
                .join(" · ")}
              {Number.isFinite(price) && price > 0 ? ` · ${naira(price)}` : ""}
            </p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-[16px] font-semibold text-[#101828]">
            {item.total_units}
          </p>
          <p className="text-[11px] text-[#98A2B3]">in total</p>
        </div>
      </div>
      <div className="mt-3 max-h-[240px] overflow-y-auto pr-1">
        <div className="grid gap-2 sm:grid-cols-3">
          {qtys.map((wh) => {
            const out = wh.out;
            return (
              <div
                key={wh.id}
                className={cn(
                  "rounded-lg border px-3 py-2",
                  out
                    ? "border-[#FECDCA] bg-[#FEF3F2]"
                    : "border-[#E4E6EB] bg-white",
                )}
              >
                <p className="text-[12px] font-medium text-[#101828]">
                  {wh.name}
                </p>
                <p
                  className={cn(
                    "text-[12px]",
                    out ? "font-medium text-[#B42318]" : "text-[#027A48]",
                  )}
                >
                  {out ? "Out of stock" : `${wh.qty} in stock`}
                </p>
                {out && wh.held ? (
                  <p className="mt-1 text-[11px] text-[#667085]">
                    Sold out yesterday · 5 open orders wait
                  </p>
                ) : !out && outName ? (
                  <button
                    type="button"
                    className="mt-1 text-[12px] font-medium text-primary"
                    onClick={onTransfer}
                  >
                    Transfer to {outName}
                  </button>
                ) : !out ? (
                  <button
                    type="button"
                    className="mt-1 text-[12px] font-medium text-[#344054]"
                    onClick={onTransfer}
                  >
                    Track
                  </button>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
