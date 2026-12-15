"use client";

import * as React from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useMarketingStore } from "@/store/useMarketingStore";
import type { PromoCode } from "@/types/MarketingTypes";
import { compactNaira, formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Loader2, Pause, Pencil, Play, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { EditPromoCodeModal } from "./EditPromoCodeModal";
import { PausePromoModal } from "./PausePromoModal";
import { currentMonthLabel, filterChipClass } from "./marketingView";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

type StatusFilter = "all" | "active" | "scheduled" | "paused" | "expired";

function promoStatus(promo: PromoCode): {
  key: string;
  label: string;
  className: string;
  dot: string;
} {
  const raw = (promo.status || (promo.is_active ? "active" : "inactive")).toLowerCase();
  if (raw === "active") {
    return {
      key: "active",
      label: "Active",
      className: "bg-[#ECFDF3] text-[#027A48]",
      dot: "bg-[#12B76A]",
    };
  }
  if (raw === "scheduled") {
    return {
      key: "scheduled",
      label: "Scheduled",
      className: "bg-[#EEF4FF] text-[#3538CD]",
      dot: "bg-[#3538CD]",
    };
  }
  if (raw === "paused" || raw === "inactive") {
    return {
      key: raw === "paused" ? "paused" : "paused",
      label: raw === "paused" ? "Paused" : "Inactive",
      className: "bg-[#F2F4F7] text-[#667085]",
      dot: "bg-[#98A2B3]",
    };
  }
  if (raw === "expired") {
    return {
      key: "expired",
      label: "Expired",
      className: "bg-[#F2F4F7] text-[#667085]",
      dot: "bg-[#98A2B3]",
    };
  }
  return {
    key: raw,
    label: raw.replace(/_/g, " "),
    className: "bg-[#F2F4F7] text-[#344054]",
    dot: "bg-[#98A2B3]",
  };
}

function discountLabel(promo: PromoCode): { main: string; sub: string } {
  if (promo.discount_label) {
    return {
      main: promo.discount_label,
      sub: promo.scope_label || "Everything",
    };
  }
  const type = (promo.discount_type || promo.type || "percentage").toLowerCase();
  const value = promo.discount_value ?? promo.value;
  if (type === "free_delivery") {
    return { main: "Free delivery", sub: promo.scope_label || "Delivery only" };
  }
  if (type === "fixed" || type === "fixed_amount") {
    return {
      main: `${formatCurrency(value)} off`,
      sub: promo.scope_label || "Everything",
    };
  }
  const cap = promo.max_discount_amount
    ? `, up to ${formatCurrency(promo.max_discount_amount)}`
    : "";
  return {
    main: `${value}% off${cap}`,
    sub: promo.scope_label || "Everything",
  };
}

function validLabel(promo: PromoCode): string {
  if (promo.valid_label) return promo.valid_label;
  const start = promo.starts_at ? new Date(promo.starts_at) : null;
  const end =
    promo.expires_at || promo.expiry_date
      ? new Date(promo.expires_at || promo.expiry_date || "")
      : null;
  if (!start && !end) return "Always";
  const fmt = (d: Date) =>
    d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  if (start && end && !Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime())) {
    return `${fmt(start)} to ${fmt(end)}`;
  }
  if (end && !Number.isNaN(end.getTime())) return `Till ${fmt(end)}`;
  return "Always";
}

export default function PromoCodeContent() {
  const {
    loadingPromoCodes,
    promoCodes,
    promoKpis,
    fetchMarketingPromoCodes,
    togglePromoCode,
    deletePromoCode,
    deletingPromoCode,
    pausingPromo,
  } = useMarketingStore();
  const [searchQuery, setSearchQuery] = React.useState("");
  const [status, setStatus] = React.useState<StatusFilter>("all");
  const [editPromo, setEditPromo] = React.useState<PromoCode | null>(null);
  const [pausePromo, setPausePromo] = React.useState<PromoCode | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<PromoCode | null>(null);
  const [resumingId, setResumingId] = React.useState<number | null>(null);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const ok = await deletePromoCode(deleteTarget.id);
    if (ok) {
      toast.success("Promo code deleted");
      setDeleteTarget(null);
      void fetchMarketingPromoCodes(searchQuery.trim() || undefined, {
        status: status === "all" ? undefined : status,
      });
    }
  };

  React.useEffect(() => {
    const t = setTimeout(() => {
      fetchMarketingPromoCodes(searchQuery.trim() || undefined, {
        status: status === "all" ? undefined : status,
      });
    }, 300);
    return () => clearTimeout(t);
  }, [searchQuery, status, fetchMarketingPromoCodes]);

  const scheduled = promoKpis.scheduled_count ?? 0;
  const usedInMonth = promoKpis.used_in_month ?? 0;
  const usedMonth = promoKpis.used_month || currentMonthLabel();
  const changePct = promoKpis.used_change_percent ?? 0;
  const avgPerOrder = promoKpis.average_per_order ?? 0;
  const revenueShare = promoKpis.revenue_share_percent ?? 0;

  return (
    <div className="min-w-0 space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi
          label="Active codes"
          value={String(promoKpis.active_codes)}
          hint={`${scheduled} scheduled`}
        />
        <Kpi
          label={`Used in ${usedMonth}`}
          value={usedInMonth.toLocaleString()}
          hint={`${changePct > 0 ? "+" : ""}${changePct}% on last month`}
          hintClass={changePct > 0 ? "text-[#027A48]" : undefined}
        />
        <Kpi
          label="Discount given"
          value={compactNaira(promoKpis.total_discount_given)}
          hint={`Average ${formatCurrency(avgPerOrder)} per order`}
        />
        <Kpi
          label="Orders with a code"
          value={compactNaira(promoKpis.orders_with_code_amount ?? 0)}
          hint={`${revenueShare}% of revenue`}
        />
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex h-10 max-w-md flex-1 items-center gap-2 rounded-lg border border-[#EAECF0] bg-white px-3">
          <Search className="size-4 text-[#98A2B3]" />
          <Input
            className="h-9 border-0 p-0 shadow-none placeholder:text-[#98A2B3] focus-visible:ring-0"
            placeholder="Search codes"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              ["all", "All"],
              ["active", "Active"],
              ["scheduled", "Scheduled"],
              ["paused", "Paused"],
              ["expired", "Expired"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setStatus(id)}
              className={filterChipClass(status === id)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-[#EAECF0] bg-white">
        {loadingPromoCodes ? (
          <p className="px-4 py-10 text-center text-sm text-[#667085]">Loading promo codes...</p>
        ) : promoCodes.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-[#667085]">No promo codes found.</p>
        ) : (
          <table className="min-w-[920px] w-full text-left">
            <thead>
              <tr className="border-b border-[#EAECF0] text-[12px] font-medium text-[#667085]">
                <th className="px-4 py-3">Code</th>
                <th className="px-3 py-3">Discount</th>
                <th className="px-3 py-3">Used</th>
                <th className="px-3 py-3">Min order</th>
                <th className="px-3 py-3">Valid</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3" />
              </tr>
            </thead>
            <tbody>
              {promoCodes.map((promo) => {
                const discount = discountLabel(promo);
                const used = promo.redemptions_count ?? promo.used_count;
                const limit = promo.usage_limit;
                const pct =
                  promo.usage_pct != null
                    ? Math.min(100, promo.usage_pct)
                    : limit > 0
                      ? Math.min(100, (used / limit) * 100)
                      : 0;
                const statusMeta = promoStatus(promo);
                return (
                  <tr key={promo.id} className="border-b border-[#EAECF0] last:border-0">
                    <td className="px-4 py-3 text-[13px] font-semibold text-[#101828]">
                      {promo.code}
                    </td>
                    <td className="px-3 py-3">
                      <p className="text-[13px] text-[#101828]">{discount.main}</p>
                      <p className="text-[12px] text-[#98A2B3]">{discount.sub}</p>
                    </td>
                    <td className="px-3 py-3">
                      <p className="text-[13px] text-[#344054]">
                        {promo.used_label ||
                          `${used.toLocaleString()}${limit > 0 ? ` of ${limit.toLocaleString()}` : " · no limit"}`}
                      </p>
                      {limit > 0 ? (
                        <div className="mt-1 h-1.5 w-24 overflow-hidden rounded-full bg-[#F2F4F7]">
                          <div
                            className="h-full rounded-full bg-primary"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      ) : null}
                    </td>
                    <td className="px-3 py-3 text-[13px] text-[#344054]">
                      {formatCurrency(promo.min_order_amount)}
                    </td>
                    <td className="px-3 py-3 text-[13px] text-[#667085]">
                      {validLabel(promo)}
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[12px] font-medium",
                          statusMeta.className,
                        )}
                      >
                        <span className={cn("size-1.5 rounded-full", statusMeta.dot)} />
                        {statusMeta.label}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          className="h-8 w-8 p-0 text-[#98A2B3]"
                          onClick={() => setEditPromo(promo)}
                          aria-label="Edit code"
                        >
                          <Pencil className="size-4" />
                        </Button>
                        {statusMeta.key === "active" ? (
                          <Button
                            type="button"
                            variant="ghost"
                            className="h-8 w-8 p-0 text-[#98A2B3]"
                            onClick={() => setPausePromo(promo)}
                            aria-label="Pause code"
                          >
                            <Pause className="size-4" />
                          </Button>
                        ) : statusMeta.key === "expired" ? null : (
                          <Button
                            type="button"
                            variant="ghost"
                            className="h-8 w-8 p-0 text-[#98A2B3]"
                            disabled={pausingPromo && resumingId === promo.id}
                            onClick={async () => {
                              setResumingId(promo.id);
                              await togglePromoCode(promo.id, {
                                is_active: true,
                                notify_sales_reps: true,
                              });
                              setResumingId(null);
                            }}
                            aria-label="Resume code"
                          >
                            <Play className="size-4" />
                          </Button>
                        )}
                        <Button
                          type="button"
                          variant="ghost"
                          className="h-8 w-8 p-0 text-[#98A2B3] hover:text-[#D92D20]"
                          onClick={() => setDeleteTarget(promo)}
                          aria-label="Delete code"
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <EditPromoCodeModal
        isOpen={editPromo != null}
        promoCode={editPromo}
        onClose={() => setEditPromo(null)}
      />
      <PausePromoModal
        promo={pausePromo}
        open={pausePromo != null}
        onClose={() => setPausePromo(null)}
      />
      <AlertDialog
        open={deleteTarget != null}
        onOpenChange={(open) => {
          if (!open && !deletingPromoCode) setDeleteTarget(null);
        }}
      >
        <AlertDialogContent className="rounded-[12px] border-0 p-6 sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-center text-[18px] text-primary">
              Delete this promo code?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-center text-sm text-[#667085]">
              {deleteTarget?.code
                ? `"${deleteTarget.code}" will be permanently removed.`
                : "This promo code will be permanently removed."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex flex-row gap-3 sm:justify-center">
            <AlertDialogCancel
              disabled={deletingPromoCode}
              className="h-11 rounded-[8px] border border-primary bg-transparent text-primary hover:bg-gray-50"
            >
              Cancel
            </AlertDialogCancel>
            <Button
              type="button"
              variant="destructive"
              disabled={deletingPromoCode}
              className="h-11 rounded-[8px]"
              onClick={handleConfirmDelete}
            >
              {deletingPromoCode ? (
                <span className="inline-flex items-center gap-2">
                  <Loader2 className="size-4 animate-spin" />
                  Deleting…
                </span>
              ) : (
                "Delete Promo Code"
              )}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function Kpi({
  label,
  value,
  hint,
  hintClass,
}: {
  label: string;
  value: string;
  hint: string;
  hintClass?: string;
}) {
  return (
    <div className="rounded-xl border border-[#EAECF0] bg-white p-4">
      <p className="text-[12px] text-[#667085]">{label}</p>
      <p className="mt-1 text-[22px] font-semibold text-[#101828]">{value}</p>
      <p className={cn("mt-1 text-[12px] text-[#98A2B3]", hintClass)}>{hint}</p>
    </div>
  );
}
