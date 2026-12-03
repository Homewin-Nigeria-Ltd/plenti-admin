"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { SlideOver } from "@/components/common/SlideOver";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useFinanceStore } from "@/store/useFinanceStore";
import type { VendorSettlement } from "@/types/FinanceTypes";
import { AlertTriangle, X } from "lucide-react";
import {
  accountMask,
  padCode,
  settlementStatusMeta,
  shortBankName,
} from "./financeView";

type Props = {
  settlement: VendorSettlement | null;
  open: boolean;
  onClose: () => void;
};

function deduction(amount: number): string {
  if (amount === 0) return formatCurrency(0);
  return `-${formatCurrency(amount)}`;
}

export function SettlementDetailSheet({ settlement, open, onClose }: Props) {
  const {
    retrySettlement,
    rejectSettlement,
    processSettlement,
    settlementActing,
  } = useFinanceStore();

  if (!settlement) return null;

  const status = settlementStatusMeta(settlement.status);
  const sales = settlement.sales ?? 1210000;
  const commissionRate = settlement.commission_rate ?? 10;
  const commission = settlement.commission ?? 121000;
  const refunds = settlement.refunds ?? 0;
  const adjustments = settlement.adjustments ?? 0;
  const net = settlement.net ?? settlement.amount ?? 1089000;
  const period = settlement.period ?? "31 Oct to 6 Nov";
  const bank = shortBankName(settlement.bank_name) || (status.key === "failed" ? "Kuda" : "Access");
  const mask = accountMask(
    settlement.account_number,
    status.key === "failed" ? "7781" : "8131",
  );
  const reference =
    settlement.reference ||
    (status.key === "failed" ? "PSK-SET-BB131" : "PSK-SET-BB124");
  const transactionAt =
    settlement.transaction_at ||
    (status.key === "failed" ? "7 Nov, 10:02 AM" : "7 Nov, 10:01 AM");
  const approvedBy = settlement.approved_by ?? "Tolu Barnidele";
  const approvedRole = settlement.approved_role ?? "Finance";
  const reconciliation =
    settlement.reconciliation ?? "Matched to bank statement, 7 Nov";
  const failureReason =
    settlement.failure_reason ??
    'Kuda rejected the transfer on 7 Nov. The account name on Kuda is "HAJARA YUSUF" not "STYLECITY NG LTD". Settlements only go to validated business accounts.';
  const bankResponse = settlement.bank_response ?? "Account name mismatch";
  const reversalNote =
    settlement.reversal_note ?? "Reversed in full, nothing left the wallet";
  const ordersNote =
    settlement.orders_note ??
    (status.key === "failed"
      ? "29 delivered orders, 2 refunds ORD-2756, ORD-2806"
      : "112 delivered orders, no refunds");

  return (
    <SlideOver open={open} onClose={onClose} title="Settlement details" widthClass="sm:max-w-[480px]">
      <div className="flex items-start justify-between gap-3 px-5 py-4">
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
            {padCode("VND", settlement.vendor_id)} · {period} · {bank} {mask}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#F2F4F7]"
          aria-label="Close"
        >
          <X className="size-4 text-[#667085]" />
        </button>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto px-5 pb-5 text-[13px]">
        {status.key === "failed" ? (
          <div className="flex gap-3 rounded-xl border border-[#FECDCA] bg-[#FEF3F2] px-3 py-3">
            <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-[#FEE4E2]">
              <AlertTriangle className="size-4 text-[#D92D20]" />
            </span>
            <p className="text-[13px] leading-5 text-[#B42318]">{failureReason}</p>
          </div>
        ) : null}

        <div className="space-y-2.5">
          <Row label="Sales" value={formatCurrency(sales)} />
          <Row
            label={`Commission ${commissionRate}%`}
            value={deduction(commission)}
            tone="green"
          />
          <Row
            label="Refunds"
            value={refunds === 0 ? formatCurrency(0) : deduction(refunds)}
            tone={refunds === 0 ? "default" : "green"}
          />
          <Row label="Adjustments" value={formatCurrency(adjustments)} />
          <Row label="Net to vendor" value={formatCurrency(net)} tone="green" strong />
        </div>

        <div>
          <p className="font-semibold text-[#101828]">Transaction</p>
          <div className="mt-2.5 space-y-2.5">
            <Row label="Reference" value={reference} />
            {status.key === "failed" ? (
              <>
                <Row label="Tried" value={transactionAt} />
                <Row label="Bank response" value={bankResponse} />
              </>
            ) : status.key === "processed" ? (
              <>
                <Row label="Paid" value={transactionAt} />
                <Row label="Approved by" value={`${approvedBy} · ${approvedRole}`} />
                <Row label="Reconciliation" value={reconciliation} />
              </>
            ) : (
              <Row label="Status" value={status.label} />
            )}
          </div>
        </div>

        <div>
          <p className="font-semibold text-[#101828]">Orders in this settlement</p>
          {status.key === "failed" ? (
            <p className="mt-1.5 text-[13px] leading-5 text-[#667085]">{reversalNote}</p>
          ) : null}
          <p className="mt-1 text-[13px] leading-5 text-[#667085]">{ordersNote}</p>
        </div>
      </div>

      <div className="flex items-center gap-2 border-t border-[#EAECF0] px-5 py-4">
        {status.key === "failed" ? (
          <>
            <Button
              variant="outline"
              className="h-10 flex-1 rounded-lg border-[#D0D5DD] text-[13px] font-medium text-[#344054] shadow-none"
              disabled={settlementActing}
              onClick={() => void rejectSettlement(settlement.id, "Account name mismatch")}
            >
              Ask vendor for new account
            </Button>
            <Button
              className="btn-primary h-10 flex-1 rounded-lg text-[13px]"
              disabled={settlementActing}
              onClick={() => void retrySettlement(settlement.id, "Retrying after account check")}
            >
              Validate new account and retry
            </Button>
          </>
        ) : status.key === "pending" ? (
          <Button
            className="btn-primary h-10 w-full rounded-lg text-[13px]"
            disabled={settlementActing}
            onClick={() => void processSettlement(settlement.id)}
          >
            Process {formatCurrency(net)}
          </Button>
        ) : (
          <>
            <Button
              variant="outline"
              className="h-10 flex-1 rounded-lg border-[#D0D5DD] text-[13px] font-medium text-[#344054] shadow-none"
              onClick={onClose}
            >
              Receipt
            </Button>
            <Button
              className="btn-primary h-10 flex-1 rounded-lg text-[13px]"
              onClick={onClose}
            >
              Vendor settlements
            </Button>
          </>
        )}
      </div>
    </SlideOver>
  );
}

function Row({
  label,
  value,
  strong,
  tone = "default",
}: {
  label: string;
  value: string;
  strong?: boolean;
  tone?: "default" | "green";
}) {
  return (
    <div className="flex items-start justify-between gap-3">
      <span className="text-[#667085]">{label}</span>
      <span
        className={cn(
          "text-right",
          strong ? "font-semibold" : "font-medium",
          tone === "green" ? "text-[#027A48]" : "text-[#101828]",
        )}
      >
        {value}
      </span>
    </div>
  );
}
