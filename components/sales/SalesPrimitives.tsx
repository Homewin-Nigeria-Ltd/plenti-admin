"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { avatarTone, salesInitials } from "./salesView";

export function SalesAvatar({
  name,
  src,
  className,
  size = "md",
}: {
  name: string;
  src?: string | null;
  className?: string;
  size?: "sm" | "md" | "lg" | "xl";
}) {
  const tone = avatarTone(name);
  const sizeClass =
    size === "sm"
      ? "size-7 text-[10px]"
      : size === "lg"
        ? "size-12 text-base"
        : size === "xl"
          ? "size-16 text-lg"
          : "size-8 text-xs";
  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={name}
        className={cn("shrink-0 rounded-full object-cover", sizeClass, className)}
      />
    );
  }
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full font-semibold",
        sizeClass,
        className,
      )}
      style={{ backgroundColor: tone.bg, color: tone.text }}
    >
      {salesInitials(name)}
    </span>
  );
}

export function TargetBar({
  pct,
  color,
  className,
}: {
  pct: number;
  color?: string;
  className?: string;
}) {
  const usePrimary = !color || color === "var(--primary)";
  return (
    <div className={cn("h-1.5 w-full overflow-hidden rounded-full bg-[#F2F4F7]", className)}>
      <div
        className={cn("h-full rounded-full transition-[width]", usePrimary && "bg-primary")}
        style={{
          width: `${Math.max(0, Math.min(100, pct))}%`,
          ...(usePrimary ? null : { backgroundColor: color }),
        }}
      />
    </div>
  );
}

export function StatusPill({
  label,
  tone = "neutral",
}: {
  label: string;
  tone?: "success" | "warning" | "danger" | "neutral" | "info";
}) {
  const styles = {
    success: "bg-[#ECFDF3] text-[#027A48]",
    warning: "bg-[#FFFAEB] text-[#B54708]",
    danger: "bg-[#FEF3F2] text-[#B42318]",
    info: "bg-[#EEF4FF] text-[#3538CD]",
    neutral: "bg-[#F2F4F7] text-[#344054]",
  } as const;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[12px] font-medium",
        styles[tone],
      )}
    >
      <span
        className={cn(
          "size-1.5 rounded-full",
          tone === "success" && "bg-[#12B76A]",
          tone === "warning" && "bg-[#F79009]",
          tone === "danger" && "bg-[#F04438]",
          tone === "info" && "bg-[#6172F3]",
          tone === "neutral" && "bg-[#98A2B3]",
        )}
      />
      {label}
    </span>
  );
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { id: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <div className="inline-flex rounded-lg border border-[#E4E6EB] bg-white p-0.5">
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          onClick={() => onChange(option.id)}
          className={cn(
            "rounded-md px-3 py-1.5 text-[13px] font-medium",
            value === option.id
              ? "bg-[#F2F4F7] text-[#101828]"
              : "text-[#667085] hover:text-[#101828]",
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function FieldLabel({
  children,
  required,
}: {
  children: ReactNode;
  required?: boolean;
}) {
  return (
    <p className="mb-1.5 text-[13px] font-medium text-[#344054]">
      {children}
      {required ? <span className="text-[#D92D20]"> *</span> : null}
    </p>
  );
}
