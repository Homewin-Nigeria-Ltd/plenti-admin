"use client";

import * as React from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useFinanceStore } from "@/store/useFinanceStore";
import type { Refund } from "@/types/FinanceTypes";
import { toast } from "sonner";
import { X } from "lucide-react";

type Props = {
  refund: Refund | null;
  open: boolean;
  onClose: () => void;
};

export function AdjustReturnModal({ refund, open, onClose }: Props) {
  const requestPayLaterPlanChange = useFinanceStore((s) => s.requestPayLaterPlanChange);
  const payLaterActing = useFinanceStore((s) => s.payLaterActing);
  const [option, setOption] = React.useState<"lower" | "refund">("lower");

  if (!refund) return null;

  const handleSubmit = async () => {
    if (refund.agreement_id == null) {
      toast.error("This refund has no pay later agreement to adjust");
      return;
    }
    const ok = await requestPayLaterPlanChange(refund.agreement_id, {
      new_installment_count: option === "lower" ? 3 : 1,
      reason:
        option === "lower"
          ? "Lower remaining payments after a return"
          : "Refund deposit share after a return",
    });
    if (ok) onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent showCloseButton={false} className="max-h-[92vh] w-[95vw] max-w-[640px] overflow-y-auto p-0">
        <DialogHeader className="relative border-b border-[#EAECF0] px-6 py-5">
          <DialogTitle className="text-[18px] font-semibold text-[#101828]">
            Adjust {refund.order_key || refund.orderId || "plan"} after a return
          </DialogTitle>
          <DialogDescription className="text-[13px] text-[#667085]">
            Refund {formatCurrency(refund.amount)}. Choose how to apply it.
          </DialogDescription>
          <button
            type="button"
            onClick={onClose}
            className="absolute top-5 right-5 flex size-8 items-center justify-center rounded-full bg-primary/10"
            aria-label="Close"
          >
            <X className="size-4 text-primary" />
          </button>
        </DialogHeader>

        <div className="space-y-3 px-6 py-5">
          <button
            type="button"
            onClick={() => setOption("lower")}
            className={cn(
              "w-full rounded-xl border px-4 py-3 text-left",
              option === "lower" ? "border-primary bg-primary/5" : "border-[#EAECF0]",
            )}
          >
            <p className="text-[13px] font-medium text-[#101828]">Lower remaining payments</p>
            <p className="text-[12px] text-[#667085]">Recommended. Same dates, smaller amounts.</p>
          </button>
          <button
            type="button"
            onClick={() => setOption("refund")}
            className={cn(
              "w-full rounded-xl border px-4 py-3 text-left",
              option === "refund" ? "border-primary bg-primary/5" : "border-[#EAECF0]",
            )}
          >
            <p className="text-[13px] font-medium text-[#101828]">
              Refund deposit share to card, lower the rest
            </p>
            <p className="text-[12px] text-[#667085]">Customer gets money back now.</p>
          </button>
        </div>

        <div className="flex justify-end gap-2 border-t border-[#EAECF0] px-6 py-4">
          <Button variant="outline" className="h-10 rounded-lg" onClick={onClose}>
            Cancel
          </Button>
          <Button
            className="btn-primary h-10 rounded-lg"
            disabled={payLaterActing}
            onClick={() => void handleSubmit()}
          >
            Update schedule
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
