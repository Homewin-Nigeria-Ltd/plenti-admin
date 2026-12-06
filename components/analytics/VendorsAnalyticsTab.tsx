"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useAnalyticsStore } from "@/store/useAnalyticsStore";
import { cn } from "@/lib/utils";
import { AnalyticsKpiCard } from "./AnalyticsKpiCard";
import { formatInt } from "./analyticsView";

const selectTriggerClass =
  "h-9 w-auto min-w-[140px] rounded-lg border-[#E4E6EB] bg-white text-[13px] shadow-none";

function cellClass(warn?: boolean) {
  return cn(
    "px-4 py-3 text-[13px]",
    warn ? "font-medium text-[#D92D20]" : "text-[#101828]",
  );
}

function formatPct(value: number | null | undefined, digits = 0) {
  if (typeof value !== "number" || !Number.isFinite(value)) return "-";
  return `${digits > 0 ? value.toFixed(digits) : value}%`;
}

export function VendorsAnalyticsTab() {
  const {
    vendors,
    loadingVendors,
    vendorId,
    categoryId,
    setVendorFilters,
  } = useAnalyticsStore();

  const loading = loadingVendors && !vendors;
  const kpis = vendors?.kpis;
  const rows = vendors?.vendors ?? [];
  const targets = vendors?.platform_targets;
  const vendorOptions = vendors?.filters.vendors ?? [];
  const categoryOptions = vendors?.filters.categories ?? [];
  const periodLabel =
    vendors?.filters.period_label ||
    (vendors?.filters.start_date && vendors?.filters.end_date
      ? `${vendors.filters.start_date} → ${vendors.filters.end_date}`
      : "Selected period");

  const onVendorChange = (value: string) => {
    setVendorFilters({
      vendor_id: value === "all" ? null : Number(value),
    });
  };

  const onCategoryChange = (value: string) => {
    setVendorFilters({
      category_id: value === "all" ? null : Number(value),
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={vendorId != null ? String(vendorId) : "all"}
            onValueChange={onVendorChange}
          >
            <SelectTrigger className={selectTriggerClass}>
              <SelectValue placeholder="All vendors" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All vendors</SelectItem>
              {vendorOptions.map((option) => (
                <SelectItem key={option.id} value={String(option.id)}>
                  {option.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <div className="inline-flex h-9 items-center rounded-lg border border-[#E4E6EB] bg-white px-3 text-[13px] text-[#344054]">
            {periodLabel}
          </div>

          <Select
            value={categoryId != null ? String(categoryId) : "all"}
            onValueChange={onCategoryChange}
          >
            <SelectTrigger className={selectTriggerClass}>
              <SelectValue placeholder="All categories" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All categories</SelectItem>
              {categoryOptions.map((option) => (
                <SelectItem key={option.id} value={String(option.id)}>
                  {option.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <p className="text-[12px] text-[#667085]">
          Updates from marketplace orders every hour
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <AnalyticsKpiCard
          label="Vendor sales"
          value={kpis?.vendor_sales.formatted ?? "-"}
          changeLabel={kpis?.vendor_sales.change_label}
          changePct={kpis?.vendor_sales.change_pct}
          loading={loading}
        />
        <AnalyticsKpiCard
          label="Fulfilment rate"
          value={kpis?.fulfilment_rate.formatted ?? "-"}
          sub={kpis?.fulfilment_rate.subtitle}
          loading={loading}
        />
        <AnalyticsKpiCard
          label="Average fulfilment time"
          value={kpis?.average_fulfilment_time.formatted ?? "-"}
          sub={kpis?.average_fulfilment_time.subtitle}
          loading={loading}
        />
        <AnalyticsKpiCard
          label="Average rating"
          value={
            typeof kpis?.average_rating?.rating === "number"
              ? kpis.average_rating.rating.toFixed(1)
              : "-"
          }
          sub={kpis?.average_rating?.subtitle}
          loading={loading}
        />
      </div>

      <section className="overflow-hidden rounded-2xl border border-[#E4E6EB] bg-white">
        <div className="overflow-x-auto">
          <table className="min-w-full text-left">
            <thead>
              <tr className="border-b border-[#E4E6EB] text-[12px] font-medium text-[#667085]">
                <th className="px-4 py-3">Vendor</th>
                <th className="px-4 py-3">Sales</th>
                <th className="px-4 py-3">Completed</th>
                <th className="px-4 py-3">Fulfilled</th>
                <th className="px-4 py-3">Cancelled</th>
                <th className="px-4 py-3">Avg time</th>
                <th className="px-4 py-3">Rating</th>
                <th className="px-4 py-3">Returns</th>
                <th className="px-4 py-3">Complaints</th>
                <th className="px-4 py-3">In stock</th>
              </tr>
            </thead>
            <tbody>
              {loading
                ? Array.from({ length: 5 }).map((_, i) => (
                    <tr key={i} className="border-b border-[#F2F4F7]">
                      <td colSpan={10} className="px-4 py-3">
                        <Skeleton className="h-8 w-full" />
                      </td>
                    </tr>
                  ))
                : rows.map((row) => {
                    const below = row.below_target;
                    const suspended =
                      row.is_active === false ||
                      row.status_label?.toLowerCase() === "suspended";
                    return (
                      <tr
                        key={row.vendor_id}
                        className="border-b border-[#F2F4F7] last:border-0"
                      >
                        <td className="px-4 py-3">
                          <p className="text-[13px] font-medium text-[#101828]">
                            {row.name}
                          </p>
                          <p className="text-[12px] text-[#667085]">
                            {row.category_name || "-"}
                          </p>
                        </td>
                        <td className={cellClass(suspended)}>
                          {suspended
                            ? `${row.sales_formatted || "₦0"} · suspended`
                            : row.sales_formatted}
                        </td>
                        <td className={cellClass()}>
                          {formatInt(row.completed_count)}
                        </td>
                        <td className={cellClass(below?.fulfilled)}>
                          {formatPct(row.fulfilled_pct)}
                        </td>
                        <td className={cellClass(below?.cancelled)}>
                          {formatPct(row.cancelled_pct, 1)}
                        </td>
                        <td className={cellClass(below?.avg_time)}>
                          {row.avg_time_label ?? `${row.avg_time_minutes} min`}
                        </td>
                        <td className={cellClass()}>
                          {typeof row.rating === "number" &&
                          Number.isFinite(row.rating)
                            ? row.rating.toFixed(1)
                            : "-"}
                        </td>
                        <td className={cellClass(below?.returns)}>
                          {formatPct(row.returns_pct, 1)}
                        </td>
                        <td className={cellClass((row.complaints_count ?? 0) > 0)}>
                          {formatInt(row.complaints_count)}
                        </td>
                        <td className={cellClass(below?.in_stock)}>
                          {formatPct(row.in_stock_pct)}
                        </td>
                      </tr>
                    );
                  })}
              {!loading && rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={10}
                    className="px-4 py-10 text-center text-[13px] text-[#667085]"
                  >
                    No marketplace vendor data for this period
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
        {targets?.legend ? (
          <p className="border-t border-[#E4E6EB] px-4 py-3 text-[12px] text-[#667085]">
            {targets.legend}
          </p>
        ) : null}
      </section>
    </div>
  );
}
