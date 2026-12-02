import { cn } from "@/lib/utils";

export function KpiCard({
  label,
  value,
  hint,
  valueClass,
  hintClass,
}: {
  label: string;
  value: string;
  hint?: string;
  valueClass?: string;
  hintClass?: string;
}) {
  return (
    <div className="rounded-xl border border-[#EAECF0] bg-white p-4">
      <p className="text-[12px] text-[#667085]">{label}</p>
      <p className={cn("mt-1 text-[22px] font-semibold text-[#101828]", valueClass)}>
        {value}
      </p>
      {hint ? (
        <p className={cn("mt-1 text-[12px] text-[#98A2B3]", hintClass)}>{hint}</p>
      ) : null}
    </div>
  );
}
