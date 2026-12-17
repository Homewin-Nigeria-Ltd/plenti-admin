"use client";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { useRiderStore } from "@/store/useRiderStore";
import { ChevronLeft, MessageSquare, Phone, Star } from "lucide-react";
import { useRouter } from "next/navigation";
import * as React from "react";
import { toast } from "sonner";
import {
  formatNaira,
  formatNgPhone,
  liveStatusTone,
  riderAvatarTone,
  riderInitials,
} from "./riderView";

export default function RiderProfilePage({ riderId }: { riderId: number }) {
  const router = useRouter();
  const {
    singleRider,
    riderKpis,
    todaysTrips,
    riderDocuments,
    latestReviews,
    loadingSingle,
    suspending,
    fetchRiderDetail,
    suspendRider,
    unsuspendRider,
  } = useRiderStore();

  React.useEffect(() => {
    void fetchRiderDetail(riderId);
  }, [riderId, fetchRiderDetail]);

  const rider = singleRider;
  const tone = liveStatusTone(rider?.live_status || rider?.live_status_label);
  const isSuspended = (rider?.rider_status ?? "").toLowerCase() === "suspended";

  const handleSuspend = async () => {
    if (!rider) return;
    const ok = isSuspended ? await unsuspendRider(rider.id) : await suspendRider(rider.id);
    if (ok) toast.success(isSuspended ? "Rider unsuspended" : "Rider suspended");
    else toast.error("Could not update rider");
  };

  if (loadingSingle && !rider) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (!rider) {
    return <p className="text-sm text-[#667085]">Rider not found.</p>;
  }

  return (
    <div className="space-y-5">
      <button
        type="button"
        onClick={() => router.push("/rider")}
        className="inline-flex items-center gap-1 text-[13px] text-[#667085]"
      >
        <ChevronLeft className="size-4" />
        All riders
      </button>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <ProfileAvatar name={rider.name} src={rider.avatar || rider.avatar_url} />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-[22px] font-semibold text-[#101828]">{rider.name}</h1>
              <span className={cn("inline-flex items-center gap-1.5 text-[13px] font-medium", tone.text)}>
                <span className={cn("size-1.5 rounded-full", tone.dot)} />
                {rider.live_status_label || rider.live_status || "-"}
              </span>
            </div>
            <p className="text-[13px] text-[#667085]">
              Rider · {rider.warehouse_name || "-"}
              {rider.since_label ? ` · ${rider.since_label}` : ""}
            </p>
            <p className="text-[13px] text-[#667085]">
              {formatNgPhone(rider.phone_number || rider.phone)} ·{" "}
              {rider.vehicle_label || rider.vehicle_type || "-"}
              {rider.vehicle_plate_number ? ` · ${rider.vehicle_plate_number}` : ""}
              {rider.vehicle_capacity_label ? ` · ${rider.vehicle_capacity_label}` : ""}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            className="h-10 rounded-lg"
            onClick={() => router.push(`/rider/chat?riderId=${rider.id}`)}
          >
            <MessageSquare className="size-4" />
            Message
          </Button>
          <Button asChild variant="outline" className="h-10 rounded-lg">
            <a href={`tel:${String(rider.phone_number || rider.phone || "").replace(/[^\d+]/g, "")}`}>
              <Phone className="size-4" />
              Call
            </a>
          </Button>
          <Button
            className="h-10 rounded-lg bg-[#D92D20] text-white hover:bg-[#B42318]"
            disabled={suspending}
            onClick={() => void handleSuspend()}
          >
            {isSuspended ? "Unsuspend" : "Suspend"}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi
          label={`Trips in ${riderKpis?.trips_this_month?.month || "this month"}`}
          value={String(riderKpis?.trips_this_month?.count ?? 0)}
          hint={`${riderKpis?.trips_this_month?.today_count ?? rider.deliveries_today ?? 0} today`}
        />
        <Kpi
          label="On time"
          value={`${riderKpis?.on_time?.percentage ?? 0}%`}
          hint={riderKpis?.on_time?.subtitle || "-"}
        />
        <Kpi
          label="Rating"
          value={String(riderKpis?.rating?.average ?? rider.rating ?? "-")}
          hint={`From ${riderKpis?.rating?.reviews_count ?? 0} customers`}
        />
        <Kpi
          label={`Earned in ${riderKpis?.earnings_this_month?.month || "this month"}`}
          value={formatNaira(riderKpis?.earnings_this_month?.total)}
          hint={`${formatNaira(riderKpis?.earnings_this_month?.per_trip_average)} a trip`}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="overflow-hidden rounded-xl border border-[#E4E6EB] bg-white lg:col-span-2">
          <div className="flex items-center justify-between border-b border-[#E4E6EB] px-4 py-3">
            <p className="text-[14px] font-semibold text-[#101828]">Today&apos;s trips</p>
            <p className="text-[12px] text-[#667085]">
              {todaysTrips?.avg_broadcast_accept_label || "-"}
            </p>
          </div>
          {(todaysTrips?.items ?? []).length === 0 ? (
            <p className="p-8 text-center text-sm text-[#667085]">No trips today</p>
          ) : (
            <div className="divide-y divide-[#F2F4F7]">
              {(todaysTrips?.items ?? []).map((trip) => (
                <div key={trip.plenti_delivery_id ?? trip.order_number} className="flex items-center gap-3 px-4 py-3">
                  <p className="w-24 text-[13px] font-medium text-[#101828]">{trip.order_number}</p>
                  <p className="min-w-0 flex-1 text-[13px] text-[#344054]">
                    {trip.customer_name}
                    {trip.area ? ` · ${trip.area}` : ""}
                  </p>
                  <p className="text-[12px] text-[#98A2B3]">{trip.time_label}</p>
                  <p className="w-20 text-[12px] text-[#667085]">{trip.duration_label || "-"}</p>
                  <span className="text-[13px] text-[#344054]">{trip.status_label || trip.status}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div className="rounded-xl border border-[#E4E6EB] bg-white p-4">
            <p className="mb-3 text-[14px] font-semibold text-[#101828]">Documents</p>
            <div className="space-y-2">
              {riderDocuments.length === 0 ? (
                <p className="text-[13px] text-[#667085]">-</p>
              ) : (
                riderDocuments.map((doc) => (
                  <div key={doc.id ?? doc.document_type} className="flex items-start justify-between gap-2">
                    <p className="text-[13px] text-[#344054]">{doc.label || doc.document_type}</p>
                    <p className={cn("text-[12px]", doc.is_warning ? "text-[#D92D20]" : "text-[#667085]")}>
                      {doc.status_detail || doc.status || "-"}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
          <div className="rounded-xl border border-[#E4E6EB] bg-white p-4">
            <p className="mb-3 text-[14px] font-semibold text-[#101828]">Latest reviews</p>
            {latestReviews.length === 0 ? (
              <p className="text-[13px] text-[#667085]">-</p>
            ) : (
              latestReviews.map((review) => (
                <div key={review.id} className="mb-3 last:mb-0">
                  <div className="flex items-center gap-1">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        className={cn(
                          "size-3.5",
                          i < (review.rating ?? 0)
                            ? "fill-[#F79009] text-[#F79009]"
                            : "text-[#E4E6EB]",
                        )}
                      />
                    ))}
                  </div>
                  <p className="mt-1 text-[13px] text-[#344054]">{review.comment || "-"}</p>
                  <p className="text-[12px] text-[#98A2B3]">
                    {review.reviewer_name}
                    {review.rated_ago_label ? ` · ${review.rated_ago_label}` : ""}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function Kpi({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="rounded-xl border border-[#E4E6EB] bg-white p-4">
      <p className="text-[12px] text-[#667085]">{label}</p>
      <p className="mt-1 text-[22px] font-semibold text-[#101828]">{value}</p>
      <p className="text-[12px] text-[#98A2B3]">{hint}</p>
    </div>
  );
}

function ProfileAvatar({ name, src }: { name: string; src?: string | null }) {
  const tone = riderAvatarTone(name);
  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={src} alt={name} className="size-14 rounded-full object-cover" />
    );
  }
  return (
    <span
      className="inline-flex size-14 items-center justify-center rounded-full text-lg font-semibold"
      style={{ backgroundColor: tone.bg, color: tone.text }}
    >
      {riderInitials(name)}
    </span>
  );
}
