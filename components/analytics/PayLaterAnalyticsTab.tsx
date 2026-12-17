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
import { cn } from "@/lib/utils";
import { AnalyticsKpiCard } from "./AnalyticsKpiCard";
import { formatInt, PAY_LATER_DESIGN_DEFAULTS } from "./analyticsView";

/**
 * Pay later tab UI from mocks. No public analytics endpoint was documented yet,
 * so values use design defaults until an API is provided.
 */
export function PayLaterAnalyticsTab() {
  const data = PAY_LATER_DESIGN_DEFAULTS;
  const [range, setRange] = React.useState<"30d" | "6m" | "12m">(data.range);
  const maxFunnel = Math.max(...data.funnel.map((f) => f.value), 1);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl bg-[#F2F4F7] p-1 text-[13px]">
          {(
            [
              { id: "30d", label: "30 days" },
              { id: "6m", label: "6 months" },
              { id: "12m", label: "12 months" },
            ] as const
          ).map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => setRange(option.id)}
              className={cn(
                "rounded-lg px-3 py-1.5",
                range === option.id
                  ? "bg-white font-medium text-[#101828] shadow-sm"
                  : "text-[#667085]",
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="rounded-lg border border-[#E4E6EB] bg-white px-3 py-1.5 text-[13px] font-medium text-[#344054]"
        >
          Export
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <AnalyticsKpiCard
          label={`BNPL GMV · ${range === "6m" ? "6 months" : range === "12m" ? "12 months" : "30 days"}`}
          value={data.kpis.gmv.value}
          sub={data.kpis.gmv.subtitle}
        />
        <AnalyticsKpiCard
          label="Repayment rate"
          value={data.kpis.repayment.value}
          sub={data.kpis.repayment.subtitle}
        />
        <AnalyticsKpiCard
          label="Default rate"
          value={data.kpis.default_rate.value}
          sub={data.kpis.default_rate.subtitle}
        />
        <AnalyticsKpiCard
          label="Net revenue"
          value={data.kpis.net_revenue.value}
          sub={data.kpis.net_revenue.subtitle}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <section className="rounded-2xl border border-[#E4E6EB] bg-white p-5">
          <h2 className="text-[15px] font-semibold text-[#101828]">
            PAR 1, PAR 7, PAR 30
          </h2>
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.par_series}>
                <CartesianGrid stroke="#F2F4F7" vertical={false} />
                <XAxis
                  dataKey="label"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: "#98A2B3", fontSize: 11 }}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: "#98A2B3", fontSize: 11 }}
                  tickFormatter={(v) => `${v}%`}
                  width={36}
                />
                <Tooltip
                  formatter={(value) =>
                    typeof value === "number" ? `${value}%` : String(value ?? "")
                  }
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Line
                  type="monotone"
                  dataKey="par1"
                  name="PAR 1"
                  stroke="#F79009"
                  strokeWidth={2}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="par7"
                  name="PAR 7"
                  stroke="#F04438"
                  strokeWidth={2}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="par30"
                  name="PAR 30"
                  stroke="#B42318"
                  strokeWidth={2}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-2xl border border-[#E4E6EB] bg-white p-5">
          <h2 className="text-[15px] font-semibold text-[#101828]">
            Application funnel
          </h2>
          <div className="mt-5 space-y-4">
            {data.funnel.map((step) => (
              <div key={step.label}>
                <div className="mb-1 flex items-center justify-between gap-2 text-[13px]">
                  <span className="font-medium text-[#101828]">{step.label}</span>
                  <span className="text-[#475467]">
                    {formatInt(step.value)}
                    {step.note ? (
                      <span className="ml-2 text-[#98A2B3]">{step.note}</span>
                    ) : null}
                  </span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-[#F2F4F7]">
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{ width: `${(step.value / maxFunnel) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(280px,1fr)]">
        <section className="overflow-hidden rounded-2xl border border-[#E4E6EB] bg-white">
          <div className="px-5 py-4">
            <h2 className="text-[15px] font-semibold text-[#101828]">
              Customer credit performance by band
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full text-left">
              <thead>
                <tr className="border-y border-[#E4E6EB] text-[12px] font-medium text-[#667085]">
                  <th className="px-5 py-3">Band</th>
                  <th className="px-5 py-3">Customers</th>
                  <th className="px-5 py-3">Average limit</th>
                  <th className="px-5 py-3">On time</th>
                  <th className="px-5 py-3">Default</th>
                </tr>
              </thead>
              <tbody>
                {data.bands.map((band) => (
                  <tr
                    key={band.band}
                    className="border-b border-[#F2F4F7] text-[13px] last:border-0"
                  >
                    <td className="px-5 py-3 font-medium text-[#101828]">
                      {band.band}
                    </td>
                    <td className="px-5 py-3 text-[#475467]">
                      {formatInt(band.customers)}
                    </td>
                    <td className="px-5 py-3 text-[#101828]">{band.avg_limit}</td>
                    <td className="px-5 py-3 text-[#101828]">{band.on_time}</td>
                    <td
                      className={cn(
                        "px-5 py-3 font-medium",
                        band.default_warn
                          ? "text-[#D92D20]"
                          : "text-[#101828]",
                      )}
                    >
                      {band.default_rate}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-2xl border border-[#E4E6EB] bg-white p-5">
          <h2 className="text-[15px] font-semibold text-[#101828]">
            Collections performance
          </h2>
          <ul className="mt-4 space-y-3">
            {data.collections.map((row) => (
              <li
                key={row.label}
                className="flex items-center justify-between gap-3 text-[13px]"
              >
                <span className="text-[#667085]">{row.label}</span>
                <span
                  className={cn(
                    "font-medium",
                    row.warn ? "text-[#D92D20]" : "text-[#101828]",
                  )}
                >
                  {row.value}
                  {row.hint ? (
                    <span
                      className={cn(
                        "ml-2",
                        row.hintGood ? "text-[#027A48]" : "text-[#667085]",
                      )}
                    >
                      {row.hint}
                    </span>
                  ) : null}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
