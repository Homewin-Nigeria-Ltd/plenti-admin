"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { SlideOver } from "@/components/common/SlideOver";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useFinanceStore } from "@/store/useFinanceStore";
import type { PayLaterAgreement } from "@/types/FinanceTypes";
import { Info, X } from "lucide-react";
import { payLaterStatusMeta } from "./financeView";

type Props = {
  agreement: PayLaterAgreement | null;
  open: boolean;
  onClose: () => void;
};

type Resolution = "order" | "invoice" | "hold";

export function PayLaterDetailSheet({ agreement, open, onClose }: Props) {
  const resolvePayLaterInvoice = useFinanceStore((s) => s.resolvePayLaterInvoice);
  const payLaterActing = useFinanceStore((s) => s.payLaterActing);
  const [resolution, setResolution] = React.useState<Resolution>("order");
  const [notes, setNotes] = React.useState("");

  React.useEffect(() => {
    if (!open || !agreement) return;
    setResolution("order");
    setNotes(
      agreement.seller_message ??
        `Settled at ${formatCurrency(agreement.order_amount ?? agreement.total_amount)}, the listed price on the order date. Send a corrected invoice for your records.`,
    );
  }, [open, agreement]);

  if (!agreement) return null;

  const meta = payLaterStatusMeta(agreement.status);
  const needsFix = meta.key === "mismatch" || meta.key === "bank";
  const product = agreement.product_name ?? "Samsung Galaxy A15 128GB";
  const orderAmount = agreement.order_amount ?? agreement.total_amount ?? 208000;
  const invoiceAmount = agreement.invoice_amount ?? 215000;
  const commissionRate = agreement.commission_rate ?? 8;
  const orderCommission = agreement.commission ?? 16720;
  const invoiceCommission = agreement.invoice_commission ?? 17200;
  const toSeller = agreement.to_seller ?? 192280;
  const invoiceToSeller = agreement.invoice_to_seller ?? 197800;
  const absorb = Math.max(invoiceToSeller - toSeller, 0);
  const mismatchNote =
    agreement.mismatch_note ??
    `The price changed to ${formatCurrency(orderAmount)} on 2 Nov, a day before this order. ${agreement.seller_name || "The seller"} invoiced the old price. The customer's BNPL plan uses ${formatCurrency(orderAmount)}.`;

  const settleAmount =
    resolution === "invoice" ? invoiceToSeller : toSeller;

  const handleSettle = async () => {
    const ok = await resolvePayLaterInvoice(agreement.id, {
      resolution:
        resolution === "order" ? "adjusted" : resolution === "invoice" ? "invoice" : "hold",
      notes: notes.trim() || `Settle as ${resolution}`,
    });
    if (ok) onClose();
  };

  return (
    <SlideOver open={open} onClose={onClose} title="Pay later settlement" widthClass="sm:max-w-[480px]">
      <div className="flex items-start justify-between gap-3 px-5 py-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-[16px] font-semibold text-[#101828]">
              {agreement.order_key || agreement.agreement_code}
            </h2>
            <span className={cn("text-[12px] font-medium", meta.className)}>
              {meta.label}
            </span>
          </div>
          <p className="mt-1 text-[12px] text-[#667085]">
            {agreement.seller_name || "-"} · {agreement.agreement_code} · {agreement.customer_name}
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

      <div className="flex-1 space-y-3 overflow-y-auto px-5 pb-5 text-[13px]">
        <div className="overflow-hidden rounded-xl border border-[#EAECF0]">
          <div className="grid grid-cols-2 px-4 pt-2.5 text-[12px] text-[#98A2B3]">
            <span>Plenti order</span>
            <span className="text-right">Seller invoice</span>
          </div>
          <div className="px-4 py-2.5">
            <p className="font-medium text-[#101828]">{product}</p>
            <div className="mt-1 grid grid-cols-2 items-baseline">
              <span className="text-[15px] font-semibold text-[#101828]">
                {formatCurrency(orderAmount)}
              </span>
              <span
                className={cn(
                  "text-right text-[15px] font-semibold",
                  needsFix ? "text-[#D92D20]" : "text-[#101828]",
                )}
              >
                {formatCurrency(invoiceAmount)}
              </span>
            </div>
            <p className="mt-3 text-[12px] text-[#98A2B3]">Commission {commissionRate}%</p>
            <div className="mt-0.5 grid grid-cols-2">
              <span className="text-[#101828]">{formatCurrency(orderCommission)}</span>
              <span className={cn("text-right", needsFix ? "text-[#D92D20]" : "text-[#101828]")}>
                {formatCurrency(invoiceCommission)}
              </span>
            </div>
            <p className="mt-3 text-[12px] text-[#98A2B3]">To seller</p>
            <div className="mt-0.5 grid grid-cols-2">
              <span className="font-semibold text-[#101828]">{formatCurrency(toSeller)}</span>
              <span
                className={cn(
                  "text-right font-semibold",
                  needsFix ? "text-[#D92D20]" : "text-[#101828]",
                )}
              >
                {formatCurrency(invoiceToSeller)}
              </span>
            </div>
          </div>
        </div>

        {needsFix ? (
          <>
            <div className="flex gap-3 rounded-xl border border-[#D6E3FF] bg-[#F5F8FF] px-3 py-3">
              <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full border border-[#B3C7F6] bg-white text-primary">
                <Info className="size-3.5" />
              </span>
              <p className="text-[13px] leading-5 text-[#344054]">{mismatchNote}</p>
            </div>

            <div className="space-y-1.5">
              <p className="font-semibold text-[#101828]">Settle as</p>
              <SettleOption
                selected={resolution === "order"}
                title={`Order amount · ${formatCurrency(toSeller)}`}
                hint="Matches what the customer is paying."
                onSelect={() => setResolution("order")}
              />
              <SettleOption
                selected={resolution === "invoice"}
                title={`Invoice amount · ${formatCurrency(invoiceToSeller)}`}
                hint={`Plenti absorbs ${formatCurrency(absorb)}.`}
                onSelect={() => setResolution("invoice")}
              />
              <SettleOption
                selected={resolution === "hold"}
                title="Hold and ask the seller"
                onSelect={() => setResolution("hold")}
              />
            </div>

            <div>
              <p className="mb-1.5 text-[13px] text-[#667085]">
                Message to {agreement.seller_name?.split(" ")[0] || "seller"} (optional)
              </p>
              <Textarea
                className="min-h-[72px] rounded-xl border-[#D0D5DD] text-[13px] shadow-none"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </>
        ) : null}
      </div>

      <div className="flex items-center gap-2 border-t border-[#EAECF0] px-5 py-4">
        <Button
          variant="outline"
          className="h-10 flex-1 rounded-lg border-[#D0D5DD] text-[13px] font-medium text-[#344054] shadow-none"
          onClick={onClose}
        >
          Cancel
        </Button>
        {needsFix ? (
          <Button
            className="btn-primary h-10 flex-1 rounded-lg text-[13px]"
            disabled={payLaterActing}
            onClick={() => void handleSettle()}
          >
            {resolution === "hold" ? "Hold" : `Settle ${formatCurrency(settleAmount)}`}
          </Button>
        ) : (
          <Button className="btn-primary h-10 flex-1 rounded-lg text-[13px]" onClick={onClose}>
            Close
          </Button>
        )}
      </div>
    </SlideOver>
  );
}

function SettleOption({
  selected,
  title,
  hint,
  onSelect,
}: {
  selected: boolean;
  title: string;
  hint?: string;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={cn(
        "flex w-full items-start gap-3 rounded-xl border px-3 py-2.5 text-left",
        selected ? "border-primary bg-[#F5F8FF]" : "border-[#EAECF0] bg-white",
      )}
    >
      <span
        className={cn(
          "mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border",
          selected ? "border-primary" : "border-[#D0D5DD]",
        )}
      >
        {selected ? <span className="size-2 rounded-full bg-primary" /> : null}
      </span>
      <span>
        <span className="block text-[13px] font-medium text-[#101828]">{title}</span>
        {hint ? <span className="mt-0.5 block text-[12px] text-[#667085]">{hint}</span> : null}
      </span>
    </button>
  );
}
