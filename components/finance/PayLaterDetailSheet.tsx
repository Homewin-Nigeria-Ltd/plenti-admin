"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { SlideOver } from "@/components/common/SlideOver";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useFinanceStore } from "@/store/useFinanceStore";
import type { PayLaterAgreement } from "@/types/FinanceTypes";
import { X } from "lucide-react";
import { payLaterStatusMeta } from "./financeView";

type Props = {
  agreement: PayLaterAgreement | null;
  open: boolean;
  onClose: () => void;
};

export function PayLaterDetailSheet({ agreement, open, onClose }: Props) {
  const resolvePayLaterInvoice = useFinanceStore((s) => s.resolvePayLaterInvoice);
  const payLaterActing = useFinanceStore((s) => s.payLaterActing);
  const [resolution, setResolution] = React.useState<"order" | "invoice" | "hold">("order");
  const [notes, setNotes] = React.useState("");

  React.useEffect(() => {
    if (open) {
      setResolution("order");
      setNotes("");
    }
  }, [open, agreement?.id]);

  if (!agreement) return null;

  const meta = payLaterStatusMeta(agreement.status);
  const commission = agreement.commission ?? Math.round(agreement.total_amount * 0.08);
  const toSeller = agreement.to_seller ?? Math.max(agreement.total_amount - commission, 0);
  const needsFix = meta.key === "mismatch" || meta.key === "bank";

  const handleSettle = async () => {
    const ok = await resolvePayLaterInvoice(agreement.id, {
      resolution:
        resolution === "order" ? "adjusted" : resolution === "invoice" ? "invoice" : "hold",
      notes: notes.trim() || `Settle as ${resolution}`,
    });
    if (ok) onClose();
  };

  return (
    <SlideOver open={open} onClose={onClose} title="Pay later settlement" widthClass="sm:max-w-[520px]">
      <div className="flex items-start justify-between gap-3 border-b border-[#EAECF0] px-5 py-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-[16px] font-semibold text-[#101828]">
              {agreement.order_key || agreement.agreement_code}
            </h2>
            <span className={cn("text-[12px] font-medium", meta.className)}>{meta.label}</span>
          </div>
          <p className="mt-1 text-[12px] text-[#667085]">
            {agreement.seller_name || "-"} · {agreement.agreement_code} · {agreement.customer_name}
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
        <div className="grid grid-cols-2 gap-3 rounded-xl border border-[#EAECF0] px-4 py-3">
          <div>
            <p className="text-[#98A2B3]">Paid order</p>
            <p className="font-semibold text-[#101828]">{formatCurrency(toSeller)}</p>
          </div>
          <div>
            <p className="text-[#98A2B3]">Seller invoice</p>
            <p className="font-semibold text-[#101828]">{formatCurrency(agreement.total_amount)}</p>
          </div>
        </div>

        {needsFix ? (
          <div className="space-y-2">
            <p className="font-semibold text-[#101828]">Settle as</p>
            {(
              [
                ["order", "Order amount", formatCurrency(toSeller)],
                ["invoice", "Invoice amount", formatCurrency(agreement.total_amount)],
                ["hold", "Hold and ask the seller", "Keep this until they send a corrected invoice"],
              ] as const
            ).map(([id, title, hint]) => (
              <button
                key={id}
                type="button"
                onClick={() => setResolution(id)}
                className={cn(
                  "w-full rounded-xl border px-4 py-3 text-left",
                  resolution === id ? "border-primary bg-primary/5" : "border-[#EAECF0]",
                )}
              >
                <p className="font-medium text-[#101828]">{title}</p>
                <p className="text-[12px] text-[#667085]">{hint}</p>
              </button>
            ))}
            <Textarea
              className="mt-2 min-h-20"
              placeholder="Message to the seller (optional)"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
        ) : (
          <div className="space-y-2">
            <Row label="Order value" value={formatCurrency(agreement.total_amount)} />
            <Row label="Commission" value={formatCurrency(commission)} />
            <Row label="To seller" value={formatCurrency(toSeller)} strong />
            <Row label="Installments" value={String(agreement.installment_count || "-")} />
          </div>
        )}
      </div>

      <div className="flex items-center justify-end gap-2 border-t border-[#EAECF0] px-5 py-4">
        <Button variant="outline" className="h-10 rounded-lg" onClick={onClose}>
          Cancel
        </Button>
        {needsFix ? (
          <Button
            className="btn-primary h-10 rounded-lg"
            disabled={payLaterActing}
            onClick={() => void handleSettle()}
          >
            Settle {formatCurrency(resolution === "invoice" ? agreement.total_amount : toSeller)}
          </Button>
        ) : null}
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
      <span className={strong ? "font-semibold text-[#027A48]" : "text-[#101828]"}>{value}</span>
    </div>
  );
}
