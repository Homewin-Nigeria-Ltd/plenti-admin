import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function KpiCard({
  label,
  value,
  hint,
  valueClass,
  hintClass,
  icon,
}: {
  label: string;
  value: string;
  hint?: string;
  valueClass?: string;
  hintClass?: string;
  icon?: ReactNode;
}) {
  return (
    <div className="relative rounded-xl border border-[#EAECF0] bg-white p-4">
      {icon ? (
        <span className="absolute top-3.5 right-3.5 flex size-7 items-center justify-center rounded-full bg-[#F2F4F7] text-[#98A2B3]">
          {icon}
        </span>
      ) : null}
      <p className="pr-9 text-[12px] text-[#667085]">{label}</p>
      <p
        className={cn(
          "mt-1 text-[22px] font-semibold tracking-tight text-[#101828]",
          valueClass,
        )}
      >
        {value}
      </p>
      {hint ? (
        <p className={cn("mt-1 text-[12px] text-[#98A2B3]", hintClass)}>{hint}</p>
      ) : null}
    </div>
  );
}
