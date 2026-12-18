"use client";

import * as React from "react";
import { Input } from "@/components/ui/input";
import { compactNaira, formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useFinanceStore } from "@/store/useFinanceStore";
import type { Refund, RefundFilter } from "@/types/FinanceTypes";
import { Check, Clock, RefreshCw, Search } from "lucide-react";
import { KpiCard } from "./KpiCard";
import {
  currentMonthLabel,
  filterChipClass,
  padCode,
  refundStatusMeta,
  relativeAgo,
} from "./financeView";
import { RefundDetailSheet } from "./RefundDetailSheet";
import { AdjustReturnModal } from "./AdjustReturnModal";

const FILTERS: Array<{ id: RefundFilter; label: string }> = [
  { id: "all", label: "All" },
  { id: "waiting_for_approval", label: "Waiting for approval" },
  { id: "approved", label: "Approved" },
  { id: "paid", label: "Paid" },
  { id: "rejected", label: "Rejected" },
];

export default function RefundsTab() {
  const {
    refunds,
    refundMetrics,
    loadingRefunds,
    fetchRefunds,
    fetchRefundMetrics,
  } = useFinanceStore();
  const [search, setSearch] = React.useState("");
  const [filter, setFilter] = React.useState<RefundFilter>("all");
  const [selected, setSelected] = React.useState<Refund | null>(null);
  const [adjust, setAdjust] = React.useState<Refund | null>(null);

  React.useEffect(() => {
    void fetchRefundMetrics();
  }, [fetchRefundMetrics]);

  React.useEffect(() => {
    const t = setTimeout(() => {
      void fetchRefunds(1, 20, filter, search);
    }, 250);
    return () => clearTimeout(t);
  }, [filter, search, fetchRefunds]);

  const metrics = refundMetrics;
  const percentOfSales = metrics?.requested_sales_percentage ?? metrics?.percent_of_sales ?? 0;
  const percentLabel = `${Number(percentOfSales.toFixed(2))}%`;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard
          label={`Requested in ${currentMonthLabel()}`}
          value={compactNaira(metrics?.requested_amount ?? 0)}
          hint={`${metrics?.requested_count ?? 0} refunds · ${percentLabel} of sales`}
          icon={<RefreshCw className="size-3.5" />}
        />
        <KpiCard
          label="Waiting for approval"
          value={String(metrics?.awaiting_approval ?? metrics?.pending_count ?? 0)}
          hint={formatCurrency(
            metrics?.awaiting_approval_amount ?? metrics?.pending_amount ?? 0,
          )}
          valueClass="text-[#B54708]"
          hintClass="font-medium text-[#B54708]"
          icon={<Clock className="size-3.5" />}
        />
        <KpiCard
          label="Paid back"
          value={compactNaira(metrics?.paid_back_amount ?? metrics?.paid_amount ?? 0)}
          hint="Card 3 to 5 days, wallet instant"
          icon={<Check className="size-3.5" />}
        />
        <KpiCard
          label="Rejected"
          value={String(metrics?.rejected ?? metrics?.rejected_count ?? 0)}
          hint="Customers see the reason"
        />
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex h-10 max-w-md flex-1 items-center gap-2 rounded-lg border border-[#EAECF0] bg-white px-3">
          <Search className="size-4 text-[#98A2B3]" />
          <Input
            className="h-9 border-0 p-0 shadow-none placeholder:text-[#98A2B3] focus-visible:ring-0"
            placeholder="Search refund, order or customer"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {FILTERS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              className={filterChipClass(filter === item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-[#EAECF0] bg-white">
        {loadingRefunds ? (
          <p className="px-4 py-10 text-center text-sm text-[#667085]">Loading refunds...</p>
        ) : refunds.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-[#667085]">No refunds found.</p>
        ) : (
          <table className="min-w-[980px] w-full text-left">
            <thead>
              <tr className="border-b border-[#EAECF0] text-[12px] font-medium text-[#667085]">
                <th className="px-4 py-3">Refund</th>
                <th className="px-3 py-3">Order</th>
                <th className="px-3 py-3">Customer</th>
                <th className="px-3 py-3">Amount</th>
                <th className="px-3 py-3">Reason</th>
                <th className="px-3 py-3">Requested by</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3" />
              </tr>
            </thead>
            <tbody>
              {refunds.map((refund) => {
                const status = refundStatusMeta(
                  refund.status,
                  refund.status_label,
                );
                return (
                  <tr key={String(refund.id)} className="border-b border-[#EAECF0] last:border-0">
                    <td className="px-4 py-3 text-[13px] font-semibold text-[#101828]">
                      {typeof refund.refundId === "string" &&
                      refund.refundId.trim().startsWith("#")
                        ? refund.refundId
                        : padCode("RF", refund.refundId)}
                    </td>
                    <td className="px-3 py-3 text-[13px] text-[#344054]">
                      {refund.order_key || refund.orderId || "-"}
                    </td>
                    <td className="px-3 py-3 text-[13px] text-[#101828]">
                      {refund.customerName || "-"}
                    </td>
                    <td className="px-3 py-3 text-[13px] font-medium text-[#101828]">
                      {formatCurrency(refund.amount)}
                    </td>
                    <td className="px-3 py-3 text-[13px] text-[#667085]">
                      {refund.reason || "-"}
                    </td>
                    <td className="px-3 py-3 text-[13px] text-[#344054]">
                      <p>{refund.requested_by || "System"}</p>
                      <p className="text-[12px] text-[#98A2B3]">
                        {relativeAgo(refund.requestedAt)}
                      </p>
                    </td>
                    <td className="px-3 py-3">
                      <span className={cn("inline-flex items-center gap-1.5 text-[13px] font-medium", status.className)}>
                        <span className={cn("size-1.5 rounded-full", status.dot)} />
                        {status.label}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right">
                      <button
                        type="button"
                        className="text-[13px] font-medium text-primary"
                        onClick={() =>
                          status.key === "plan" ? setAdjust(refund) : setSelected(refund)
                        }
                      >
                        {status.key === "waiting"
                          ? "Review"
                          : status.key === "plan"
                            ? "Adjust"
                            : "View"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <RefundDetailSheet
        refund={selected}
        open={selected != null}
        onClose={() => setSelected(null)}
      />
      <AdjustReturnModal
        refund={adjust}
        open={adjust != null}
        onClose={() => setAdjust(null)}
      />
    </div>
  );
}
