"use client";

import Link from "next/link";
import { Star } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { useAnalyticsStore } from "@/store/useAnalyticsStore";
import { cn } from "@/lib/utils";
import { AnalyticsKpiCard } from "./AnalyticsKpiCard";
import { formatInt } from "./analyticsView";

export function DeliveryAnalyticsTab() {
  const { delivery, loadingDelivery } = useAnalyticsStore();
  const loading = loadingDelivery && !delivery;
  const kpis = delivery?.kpis;
  const warehouses = delivery?.delivery_time_by_warehouse ?? [];
  const riders = delivery?.riders ?? [];
  const maxMinutes = Math.max(...warehouses.map((w) => w.total_minutes), 1);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <AnalyticsKpiCard
          label="Average delivery"
          value={kpis?.average_delivery.formatted ?? "-"}
          changeLabel={kpis?.average_delivery.change_label}
          changePct={
            typeof kpis?.average_delivery.delta_minutes === "number"
              ? -kpis.average_delivery.delta_minutes
              : null
          }
          loading={loading}
        />
        <AnalyticsKpiCard
          label="On time"
          value={kpis?.on_time.formatted ?? "-"}
          changeLabel={kpis?.on_time.change_label}
          changePct={kpis?.on_time.delta_pts}
          loading={loading}
        />
        <AnalyticsKpiCard
          label="Rider accepts in"
          value={kpis?.rider_accepts_in.formatted ?? "-"}
          sub={kpis?.rider_accepts_in.subtitle}
          loading={loading}
        />
        <AnalyticsKpiCard
          label="Failed deliveries"
          value={kpis?.failed_deliveries.formatted ?? "-"}
          sub={kpis?.failed_deliveries.subtitle}
          loading={loading}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <section className="rounded-2xl border border-[#E4E6EB] bg-white p-5">
          <h2 className="text-[15px] font-semibold text-[#101828]">
            Delivery time by warehouse
          </h2>
          <div className="mt-2 flex flex-wrap gap-3 text-[12px] text-[#667085]">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm bg-[#F79009]" /> Rider accepts
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm bg-[#93C5FD]" /> Pickup
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm bg-[#2E5CDB]" /> On the road
            </span>
          </div>
          <div className="mt-5 space-y-5">
            {loading
              ? Array.from({ length: 3 }).map((_, i) => (
                  <Skeleton key={i} className="h-14 w-full" />
                ))
              : warehouses.map((wh) => {
                  const acceptPct = (wh.accept_minutes / maxMinutes) * 100;
                  const pickupPct = (wh.pickup_minutes / maxMinutes) * 100;
                  const ridePct = (wh.ride_minutes / maxMinutes) * 100;
                  return (
                    <div key={wh.warehouse_id}>
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <p className="text-[14px] font-medium text-[#101828]">
                          {wh.warehouse_name}
                        </p>
                        <p className="text-[13px] font-semibold text-[#101828]">
                          {wh.total_label ?? `${wh.total_minutes} min`}
                        </p>
                      </div>
                      <div className="flex h-3 overflow-hidden rounded-full bg-[#F2F4F7]">
                        <div
                          className="h-full bg-[#F79009]"
                          style={{ width: `${acceptPct}%` }}
                        />
                        <div
                          className="h-full bg-[#93C5FD]"
                          style={{ width: `${pickupPct}%` }}
                        />
                        <div
                          className="h-full bg-[#2E5CDB]"
                          style={{ width: `${ridePct}%` }}
                        />
                      </div>
                      <p className="mt-1.5 text-[12px] text-[#667085]">
                        {wh.breakdown_label ||
                          `${wh.accept_minutes} min to accept · ${wh.pickup_minutes} min pickup · ${wh.ride_minutes} min ride`}
                      </p>
                    </div>
                  );
                })}
            {!loading && warehouses.length === 0 ? (
              <p className="text-[13px] text-[#667085]">No warehouse timing data</p>
            ) : null}
          </div>
        </section>

        <section className="overflow-hidden rounded-2xl border border-[#E4E6EB] bg-white">
          <div className="flex items-center justify-between gap-3 px-5 py-4">
            <h2 className="text-[15px] font-semibold text-[#101828]">Riders</h2>
            <Link
              href="/rider"
              className="text-[13px] font-medium text-primary hover:underline"
            >
              All riders
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full text-left">
              <thead>
                <tr className="border-y border-[#E4E6EB] text-[12px] font-medium text-[#667085]">
                  <th className="px-5 py-3">Rider</th>
                  <th className="px-5 py-3">Warehouse</th>
                  <th className="px-5 py-3">Trips</th>
                  <th className="px-5 py-3">On time</th>
                  <th className="px-5 py-3">Rating</th>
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
                  : riders.map((rider) => (
                      <tr
                        key={rider.rider_id}
                        className="border-b border-[#F2F4F7] text-[13px] last:border-0"
                      >
                        <td className="px-5 py-3">
                          <div className="flex items-center gap-3">
                            <Avatar className="size-8">
                              {rider.avatar ? (
                                <AvatarImage src={rider.avatar} alt="" />
                              ) : null}
                              <AvatarFallback className="bg-[#EEF4FF] text-[11px] text-primary">
                                {rider.name
                                  .split(" ")
                                  .map((p) => p[0])
                                  .join("")
                                  .slice(0, 2)
                                  .toUpperCase()}
                              </AvatarFallback>
                            </Avatar>
                            <span className="font-medium text-[#101828]">
                              {rider.name}
                            </span>
                          </div>
                        </td>
                        <td className="px-5 py-3 text-[#475467]">
                          {rider.warehouse_name || "-"}
                        </td>
                        <td className="px-5 py-3 text-[#475467]">
                          {formatInt(rider.trips_count)}
                        </td>
                        <td
                          className={cn(
                            "px-5 py-3 font-medium",
                            rider.on_time_pct < 90
                              ? "text-[#B54708]"
                              : "text-[#101828]",
                          )}
                        >
                          {Math.round(rider.on_time_pct)}%
                        </td>
                        <td className="px-5 py-3">
                          <span className="inline-flex items-center gap-1 font-medium text-[#101828]">
                            <Star className="size-3.5 fill-[#F79009] text-[#F79009]" />
                            {rider.rating.toFixed(1)}
                          </span>
                        </td>
                      </tr>
                    ))}
                {!loading && riders.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-5 py-8 text-center text-[13px] text-[#667085]"
                    >
                      No riders
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
