"use client";

import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { changeToneClass } from "./analyticsView";

type AnalyticsKpiCardProps = {
  label: string;
  value: string;
  sub?: string;
  changeLabel?: string | null;
  changePct?: number | null;
  subClassName?: string;
  loading?: boolean;
};

export function AnalyticsKpiCard({
  label,
  value,
  sub,
  changeLabel,
  changePct,
  subClassName,
  loading,
}: AnalyticsKpiCardProps) {
  const tone = changeToneClass(changeLabel, changePct);
  const secondary = changeLabel || sub || "-";

  return (
    <div className="rounded-2xl border border-[#E4E6EB] bg-white p-5">
      <p className="text-[13px] text-[#667085]">{label}</p>
      {loading ? (
        <>
          <Skeleton className="mt-3 h-8 w-24" />
          <Skeleton className="mt-3 h-3.5 w-28" />
        </>
      ) : (
        <>
          <p className="mt-2 text-[28px] font-semibold leading-9 tracking-tight text-[#101828]">
            {value}
          </p>
          <p
            className={cn(
              "mt-1 text-[12px]",
              changeLabel ? tone : "text-[#667085]",
              subClassName,
            )}
          >
            {secondary}
          </p>
        </>
      )}
    </div>
  );
}
