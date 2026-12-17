"use client";

import * as React from "react";
import { Input } from "@/components/ui/input";
import { compactNaira, formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useFinanceStore } from "@/store/useFinanceStore";
import type { VendorSettlement } from "@/types/FinanceTypes";
import { Search } from "lucide-react";
import { KpiCard } from "./KpiCard";
import {
  accountMask,
  currentMonthLabel,
  filterChipClass,
  padCode,
  settlementStatusMeta,
  shortBankName,
} from "./financeView";
import { SettlementDetailSheet } from "./SettlementDetailSheet";

const FILTERS = [
  { id: "all", label: "All" },
  { id: "pending", label: "Pending" },
  { id: "processed", label: "Processed" },
  { id: "failed", label: "Failed" },
  { id: "on_hold", label: "On hold" },
] as const;

export default function VendorSettlementsTab() {
  const {
    settlements,
    settlementMetrics,
    loadingSettlements,
    fetchSettlements,
    fetchSettlementMetrics,
  } = useFinanceStore();
  const [search, setSearch] = React.useState("");
  const [status, setStatus] = React.useState<(typeof FILTERS)[number]["id"]>("all");
  const [selected, setSelected] = React.useState<VendorSettlement | null>(null);

  React.useEffect(() => {
    void fetchSettlementMetrics();
  }, [fetchSettlementMetrics]);

  React.useEffect(() => {
    const t = setTimeout(() => {
      void fetchSettlements({
        status: status === "all" ? undefined : status,
      });
    }, 250);
    return () => clearTimeout(t);
  }, [status, fetchSettlements]);

  const visible = settlements.filter((row) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      row.vendor_name.toLowerCase().includes(q) ||
      String(row.vendor_id).includes(q) ||
      (row.reference || "").toLowerCase().includes(q)
    );
  });

  const metrics = settlementMetrics;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard
          label="Pending"
          value={compactNaira(metrics?.pending_amount ?? 0)}
          hint="Waiting to go out"
        />
        <KpiCard
          label={`Processed in ${currentMonthLabel()}`}
          value={compactNaira(metrics?.total_settled ?? 0)}
          hint="Settled to vendors"
        />
        <KpiCard
          label="Failed"
          value={String(metrics?.failed_count ?? 0)}
          valueClass="text-[#B42318]"
          hint="Need a retry"
        />
        <KpiCard
          label="On hold"
          value={compactNaira(metrics?.on_hold_amount ?? 0)}
          valueClass="text-[#B54708]"
          hint="Suspended vendors and disputes"
        />
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex h-10 max-w-md flex-1 items-center gap-2 rounded-lg border border-[#EAECF0] bg-white px-3">
          <Search className="size-4 text-[#98A2B3]" />
          <Input
            className="h-9 border-0 p-0 shadow-none placeholder:text-[#98A2B3] focus-visible:ring-0"
            placeholder="Search vendor, vendor ID or reference"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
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
      </div>

      <div className="overflow-x-auto rounded-xl border border-[#EAECF0] bg-white">
        {loadingSettlements ? (
          <p className="px-4 py-10 text-center text-sm text-[#667085]">Loading settlements...</p>
        ) : visible.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-[#667085]">No settlements found.</p>
        ) : (
          <table className="min-w-[980px] w-full text-left">
            <thead>
              <tr className="border-b border-[#EAECF0] text-[12px] font-medium text-[#667085]">
                <th className="px-4 py-3">Vendor</th>
                <th className="px-3 py-3">Sales</th>
                <th className="px-3 py-3">Commission</th>
                <th className="px-3 py-3">Refunds</th>
                <th className="px-3 py-3">Net</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3">Reference</th>
                <th className="px-3 py-3">Reconciled</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((row) => {
                const statusMeta = settlementStatusMeta(row.status);
                return (
                  <tr
                    key={row.id}
                    className="cursor-pointer border-b border-[#EAECF0] last:border-0"
                    onClick={() => setSelected(row)}
                  >
                    <td className="px-4 py-3">
                      <p className="text-[13px] font-semibold text-[#101828]">{row.vendor_name}</p>
                      <p className="text-[12px] text-[#98A2B3]">
                        {padCode("VND", row.vendor_id)}
                        {row.period ? ` · ${row.period}` : ""}
                        {row.bank_name ? ` · ${shortBankName(row.bank_name)}` : ""}
                        {row.account_number ? ` ${accountMask(row.account_number)}` : ""}
                      </p>
                    </td>
                    <td className="px-3 py-3 text-[13px] text-[#344054]">
                      {row.sales != null ? formatCurrency(row.sales) : "-"}
                    </td>
                    <td className="px-3 py-3 text-[13px] text-[#344054]">
                      {row.commission != null ? `-${formatCurrency(row.commission)}` : "-"}
                    </td>
                    <td className="px-3 py-3 text-[13px] text-[#344054]">
                      {row.refunds != null ? formatCurrency(row.refunds) : "-"}
                    </td>
                    <td className="px-3 py-3 text-[13px] font-medium text-[#101828]">
                      {formatCurrency(row.net ?? row.amount)}
                    </td>
                    <td className="px-3 py-3">
                      <span className={cn("inline-flex items-center gap-1.5 text-[13px] font-medium", statusMeta.className)}>
                        <span className={cn("size-1.5 rounded-full", statusMeta.dot)} />
                        {statusMeta.label}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-[13px] text-[#667085]">{row.reference || "-"}</td>
                    <td className="px-3 py-3 text-[13px] text-[#667085]">{row.reconciled || "-"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <SettlementDetailSheet
        settlement={selected}
        open={selected != null}
        onClose={() => setSelected(null)}
      />
    </div>
  );
}
