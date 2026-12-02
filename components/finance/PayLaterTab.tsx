"use client";

import * as React from "react";
import { compactNaira, formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useFinanceStore } from "@/store/useFinanceStore";
import type { PayLaterAgreement } from "@/types/FinanceTypes";
import { KpiCard } from "./KpiCard";
import { currentMonthLabel, filterChipClass, payLaterStatusMeta } from "./financeView";
import { PayLaterDetailSheet } from "./PayLaterDetailSheet";

const FILTERS = [
  { id: "all", label: "All" },
  { id: "active", label: "Active" },
  { id: "pending", label: "Pending" },
  { id: "mismatch", label: "Don't match" },
] as const;

export default function PayLaterTab() {
  const {
    payLaterAgreements,
    payLaterOverview,
    loadingPayLater,
    fetchPayLaterAgreements,
    fetchPayLaterOverview,
  } = useFinanceStore();
  const [status, setStatus] = React.useState<(typeof FILTERS)[number]["id"]>("all");
  const [selected, setSelected] = React.useState<PayLaterAgreement | null>(null);

  React.useEffect(() => {
    void fetchPayLaterOverview();
  }, [fetchPayLaterOverview]);

  React.useEffect(() => {
    void fetchPayLaterAgreements({
      status: status === "all" || status === "mismatch" ? undefined : status,
    });
  }, [status, fetchPayLaterAgreements]);

  const overview = payLaterOverview;
  const rows =
    status === "mismatch"
      ? payLaterAgreements.filter((row) =>
          /mismatch|invoice|don|bank|account/i.test(row.status),
        )
      : payLaterAgreements;

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-[#D6E3FF] bg-[#F5F8FF] px-4 py-3 text-[13px] text-[#344054]">
        Plenti pays the seller in full after delivery, minus commission, and carries the
        repayment risk. Sellers never wait for the customer&apos;s instalments.
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard
          label="Due to sellers"
          value={compactNaira(overview?.total_disbursed ?? 0)}
          hint={`${overview?.active_agreements ?? 0} active agreements`}
        />
        <KpiCard
          label={`Paid in ${currentMonthLabel()}`}
          value={compactNaira(overview?.total_disbursed ?? 0)}
          hint={`${overview?.total_agreements ?? 0} agreements`}
        />
        <KpiCard
          label="Default rate"
          value={`${overview?.default_rate ?? 0}%`}
          hint="Same rate as pay in full"
        />
        <KpiCard
          label="Don't match"
          value={String(
            payLaterAgreements.filter((row) =>
              /mismatch|invoice|don|bank|account/i.test(row.status),
            ).length,
          )}
          valueClass="text-[#B42318]"
          hint="Invoice or bank details"
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {FILTERS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setStatus(item.id)}
            className={filterChipClass(status === item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="overflow-x-auto rounded-xl border border-[#EAECF0] bg-white">
        {loadingPayLater ? (
          <p className="px-4 py-10 text-center text-sm text-[#667085]">Loading agreements...</p>
        ) : rows.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-[#667085]">No agreements found.</p>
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
              {rows.map((row) => {
                const meta = payLaterStatusMeta(row.status);
                const commission = row.commission ?? Math.round(row.total_amount * 0.08);
                const toSeller = row.to_seller ?? Math.max(row.total_amount - commission, 0);
                return (
                  <tr key={row.id} className="border-b border-[#EAECF0] last:border-0">
                    <td className="px-4 py-3 text-[13px] font-semibold text-[#101828]">
                      {row.order_key || "-"}
                    </td>
                    <td className="px-3 py-3 text-[13px] text-[#344054]">{row.agreement_code}</td>
                    <td className="px-3 py-3 text-[13px] text-[#101828]">{row.seller_name || "-"}</td>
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
                      {row.delivered_at
                        ? new Date(row.delivered_at).toLocaleDateString("en-GB", {
                            day: "numeric",
                            month: "short",
                          })
                        : "-"}
                    </td>
                    <td className={cn("px-3 py-3 text-[13px] font-medium", meta.className)}>
                      {meta.label}
                    </td>
                    <td className="px-3 py-3 text-right">
                      <button
                        type="button"
                        className="text-[13px] font-medium text-primary"
                        onClick={() => setSelected(row)}
                      >
                        {meta.key === "mismatch" || meta.key === "bank" ? "Fix" : "View"}
                      </button>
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
