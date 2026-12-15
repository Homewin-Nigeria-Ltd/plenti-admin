"use client";

import * as React from "react";
import { useMarketingStore } from "@/store/useMarketingStore";
import type { Banner } from "@/types/MarketingTypes";
import { cn } from "@/lib/utils";
import { Calendar, Loader2, MapPin, MoreHorizontal } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { EditBannerModal } from "./EditBannerModal";
import { useAccountStore } from "@/store/useAccountStore";
import { getMarketingPermissions } from "@/lib/modulePermissions";
import { filterChipClass, formatCount, formatTapRate } from "./marketingView";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

const CARD_TONES = [
  "from-primary to-[#1E3A8A]",
  "from-[#12B76A] to-[#027A48]",
  "from-[#F79009] to-[#DC6803]",
  "from-primary/90 to-primary",
  "from-[#344054] to-[#1D2939]",
  "from-[#027A48] to-[#054F31]",
];

const GENERIC_TYPES = new Set(["main", "in page", "in-page", "inpage"]);

function slotLabel(
  banner: Banner,
  placements: Array<{ value: string; position: number; label: string }>,
): string {
  if (banner.placement_label) return banner.placement_label;
  const loc = banner.screen_location || banner.slot;
  const match =
    placements.find(
      (item) => item.value === loc && (!banner.position || item.position === banner.position),
    ) ?? placements.find((item) => item.value === loc);
  if (match?.label) return match.label;
  if (loc === "home_top" || (loc === "home" && banner.position === 1)) return "Home · top";
  if (loc === "home_mid" || (loc === "home" && banner.position === 2)) return "Home · second";
  if (loc === "category_header") return "Category header";
  return (loc || "").replace(/_/g, " ") || "Home";
}

function bannerKicker(banner: Banner): string {
  const status = (banner.status || "").toLowerCase();
  if (status === "scheduled") return "COMING SOON";
  if (banner.subheading?.trim()) return banner.subheading.trim().toUpperCase();
  const type = (banner.banner_type || "").trim();
  if (type && !GENERIC_TYPES.has(type.toLowerCase())) return type.toUpperCase();
  if (banner.starts_at) {
    const date = new Date(banner.starts_at);
    if (!Number.isNaN(date.getTime())) {
      return date
        .toLocaleDateString("en-GB", { day: "numeric", month: "long" })
        .toUpperCase();
    }
  }
  return "PLENTI";
}

function statusMeta(banner: Banner): { label: string; className: string; key: string } {
  const raw = (banner.status || (banner.is_active ? "live" : "draft")).toLowerCase();
  if (raw === "active" || raw === "live") {
    return { key: "live", label: "Live", className: "bg-white/95 text-[#027A48]" };
  }
  if (raw === "scheduled") {
    return { key: "scheduled", label: "Scheduled", className: "bg-white/95 text-primary" };
  }
  if (raw === "expired" || raw === "ended") {
    return { key: "ended", label: "Ended", className: "bg-white/95 text-[#344054]" };
  }
  return { key: "draft", label: "Draft", className: "bg-white/95 text-[#667085]" };
}

function dateRange(banner: Banner): string {
  if (banner.schedule_label) return banner.schedule_label;
  if (!banner.starts_at && !banner.ends_at) return "Always on";
  const fmt = (iso?: string | null) => {
    if (!iso) return "";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  };
  const start = fmt(banner.starts_at);
  const end = fmt(banner.ends_at);
  if (start && end) return `${start} to ${end}`;
  return start || end || "Always on";
}

function statsLine(banner: Banner, key: string): React.ReactNode {
  if (key === "scheduled") {
    const days = banner.starts_in_days;
    if (days == null) return <span>Starts soon</span>;
    return <span>Starts in {days} {days === 1 ? "day" : "days"}</span>;
  }
  if (key === "draft") {
    return <span>Not live yet</span>;
  }
  return (
    <>
      <span>{formatCount(banner.views)} views</span>
      <span>{formatTapRate(banner.tap_rate)}</span>
    </>
  );
}

type BannerTab = "all" | "live" | "scheduled" | "ended";

export default function BannersContent() {
  const account = useAccountStore((state) => state.account);
  const { canManageBanner } = getMarketingPermissions(account);
  const {
    fetchMarketingBanners,
    fetchBannerOptions,
    deleteBanner,
    deletingBanner,
    banners,
    homeSlots,
    bannerOptions,
    loadingBanners,
  } = useMarketingStore();
  const [tab, setTab] = React.useState<BannerTab>("all");
  const [editBanner, setEditBanner] = React.useState<Banner | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<Banner | null>(null);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const ok = await deleteBanner(deleteTarget.id);
    if (ok) {
      toast.success("Banner deleted");
      setDeleteTarget(null);
      void fetchMarketingBanners(1, undefined, { status: tab });
    }
  };

  React.useEffect(() => {
    fetchMarketingBanners(1, undefined, { status: tab });
  }, [tab, fetchMarketingBanners]);

  React.useEffect(() => {
    void fetchBannerOptions();
  }, [fetchBannerOptions]);

  const slotUsed = homeSlots.used;
  const slotMax = homeSlots.max || 5;

  return (
    <div className="min-w-0 space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              ["all", "All"],
              ["live", "Live"],
              ["scheduled", "Scheduled"],
              ["ended", "Ended"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={filterChipClass(tab === id)}
            >
              {label}
            </button>
          ))}
        </div>
        <p className="text-[12px] text-[#98A2B3]">
          Home screen shows up to {slotMax} banners. {slotUsed}{" "}
          {slotUsed === 1 ? "slot" : "slots"} used.
        </p>
      </div>

      {loadingBanners ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-[250px] animate-pulse rounded-2xl bg-[#EEF1F6]" />
          ))}
        </div>
      ) : banners.length === 0 ? (
        <div className="rounded-xl border border-[#EAECF0] bg-white p-8 text-center text-sm text-[#667085]">
          No banners yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {banners.map((banner, index) => {
            const status = statusMeta(banner);
            return (
              <article
                key={banner.id}
                className="overflow-hidden rounded-2xl border border-[#EAECF0] bg-white"
              >
                <div
                  className={cn(
                    "relative h-[140px] bg-gradient-to-br p-4 text-white",
                    CARD_TONES[index % CARD_TONES.length],
                  )}
                  style={
                    banner.image_url
                      ? {
                          backgroundImage: `linear-gradient(180deg, rgba(16,24,40,0.12), rgba(16,24,40,0.58)), url(${banner.image_url})`,
                          backgroundSize: "cover",
                          backgroundPosition: "center",
                        }
                      : undefined
                  }
                >
                  <span
                    className={cn(
                      "absolute right-3 top-3 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium",
                      status.className,
                    )}
                  >
                    <span className="size-1.5 rounded-full bg-current" />
                    {status.label}
                  </span>
                  <p className="pr-16 text-[11px] font-medium tracking-[0.14em] text-white/80">
                    {bannerKicker(banner)}
                  </p>
                  <p className="mt-2 max-w-[92%] text-[20px] font-semibold leading-6">
                    {banner.title}
                  </p>
                </div>
                <div className="space-y-2 px-4 py-3">
                  <div className="flex items-start justify-between gap-2">
                    <p className="min-w-0 truncate text-[14px] font-medium text-[#101828]">
                      {banner.subheading || banner.title}
                    </p>
                    {canManageBanner ? (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <button
                            type="button"
                            className="rounded-md p-1 text-[#98A2B3] hover:bg-[#F2F4F7]"
                            aria-label="Banner actions"
                          >
                            <MoreHorizontal className="size-4" />
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent
                          align="end"
                          className="min-w-[160px] rounded-xl border-0 p-1 shadow-md"
                        >
                          <DropdownMenuItem
                            className="cursor-pointer rounded-lg text-[13px] font-medium text-primary"
                            onSelect={() => setEditBanner(banner)}
                          >
                            Edit
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            className="cursor-pointer rounded-lg text-[13px] font-medium text-[#D92D20] focus:text-[#D92D20]"
                            onSelect={() => setDeleteTarget(banner)}
                          >
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-[#667085]">
                    <span className="inline-flex min-w-0 items-center gap-1">
                      <MapPin className="size-3.5 shrink-0 text-[#98A2B3]" />
                      <span className="truncate">
                        {slotLabel(banner, bannerOptions.placements)}
                      </span>
                    </span>
                    <span className="inline-flex min-w-0 items-center gap-1">
                      <Calendar className="size-3.5 shrink-0 text-[#98A2B3]" />
                      <span className="truncate">{dateRange(banner)}</span>
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[12px] text-[#98A2B3]">
                    {statsLine(banner, status.key)}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <EditBannerModal
        isOpen={editBanner != null}
        banner={editBanner}
        onClose={() => setEditBanner(null)}
      />

      <AlertDialog
        open={deleteTarget != null}
        onOpenChange={(open) => {
          if (!open && !deletingBanner) setDeleteTarget(null);
        }}
      >
        <AlertDialogContent className="rounded-[12px] border-0 p-6 sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-center text-[18px] text-primary">
              Delete this banner?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-center text-sm text-[#667085]">
              {deleteTarget?.title
                ? `"${deleteTarget.title}" will be permanently removed.`
                : "This banner will be permanently removed."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex flex-row gap-3 sm:justify-center">
            <AlertDialogCancel
              disabled={deletingBanner}
              className="h-11 rounded-[8px] border border-primary bg-transparent text-primary hover:bg-gray-50"
            >
              Cancel
            </AlertDialogCancel>
            <Button
              type="button"
              variant="destructive"
              disabled={deletingBanner}
              className="h-11 rounded-[8px]"
              onClick={handleConfirmDelete}
            >
              {deletingBanner ? (
                <span className="inline-flex items-center gap-2">
                  <Loader2 className="size-4 animate-spin" />
                  Deleting…
                </span>
              ) : (
                "Delete Banner"
              )}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
