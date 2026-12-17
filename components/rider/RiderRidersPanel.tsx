"use client";

import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { useRiderStore } from "@/store/useRiderStore";
import type { AdminRider } from "@/types/RiderTypes";
import { Search, Star } from "lucide-react";
import { useRouter } from "next/navigation";
import * as React from "react";
import { useDebounce } from "use-debounce";
import {
  formatCount,
  liveStatusTone,
  riderAvatarTone,
  riderInitials,
  riderPhone,
} from "./riderView";

const STATUS_FILTERS = [
  { id: "any", label: "Any status" },
  { id: "free", label: "Free" },
  { id: "on_delivery", label: "On delivery" },
  { id: "offline", label: "Offline" },
] as const;

export default function RiderRidersPanel() {
  const router = useRouter();
  const [search, setSearch] = React.useState("");
  const [debouncedSearch] = useDebounce(search, 400);
  const [warehouseId, setWarehouseId] = React.useState<number | "all">("all");
  const [status, setStatus] = React.useState("any");
  const [page, setPage] = React.useState(1);

  const {
    riders,
    loading,
    currentPage,
    lastPage,
    totalItems,
    warehouses,
    fetchRiders,
  } = useRiderStore();

  React.useEffect(() => {
    void fetchRiders({
      page,
      search: debouncedSearch,
      warehouse_id: warehouseId === "all" ? undefined : warehouseId,
      status,
    });
  }, [page, debouncedSearch, warehouseId, status, fetchRiders]);

  const warehouseOptions = warehouses;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="relative max-w-md flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#98A2B3]" />
          <Input
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder="Search name, phone or plate"
            className="h-10 rounded-lg border-[#E4E6EB] bg-white pl-9 text-[13px] shadow-none focus-visible:ring-0"
          />
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-2">
        <div className="flex w-full min-w-0 items-center gap-0.5 overflow-x-auto rounded-xl bg-[#F2F4F7] p-1 [scrollbar-width:thin] sm:w-[340px]">
          <FilterChip
            active={warehouseId === "all"}
            onClick={() => {
              setWarehouseId("all");
              setPage(1);
            }}
          >
            All warehouses
          </FilterChip>
          {warehouseOptions.map((warehouse) => (
            <FilterChip
              key={warehouse.id}
              active={warehouseId === warehouse.id}
              onClick={() => {
                setWarehouseId(warehouse.id);
                setPage(1);
              }}
            >
              {warehouse.name}
            </FilterChip>
          ))}
        </div>
        <div className="flex max-w-full items-center gap-0.5 overflow-x-auto rounded-xl bg-[#F2F4F7] p-1 [scrollbar-width:thin]">
          {STATUS_FILTERS.map((chip) => (
            <FilterChip
              key={chip.id}
              active={status === chip.id}
              onClick={() => {
                setStatus(chip.id);
                setPage(1);
              }}
            >
              {chip.label}
            </FilterChip>
          ))}
        </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-[#E4E6EB] bg-white">
        {loading && riders.length === 0 ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : riders.length === 0 ? (
          <p className="p-10 text-center text-sm text-[#667085]">No riders found</p>
        ) : (
          <RidersLiveTable
            rows={riders}
            onView={(rider) => router.push(`/rider/${rider.id}`)}
          />
        )}
        <div className="flex items-center justify-between border-t border-[#E4E6EB] px-4 py-3 text-[12px] text-[#667085]">
          <p>
            Showing {riders.length} of {formatCount(totalItems)} riders
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={(currentPage || page) <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-lg border border-[#E4E6EB] px-3 py-1.5 text-[13px] text-[#344054] disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={(currentPage || page) >= (lastPage || 1)}
              onClick={() => setPage((p) => p + 1)}
              className="rounded-lg border border-[#E4E6EB] px-3 py-1.5 text-[13px] text-[#344054] disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "shrink-0 rounded-lg px-3 py-1.5 text-[13px] font-medium whitespace-nowrap transition-colors",
        active ? "bg-white text-[#101828] shadow-sm" : "text-[#475467] hover:text-[#101828]",
      )}
    >
      {children}
    </button>
  );
}

function RiderAvatar({ name, src }: { name: string; src?: string | null }) {
  const tone = riderAvatarTone(name);
  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={src} alt={name} className="size-8 shrink-0 rounded-full object-cover" />
    );
  }
  return (
    <span
      className="inline-flex size-8 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold"
      style={{ backgroundColor: tone.bg, color: tone.text }}
    >
      {riderInitials(name)}
    </span>
  );
}

function RidersLiveTable({
  rows,
  onView,
}: {
  rows: AdminRider[];
  onView: (rider: AdminRider) => void;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[960px] text-left">
        <thead>
          <tr className="border-b border-[#E4E6EB] text-[12px] font-medium text-[#667085]">
            <th className="px-4 py-3">Rider</th>
            <th className="px-4 py-3">Warehouse</th>
            <th className="px-4 py-3">Vehicle</th>
            <th className="px-4 py-3">Right now</th>
            <th className="px-4 py-3">Today</th>
            <th className="px-4 py-3">Rating</th>
            <th className="px-4 py-3" />
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const tone = liveStatusTone(row.live_status || row.live_status_label);
            return (
              <tr key={row.id} className="border-b border-[#F2F4F7] last:border-0 hover:bg-[#F9FAFB]">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <RiderAvatar name={row.name} src={row.avatar || row.avatar_url} />
                    <div>
                      <p className="text-[13px] font-medium text-[#101828]">{row.name}</p>
                      <p className="text-[12px] text-[#98A2B3]">{riderPhone(row)}</p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 text-[13px] text-[#344054]">
                  {row.warehouse_name || "-"}
                </td>
                <td className="px-4 py-3 text-[13px] text-[#344054]">
                  <p>{row.vehicle_label || row.vehicle_type || "-"}</p>
                  <p className="text-[12px] text-[#98A2B3]">{row.vehicle_plate_number || "-"}</p>
                </td>
                <td className="px-4 py-3">
                  <p className={cn("flex items-center gap-1.5 text-[13px] font-medium", tone.text)}>
                    <span className={cn("size-1.5 rounded-full", tone.dot)} />
                    {row.live_status_label || row.live_status || "-"}
                  </p>
                  <p className="text-[12px] text-[#98A2B3]">{row.live_status_detail || "-"}</p>
                </td>
                <td className="px-4 py-3 text-[13px] text-[#344054]">
                  {row.deliveries_today ?? 0}
                </td>
                <td className="px-4 py-3">
                  <span className="inline-flex items-center gap-1 text-[13px] font-medium text-[#101828]">
                    {row.rating ?? "-"}
                    <Star className="size-3.5 fill-[#F79009] text-[#F79009]" />
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => onView(row)}
                    className="text-[13px] font-medium text-primary"
                  >
                    View
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
