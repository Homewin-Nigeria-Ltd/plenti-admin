"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { SlideOver } from "@/components/common/SlideOver";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useFinanceStore } from "@/store/useFinanceStore";
import type { VendorSettlement } from "@/types/FinanceTypes";
import { X } from "lucide-react";
import { settlementStatusMeta } from "./financeView";

type Props = {
  settlement: VendorSettlement | null;
  open: boolean;
  onClose: () => void;
};

export function SettlementDetailSheet({ settlement, open, onClose }: Props) {
  const {
    retrySettlement,
    rejectSettlement,
    processSettlement,
    settlementActing,
  } = useFinanceStore();

  if (!settlement) return null;

  const status = settlementStatusMeta(settlement.status);
  const net = settlement.net ?? settlement.amount;

  return (
    <SlideOver open={open} onClose={onClose} title="Settlement details" widthClass="sm:max-w-[520px]">
      <div className="flex items-start justify-between gap-3 border-b border-[#EAECF0] px-5 py-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-[16px] font-semibold text-[#101828]">
              {settlement.vendor_name}
            </h2>
            <span className={cn("inline-flex items-center gap-1.5 text-[12px] font-medium", status.className)}>
              <span className={cn("size-1.5 rounded-full", status.dot)} />
              {status.label}
            </span>
          </div>
          <p className="mt-1 text-[12px] text-[#667085]">
            VND-{String(settlement.vendor_id).padStart(4, "0")}
            {settlement.bank_name ? ` · ${settlement.bank_name}` : ""}
            {settlement.account_number ? ` · ${settlement.account_number.slice(-4)}` : ""}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="flex size-8 items-center justify-center rounded-full bg-primary/10"
          aria-label="Close"
        >
          <X className="size-4 text-primary" />
        </button>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5 text-[13px]">
        {status.key === "failed" ? (
          <div className="rounded-xl border border-[#FECDCA] bg-[#FEF3F2] px-4 py-3 text-[#B42318]">
            Bank rejected this transfer. Settlements only go to validated business accounts.
          </div>
        ) : null}

        <div className="space-y-2">
          <Row label="Sales" value={settlement.sales != null ? formatCurrency(settlement.sales) : "-"} />
          <Row
            label="Commission"
            value={settlement.commission != null ? `-${formatCurrency(settlement.commission)}` : "-"}
          />
          <Row label="Refunds" value={settlement.refunds != null ? formatCurrency(settlement.refunds) : "-"} />
          <Row label="Adjustments" value="-" />
          <Row label="Net to vendor" value={formatCurrency(net)} strong />
        </div>

        <div>
          <p className="font-semibold text-[#101828]">Transaction</p>
          <div className="mt-2 space-y-2">
            <Row label="Reference" value={settlement.reference || "-"} />
            <Row label="Status" value={status.label} />
          </div>
        </div>
      </div>

      <div className="flex items-center justify-end gap-2 border-t border-[#EAECF0] px-5 py-4">
        {status.key === "failed" ? (
          <>
            <Button
              variant="outline"
              className="h-10 rounded-lg"
              disabled={settlementActing}
              onClick={() => void rejectSettlement(settlement.id, "Account name mismatch")}
            >
              Ask vendor for new account
            </Button>
            <Button
              className="btn-primary h-10 rounded-lg"
              disabled={settlementActing}
              onClick={() => void retrySettlement(settlement.id, "Retrying after account check")}
            >
              Validate new account and retry
            </Button>
          </>
        ) : status.key === "pending" ? (
          <Button
            className="btn-primary h-10 rounded-lg"
            disabled={settlementActing}
            onClick={() => void processSettlement(settlement.id)}
          >
            Process {formatCurrency(net)}
          </Button>
        ) : (
          <Button className="h-10 rounded-lg btn-primary" onClick={onClose}>
            Close
          </Button>
        )}
      </div>
    </SlideOver>
  );
}

function Row({
  label,
  value,
  strong,
}: {
  label: string;
  value: string;
  strong?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-[#667085]">{label}</span>
      <span className={strong ? "font-semibold text-[#027A48]" : "text-[#101828]"}>
        {value}
      </span>
    </div>
  );
}
