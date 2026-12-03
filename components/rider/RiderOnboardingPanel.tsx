"use client";

import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { useRiderStore } from "@/store/useRiderStore";
import type { AdminRider } from "@/types/RiderTypes";
import { Play, Search } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";
import { useDebounce } from "use-debounce";
import { ApplicationReviewDrawer } from "./ApplicationReviewModal";
import { OnboardRiderModal } from "./OnboardRiderModal";
import {
  formatCount,
  onboardingStageTone,
  riderAvatarTone,
  riderInitials,
  riderPhone,
} from "./riderView";

export default function RiderOnboardingPanel() {
  const [search, setSearch] = React.useState("");
  const [debouncedSearch] = useDebounce(search, 400);
  const [page, setPage] = React.useState(1);
  const [reviewRider, setReviewRider] = React.useState<AdminRider | null>(null);
  const [resumeRider, setResumeRider] = React.useState<AdminRider | null>(null);

  const { onboarding, onboardingStages, remindRider, fetchOnboardingRiders } = useRiderStore();

  React.useEffect(() => {
    void fetchOnboardingRiders({ page, search: debouncedSearch });
  }, [page, debouncedSearch, fetchOnboardingRiders]);

  const handleRemind = async (rider: AdminRider) => {
    const res = await remindRider(rider.id);
    if (res.ok) toast.success(res.message ?? "Reminder sent");
    else toast.error(res.message ?? "Failed to send reminder");
  };

  const handleAction = (rider: AdminRider) => {
    const action = (rider.recommended_action ?? "").toLowerCase();
    if (action === "remind") {
      void handleRemind(rider);
      return;
    }
    setReviewRider(rider);
  };

  return (
    <div className="space-y-4">
      {onboardingStages.length > 0 ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {onboardingStages.map((stage) => (
            <div
              key={stage.key}
              className="rounded-xl border border-[#E4E6EB] bg-white px-4 py-3"
            >
              <p className="text-[12px] text-[#667085]">
                {stage.label} <span className="text-[#98A2B3]">Step {stage.step}</span>
              </p>
              <p className="mt-1 text-[22px] font-semibold text-[#101828]">{stage.count}</p>
              <p className="text-[12px] text-[#98A2B3]">{stage.subtitle}</p>
            </div>
          ))}
        </div>
      ) : null}

      <div className="relative max-w-md">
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

      <div className="overflow-hidden rounded-xl border border-[#E4E6EB] bg-white">
        {onboarding.loading && onboarding.riders.length === 0 ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : onboarding.riders.length === 0 ? (
          <p className="p-10 text-center text-sm text-[#667085]">No riders in onboarding</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left">
              <thead>
                <tr className="border-b border-[#E4E6EB] text-[12px] font-medium text-[#667085]">
                  <th className="px-4 py-3">Applicant</th>
                  <th className="px-4 py-3">Warehouse</th>
                  <th className="px-4 py-3">Vehicle</th>
                  <th className="px-4 py-3">Stage</th>
                  <th className="px-4 py-3">Documents</th>
                  <th className="px-4 py-3">Applied</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {onboarding.riders.map((row) => {
                  const tone = onboardingStageTone(row.onboarding_stage);
                  const action = (row.recommended_action ?? "review").toLowerCase();
                  const actionLabel =
                    action === "remind" ? "Remind" : action === "view" ? "View" : "Review";
                  const pct = row.documents_progress_pct ?? 0;
                  return (
                    <tr key={row.id} className="border-b border-[#F2F4F7] last:border-0">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <Avatar name={row.name} src={row.avatar || row.avatar_url} />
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
                        {row.vehicle_label || row.vehicle_type || "-"}
                      </td>
                      <td className="px-4 py-3">
                        <p className={cn("flex items-center gap-1.5 text-[13px] font-medium", tone.text)}>
                          <span className={cn("size-1.5 rounded-full", tone.dot)} />
                          {row.onboarding_stage_label || row.onboarding_stage || "-"}
                        </p>
                      </td>
                      <td className="px-4 py-3 min-w-40">
                        <p className="text-[12px] text-[#667085]">
                          {row.documents_progress_label || "-"}
                        </p>
                        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[#F2F4F7]">
                          <div
                            className={cn(
                              "h-full rounded-full",
                              pct >= 100 ? "bg-[#12B76A]" : pct >= 50 ? "bg-[#2E90FA]" : "bg-[#F79009]",
                            )}
                            style={{ width: `${Math.max(0, Math.min(100, pct))}%` }}
                          />
                        </div>
                      </td>
                      <td className="px-4 py-3 text-[13px] text-[#344054]">
                        {row.applied_ago_label || "-"}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        {action !== "view" ? (
                          <button
                            type="button"
                            onClick={() => setResumeRider(row)}
                            className="mr-2 inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#E4E6EB] px-3 text-[13px] font-medium text-[#344054] hover:bg-[#F9FAFB]"
                          >
                            <Play className="size-3" />
                            Resume
                          </button>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => handleAction(row)}
                          className="text-[13px] font-medium text-primary"
                        >
                          {actionLabel}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className="flex items-center justify-between border-t border-[#E4E6EB] px-4 py-3 text-[12px] text-[#667085]">
          <p>
            Showing {onboarding.riders.length} of {formatCount(onboarding.totalItems)} applicants
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-lg border border-[#E4E6EB] px-3 py-1.5 text-[13px] disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= (onboarding.lastPage || 1)}
              onClick={() => setPage((p) => p + 1)}
              className="rounded-lg border border-[#E4E6EB] px-3 py-1.5 text-[13px] disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      <OnboardRiderModal
        isOpen={resumeRider != null}
        resumeRider={resumeRider}
        onClose={() => {
          setResumeRider(null);
          void fetchOnboardingRiders({ page, search: debouncedSearch });
        }}
      />

      <ApplicationReviewDrawer
        rider={reviewRider}
        open={reviewRider != null}
        onClose={() => setReviewRider(null)}
        onReviewed={() => fetchOnboardingRiders({ page, search: debouncedSearch })}
      />
    </div>
  );
}

function Avatar({ name, src }: { name: string; src?: string | null }) {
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
