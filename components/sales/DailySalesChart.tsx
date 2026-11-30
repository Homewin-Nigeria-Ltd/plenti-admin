"use client";

import { useMemo } from "react";
import { Bar, BarChart, Cell, XAxis } from "recharts";
import { ChartContainer, ChartTooltip } from "@/components/ui/chart";
import { formatNairaCompact } from "./salesView";

type Point = { label: string; value: number; isToday?: boolean };

export function DailySalesChart({ data }: { data: Point[] }) {
  const chartData = useMemo(() => data, [data]);

  return (
    <ChartContainer
      config={{ value: { label: "Sales", color: "#84ADFF" } }}
      className="aspect-auto h-[240px] w-full"
    >
      <BarChart data={chartData} barCategoryGap="18%">
        <XAxis
          dataKey="label"
          axisLine={false}
          tickLine={false}
          interval="preserveStartEnd"
          tick={{ fill: "#98A2B3", fontSize: 11 }}
          ticks={
            chartData.length > 1
              ? [chartData[0].label, chartData[chartData.length - 1].label]
              : undefined
          }
        />
        <ChartTooltip
          cursor={{ fill: "rgba(15, 23, 42, 0.04)" }}
          content={({ active, payload }) => {
            if (!active || !payload?.length) return null;
            const item = payload[0].payload as Point;
            return (
              <div className="rounded-lg border border-[#E4E6EB] bg-white px-2.5 py-1.5 text-[12px] text-[#344054] shadow-sm">
                {item.label}: {formatNairaCompact(item.value)}
              </div>
            );
          }}
        />
        <Bar dataKey="value" radius={[4, 4, 0, 0]}>
          {chartData.map((entry, index) => (
            <Cell
              key={`${entry.label}-${index}`}
              fill={entry.isToday ? "#F79009" : "#84ADFF"}
            />
          ))}
        </Bar>
      </BarChart>
    </ChartContainer>
  );
}
