"use client";

import * as React from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Skeleton } from "@/components/ui/skeleton";
import { useAnalyticsStore } from "@/store/useAnalyticsStore";
import { cn } from "@/lib/utils";
import { AnalyticsKpiCard } from "./AnalyticsKpiCard";
import { changeToneClass, formatInt } from "./analyticsView";
import { toast } from "sonner";

const SOURCE_COLORS = ["#2E5CDB", "#F79009", "#D0D5DD"];

export function SalesAnalyticsTab() {
  const {
    sales,
    loadingSales,
    exportTabCsv,
    exportingCsv,
  } = useAnalyticsStore();

  const loading = loadingSales && !sales;
  const kpis = sales?.kpis;
  const series = sales?.revenue_by_day?.series ?? [];
  const warehouses = sales?.by_warehouse ?? [];
  const sources = sales?.order_sources ?? [];
  const categories = sales?.revenue_by_category ?? [];

  const chartData = series.map((row) => ({
    label: row.label,
    tooltip: row.tooltip_date ?? row.label,
    current: row.current_revenue,
    previous: row.previous_revenue ?? 0,
    currentFormatted: row.current_revenue_formatted,
    orders: row.current_orders ?? 0,
  }));

  const handleExportCategories = async () => {
    const ok = await exportTabCsv("sales", { scope: "categories" });
    if (ok) toast.success("Category table exported");
    else toast.error("Could not export table");
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <AnalyticsKpiCard
          label="Revenue"
          value={kpis?.revenue.formatted ?? "-"}
          changeLabel={kpis?.revenue.change_label}
          changePct={kpis?.revenue.change_pct}
          loading={loading}
        />
        <AnalyticsKpiCard
          label="Orders"
          value={formatInt(kpis?.orders.count)}
          changeLabel={kpis?.orders.change_label}
          changePct={kpis?.orders.change_pct}
          loading={loading}
        />
        <AnalyticsKpiCard
          label="Average order"
          value={kpis?.average_order.formatted ?? "-"}
          changeLabel={kpis?.average_order.change_label}
          changePct={kpis?.average_order.change_pct}
          loading={loading}
        />
        <AnalyticsKpiCard
          label="Refund rate"
          value={kpis?.refund_rate.formatted ?? "-"}
          changeLabel={kpis?.refund_rate.change_label}
          changePct={kpis?.refund_rate.delta_pts}
          loading={loading}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(280px,1fr)]">
        <section className="rounded-2xl border border-[#E4E6EB] bg-white p-5">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <h2 className="text-[15px] font-semibold text-[#101828]">
                Revenue by day
              </h2>
              <p className="mt-0.5 text-[12px] text-[#667085]">
                {sales?.revenue_by_day.current_label ?? "Current"} vs{" "}
                {sales?.revenue_by_day.previous_label ?? "previous"}
              </p>
            </div>
          </div>
          {loading ? (
            <Skeleton className="h-64 w-full rounded-xl" />
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke="#F2F4F7" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tickLine={false}
                    axisLine={false}
                    tick={{ fill: "#98A2B3", fontSize: 11 }}
                    interval="preserveStartEnd"
                  />
                  <YAxis hide />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const row = payload[0]?.payload as (typeof chartData)[number];
                      return (
                        <div className="rounded-lg border border-[#E4E6EB] bg-white px-3 py-2 text-[12px] shadow-sm">
                          <p className="font-medium text-[#101828]">
                            {row.tooltip}: {row.currentFormatted ?? "-"}
                          </p>
                          <p className="text-[#667085]">
                            {formatInt(row.orders)} orders
                          </p>
                        </div>
                      );
                    }}
                  />
                  <Legend
                    verticalAlign="top"
                    align="right"
                    iconType="plainline"
                    wrapperStyle={{ fontSize: 12, color: "#667085" }}
                  />
                  <Line
                    type="monotone"
                    dataKey="current"
                    name={sales?.revenue_by_day.current_label ?? "Current"}
                    stroke="#2E5CDB"
                    strokeWidth={2.5}
                    dot={false}
                    activeDot={{ r: 4 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="previous"
                    name={sales?.revenue_by_day.previous_label ?? "Previous"}
                    stroke="#D0D5DD"
                    strokeWidth={2}
                    strokeDasharray="5 5"
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <div className="space-y-4">
          <section className="rounded-2xl border border-[#E4E6EB] bg-white p-5">
            <h2 className="text-[15px] font-semibold text-[#101828]">
              By warehouse
            </h2>
            <div className="mt-4 space-y-5">
              {loading
                ? Array.from({ length: 3 }).map((_, i) => (
                    <Skeleton key={i} className="h-16 w-full" />
                  ))
                : warehouses.map((wh) => {
                    const share =
                      typeof wh.share_pct === "number" && Number.isFinite(wh.share_pct)
                        ? Math.min(Math.max(wh.share_pct, 0), 100)
                        : 0;
                    return (
                      <div key={wh.warehouse_id} className="min-w-0">
                        <div className="flex items-baseline justify-between gap-3">
                          <p className="min-w-0 truncate text-[14px] font-medium text-[#101828]">
                            {wh.warehouse_name}
                          </p>
                          <p className="shrink-0 text-[14px] font-semibold text-[#101828]">
                            {wh.revenue_formatted}
                          </p>
                        </div>
                        <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[#EEF4FF]">
                          <div
                            className="h-full rounded-full bg-primary"
                            style={{ width: `${share}%` }}
                          />
                        </div>
                        <div className="mt-1.5 flex items-center justify-between gap-3">
                          <p className="text-[12px] text-[#667085]">
                            {formatInt(wh.orders_count)} orders
                          </p>
                          <p
                            className={cn(
                              "text-[12px] font-medium",
                              changeToneClass(null, wh.change_pct),
                            )}
                          >
                            {typeof wh.change_pct === "number"
                              ? `${wh.change_pct > 0 ? "+" : ""}${wh.change_pct}%`
                              : "-"}
                          </p>
                        </div>
                      </div>
                    );
                  })}
              {!loading && warehouses.length === 0 ? (
                <p className="text-[13px] text-[#667085]">No warehouse data</p>
              ) : null}
            </div>
          </section>

          <section className="rounded-2xl border border-[#E4E6EB] bg-white p-5">
            <h2 className="text-[15px] font-semibold text-[#101828]">
              Where orders came from
            </h2>
            {loading ? (
              <Skeleton className="mt-4 h-10 w-full rounded-full" />
            ) : (
              <>
                <div className="mt-4 flex h-3 overflow-hidden rounded-full bg-[#F2F4F7]">
                  {sources.map((source, index) => (
                    <div
                      key={source.key}
                      style={{
                        width: `${Math.max(source.share_pct, 0)}%`,
                        backgroundColor:
                          SOURCE_COLORS[index % SOURCE_COLORS.length],
                      }}
                      title={`${source.label}: ${source.share_pct}%`}
                    />
                  ))}
                </div>
                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2">
                  {sources.map((source, index) => (
                    <div
                      key={source.key}
                      className="flex items-center gap-2 text-[12px] text-[#475467]"
                    >
                      <span
                        className="size-2.5 rounded-full"
                        style={{
                          backgroundColor:
                            SOURCE_COLORS[index % SOURCE_COLORS.length],
                        }}
                      />
                      {source.label}{" "}
                      <span className="font-medium text-[#101828]">
                        {Math.round(source.share_pct)}%
                      </span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </section>
        </div>
      </div>

      <section className="overflow-hidden rounded-2xl border border-[#E4E6EB] bg-white">
        <div className="flex items-center justify-between gap-3 px-5 py-4">
          <h2 className="text-[15px] font-semibold text-[#101828]">
            Revenue by category
          </h2>
          <button
            type="button"
            onClick={() => void handleExportCategories()}
            disabled={exportingCsv}
            className="text-[13px] font-medium text-primary hover:underline disabled:opacity-60"
          >
            Export table
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full text-left">
            <thead>
              <tr className="border-y border-[#E4E6EB] text-[12px] font-medium text-[#667085]">
                <th className="px-5 py-3">Category</th>
                <th className="px-5 py-3">Orders</th>
                <th className="px-5 py-3">Revenue</th>
                <th className="px-5 py-3">vs prev</th>
                <th className="px-5 py-3 min-w-40">Share</th>
              </tr>
            </thead>
            <tbody>
              {loading
                ? Array.from({ length: 5 }).map((_, i) => (
                    <tr key={i} className="border-b border-[#F2F4F7]">
                      <td colSpan={5} className="px-5 py-3">
                        <Skeleton className="h-5 w-full" />
                      </td>
                    </tr>
                  ))
                : categories.map((row) => (
                    <tr
                      key={row.category_id}
                      className="border-b border-[#F2F4F7] text-[13px] last:border-0"
                    >
                      <td className="px-5 py-3 font-medium text-[#101828]">
                        {row.category_name}
                      </td>
                      <td className="px-5 py-3 text-[#475467]">
                        {formatInt(row.orders_count)}
                      </td>
                      <td className="px-5 py-3 font-medium text-[#101828]">
                        {row.revenue_formatted}
                      </td>
                      <td
                        className={cn(
                          "px-5 py-3 font-medium",
                          changeToneClass(null, row.change_pct),
                        )}
                      >
                        {typeof row.change_pct === "number"
                          ? `${row.change_pct > 0 ? "+" : ""}${row.change_pct}%`
                          : "-"}
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#F2F4F7]">
                            <div
                              className="h-full rounded-full bg-primary"
                              style={{
                                width: `${Math.min(Math.max(row.share_pct, 0), 100)}%`,
                              }}
                            />
                          </div>
                          <span className="w-10 text-right text-[#475467]">
                            {Math.round(row.share_pct)}%
                          </span>
                        </div>
                      </td>
                    </tr>
                  ))}
              {!loading && categories.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-5 py-8 text-center text-[13px] text-[#667085]"
                  >
                    No category data
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
