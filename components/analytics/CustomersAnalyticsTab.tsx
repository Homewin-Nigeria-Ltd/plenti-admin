"use client";

import Link from "next/link";
import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { useAnalyticsStore } from "@/store/useAnalyticsStore";
import { AnalyticsKpiCard } from "./AnalyticsKpiCard";
import { formatInt } from "./analyticsView";

export function CustomersAnalyticsTab() {
  const { customers, loadingCustomers } = useAnalyticsStore();
  const loading = loadingCustomers && !customers;
  const kpis = customers?.kpis;
  const weeks = customers?.new_and_returning ?? [];
  const cities = customers?.by_city ?? [];
  const top = customers?.top_customers ?? [];
  const maxCity = Math.max(...cities.map((c) => c.customers_count), 1);

  const chartData = weeks.map((w) => ({
    label: w.label,
    returning: w.returning_count,
    new: w.new_count,
    total: w.total_count,
  }));

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <AnalyticsKpiCard
          label="Active customers"
          value={formatInt(kpis?.active_customers.count)}
          changeLabel={kpis?.active_customers.change_label}
          changePct={kpis?.active_customers.change_pct}
          loading={loading}
        />
        <AnalyticsKpiCard
          label="New customers"
          value={formatInt(kpis?.new_customers.count)}
          changeLabel={kpis?.new_customers.change_label}
          changePct={kpis?.new_customers.change_pct}
          loading={loading}
        />
        <AnalyticsKpiCard
          label="Repeat rate"
          value={kpis?.repeat_rate.formatted ?? "-"}
          changeLabel={kpis?.repeat_rate.change_label}
          changePct={kpis?.repeat_rate.delta_pts}
          loading={loading}
        />
        <AnalyticsKpiCard
          label="Visit to order"
          value={kpis?.visit_to_order.formatted ?? "-"}
          changeLabel={kpis?.visit_to_order.change_label}
          changePct={kpis?.visit_to_order.delta_pts}
          loading={loading}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.55fr)_minmax(280px,1fr)]">
        <section className="rounded-2xl border border-[#E4E6EB] bg-white p-5">
          <h2 className="text-[15px] font-semibold text-[#101828]">
            New and returning customers
          </h2>
          <div className="mt-2 flex items-center gap-4 text-[12px] text-[#667085]">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm bg-[#1D4ED8]" /> Returning
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm bg-[#93C5FD]" /> New
            </span>
          </div>
          {loading ? (
            <Skeleton className="mt-4 h-64 w-full rounded-xl" />
          ) : (
            <div className="mt-4 h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 20, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke="#F2F4F7" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tickLine={false}
                    axisLine={false}
                    tick={{ fill: "#98A2B3", fontSize: 11 }}
                  />
                  <YAxis hide />
                  <Tooltip
                    cursor={{ fill: "#F9FAFB" }}
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const row = payload[0]?.payload as (typeof chartData)[number];
                      return (
                        <div className="rounded-lg border border-[#E4E6EB] bg-white px-3 py-2 text-[12px] shadow-sm">
                          <p className="font-medium text-[#101828]">
                            {row.label}: {formatInt(row.total)}
                          </p>
                          <p className="text-[#667085]">
                            Returning {formatInt(row.returning)} · New{" "}
                            {formatInt(row.new)}
                          </p>
                        </div>
                      );
                    }}
                  />
                  <Bar
                    dataKey="returning"
                    stackId="a"
                    fill="#1D4ED8"
                    radius={[0, 0, 0, 0]}
                  />
                  <Bar
                    dataKey="new"
                    stackId="a"
                    fill="#93C5FD"
                    radius={[4, 4, 0, 0]}
                  >
                    <LabelList
                      dataKey="total"
                      position="top"
                      className="fill-[#667085] text-[11px]"
                      formatter={(value) =>
                        typeof value === "number" ? formatInt(value) : ""
                      }
                    />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-[#E4E6EB] bg-white p-5">
          <h2 className="text-[15px] font-semibold text-[#101828]">
            Customers by city
          </h2>
          <div className="mt-4 space-y-3">
            {loading
              ? Array.from({ length: 5 }).map((_, i) => (
                  <Skeleton key={i} className="h-8 w-full" />
                ))
              : cities.map((city) => (
                  <div key={city.city}>
                    <div className="mb-1 flex items-center justify-between gap-2 text-[13px]">
                      <span className="font-medium text-[#101828]">
                        {city.city}
                      </span>
                      <span className="text-[#475467]">
                        {formatInt(city.customers_count)}
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-[#F2F4F7]">
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{
                          width: `${(city.customers_count / maxCity) * 100}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
            {!loading && cities.length === 0 ? (
              <p className="text-[13px] text-[#667085]">No city data</p>
            ) : null}
          </div>
        </section>
      </div>

      <section className="overflow-hidden rounded-2xl border border-[#E4E6EB] bg-white">
        <div className="flex items-center justify-between gap-3 px-5 py-4">
          <h2 className="text-[15px] font-semibold text-[#101828]">
            Top customers
          </h2>
          <Link
            href="/user?type=customer"
            className="text-[13px] font-medium text-primary hover:underline"
          >
            All customers
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full text-left">
            <thead>
              <tr className="border-y border-[#E4E6EB] text-[12px] font-medium text-[#667085]">
                <th className="px-5 py-3">Customer</th>
                <th className="px-5 py-3">City</th>
                <th className="px-5 py-3">Orders</th>
                <th className="px-5 py-3">Spent</th>
                <th className="px-5 py-3">Last order</th>
              </tr>
            </thead>
            <tbody>
              {loading
                ? Array.from({ length: 5 }).map((_, i) => (
                    <tr key={i} className="border-b border-[#F2F4F7]">
                      <td colSpan={5} className="px-5 py-3">
                        <Skeleton className="h-8 w-full" />
                      </td>
                    </tr>
                  ))
                : top.map((row) => (
                    <tr
                      key={row.customer_id}
                      className="border-b border-[#F2F4F7] text-[13px] last:border-0"
                    >
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <Avatar className="size-8">
                            {row.avatar ? (
                              <AvatarImage src={row.avatar} alt="" />
                            ) : null}
                            <AvatarFallback className="bg-[#EEF4FF] text-[11px] text-primary">
                              {row.name
                                .split(" ")
                                .map((p) => p[0])
                                .join("")
                                .slice(0, 2)
                                .toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          <span className="font-medium text-[#101828]">
                            {row.name}
                          </span>
                        </div>
                      </td>
                      <td className="px-5 py-3 text-[#475467]">
                        {row.city || "-"}
                      </td>
                      <td className="px-5 py-3 text-[#475467]">
                        {formatInt(row.orders_count)}
                      </td>
                      <td className="px-5 py-3 font-medium text-[#101828]">
                        {row.spent_formatted}
                      </td>
                      <td className="px-5 py-3 text-[#475467]">
                        {row.last_order_label || "-"}
                      </td>
                    </tr>
                  ))}
              {!loading && top.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-5 py-8 text-center text-[13px] text-[#667085]"
                  >
                    No top customers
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
