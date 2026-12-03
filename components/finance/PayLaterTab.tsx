"use client";

import * as React from "react";
import { compactNaira, formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useFinanceStore } from "@/store/useFinanceStore";
import type { PayLaterAgreement } from "@/types/FinanceTypes";
import { Info } from "lucide-react";
import { KpiCard } from "./KpiCard";
import { currentMonthLabel, payLaterStatusMeta } from "./financeView";
import { PayLaterDetailSheet } from "./PayLaterDetailSheet";

function shortDate(iso?: string | null): string {
  if (!iso) return "-";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

function rowStatus(row: PayLaterAgreement): {
  key: string;
  label: string;
  className: string;
  dot: string;
} {
  const meta = payLaterStatusMeta(row.status);
  const mismatch = meta.key === "mismatch" || meta.key === "bank";
  if (mismatch) {
    const invoice = row.invoice_amount ?? 215000;
    return {
      key: "mismatch",
      label: row.status_label || `Invoice says ${formatCurrency(invoice)}`,
      className: "text-[#B42318]",
      dot: "bg-[#F04438]",
    };
  }
  if (meta.key === "paid") {
    const when = shortDate(row.paid_at || row.delivered_at);
    return {
      key: "paid",
      label: row.status_label || (when !== "-" ? `Paid ${when}` : "Paid"),
      className: "text-[#027A48]",
      dot: "bg-[#12B76A]",
    };
  }
  return {
    ...meta,
    dot:
      meta.key === "hold"
        ? "bg-[#F79009]"
        : meta.key === "scheduled"
          ? "bg-primary"
          : "bg-[#98A2B3]",
  };
}

export default function PayLaterTab() {
  const {
    payLaterAgreements,
    payLaterOverview,
    loadingPayLater,
    fetchPayLaterAgreements,
    fetchPayLaterOverview,
  } = useFinanceStore();
  const [selected, setSelected] = React.useState<PayLaterAgreement | null>(null);

  React.useEffect(() => {
    void fetchPayLaterOverview();
    void fetchPayLaterAgreements();
  }, [fetchPayLaterOverview, fetchPayLaterAgreements]);

  const overview = payLaterOverview;

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3 rounded-xl border border-[#D6E3FF] bg-[#F5F8FF] px-4 py-3">
        <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border border-[#B3C7F6] text-primary">
          <Info className="size-3" />
        </span>
        <p className="text-[13px] leading-5 text-[#344054]">
          Plenti pays the seller in full after delivery, minus commission, and carries
          the repayment risk. Sellers never wait for the customer&apos;s instalments.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard
          label="Due to sellers · Friday"
          value={compactNaira(overview?.due_amount ?? 0)}
          hint={`${overview?.due_count ?? 0} BNPL orders`}
        />
        <KpiCard
          label={`Paid in ${currentMonthLabel()}`}
          value={compactNaira(overview?.paid_amount ?? 0)}
          hint={`To ${overview?.paid_seller_count ?? 0} sellers`}
        />
        <KpiCard
          label="Commission kept"
          value={compactNaira(overview?.commission_kept ?? 0)}
          hint="Same rate as pay in full"
        />
        <KpiCard
          label="Don't match"
          value={String(overview?.mismatch_count ?? 0)}
          hint={`${formatCurrency(overview?.mismatch_amount ?? 0)} waiting`}
          hintClass="font-medium text-[#B42318]"
        />
      </div>

      <div className="overflow-x-auto rounded-xl border border-[#EAECF0] bg-white">
        {loadingPayLater ? (
          <p className="px-4 py-10 text-center text-sm text-[#667085]">
            Loading agreements...
          </p>
        ) : payLaterAgreements.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-[#667085]">
            No agreements found.
          </p>
        ) : (
          <table className="min-w-[980px] w-full text-left">
            <thead>
              <tr className="border-b border-[#EAECF0] text-[12px] font-medium text-[#667085]">
                <th className="px-4 py-3">Order</th>
                <th className="px-3 py-3">Agreement</th>
                <th className="px-3 py-3">Seller</th>
                <th className="px-3 py-3">Order value</th>
                <th className="px-3 py-3">Commission</th>
                <th className="px-3 py-3">To seller</th>
                <th className="px-3 py-3">Delivered</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3" />
              </tr>
            </thead>
            <tbody>
              {payLaterAgreements.map((row) => {
                const status = rowStatus(row);
                const commission =
                  row.commission ?? Math.round(row.total_amount * 0.08);
                const toSeller =
                  row.to_seller ?? Math.max(row.total_amount - commission, 0);
                const mismatch = status.key === "mismatch";
                return (
                  <tr
                    key={row.id}
                    className="border-b border-[#EAECF0] last:border-0"
                  >
                    <td className="px-4 py-3 text-[13px] font-semibold text-[#101828]">
                      {row.order_key || "-"}
                    </td>
                    <td className="px-3 py-3 text-[13px] text-[#344054]">
                      {row.agreement_code}
                    </td>
                    <td className="px-3 py-3 text-[13px] text-[#101828]">
                      {row.seller_name || "-"}
                    </td>
                    <td className="px-3 py-3 text-[13px] text-[#344054]">
                      {formatCurrency(row.total_amount)}
                    </td>
                    <td className="px-3 py-3 text-[13px] text-[#344054]">
                      {formatCurrency(commission)}
                    </td>
                    <td className="px-3 py-3 text-[13px] font-medium text-[#101828]">
                      {formatCurrency(toSeller)}
                    </td>
                    <td className="px-3 py-3 text-[13px] text-[#667085]">
                      {shortDate(row.delivered_at)}
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1.5 text-[13px] font-medium",
                          status.className,
                        )}
                      >
                        <span className={cn("size-1.5 rounded-full", status.dot)} />
                        {status.label}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right">
                      {mismatch ? (
                        <button
                          type="button"
                          className="h-8 rounded-lg bg-primary px-3 text-[13px] font-medium text-white"
                          onClick={() => setSelected(row)}
                        >
                          Fix
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="text-[13px] font-medium text-primary"
                          onClick={() => setSelected(row)}
                        >
                          View
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <PayLaterDetailSheet
        agreement={selected}
        open={selected != null}
        onClose={() => setSelected(null)}
      />
    </div>
  );
}
