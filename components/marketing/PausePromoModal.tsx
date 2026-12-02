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
import { useMarketingStore } from "@/store/useMarketingStore";
import type { PromoCode, PromoPausePreview } from "@/types/MarketingTypes";
import { Pause } from "lucide-react";

type PausePromoModalProps = {
  promo: PromoCode | null;
  open: boolean;
  onClose: () => void;
};

export function PausePromoModal({ promo, open, onClose }: PausePromoModalProps) {
  const pausePromoPreview = useMarketingStore((s) => s.pausePromoPreview);
  const togglePromoCode = useMarketingStore((s) => s.togglePromoCode);
  const pausingPromo = useMarketingStore((s) => s.pausingPromo);
  const [preview, setPreview] = React.useState<PromoPausePreview | null>(null);
  const [notify, setNotify] = React.useState(true);

  React.useEffect(() => {
    if (!open || !promo) return;
    setNotify(true);
    void pausePromoPreview(promo.id).then(setPreview);
  }, [open, promo, pausePromoPreview]);

  if (!promo) return null;

  const carts = preview?.active_carts_count ?? 0;
  const reps = preview?.affected_sales_reps?.length ?? 0;

  const handlePause = async () => {
    const ok = await togglePromoCode(promo.id, {
      is_active: false,
      notify_sales_reps: notify,
    });
    if (ok) onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="w-[95vw] max-w-[560px] sm:max-w-[560px] p-0" showCloseButton={false}>
        <DialogHeader className="px-6 pt-6">
          <div className="mb-3 flex size-10 items-center justify-center rounded-xl bg-[#FEF0C7]">
            <Pause className="size-5 text-[#B54708]" />
          </div>
          <DialogTitle className="text-[18px] font-semibold text-[#101828]">
            Pause {promo.code}?
          </DialogTitle>
          <DialogDescription className="text-[13px] text-[#667085]">
            New orders can&apos;t use it until you resume. Orders already placed keep
            their discount.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3 px-6 py-4 text-[13px] text-[#344054]">
          <p>{carts} carts have {promo.code} applied right now</p>
          <p>Sales reps will see it as paused in their app</p>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={notify}
              onChange={(e) => setNotify(e.target.checked)}
              className="size-4 accent-primary"
            />
            Tell the {reps || "sales"} sales reps who use it
          </label>
        </div>
        <div className="flex justify-end gap-2 border-t border-[#EAECF0] px-6 py-4">
          <Button type="button" variant="outline" className="h-10 rounded-lg" onClick={onClose}>
            Keep it on
          </Button>
          <Button
            type="button"
            className="h-10 rounded-lg btn-primary"
            disabled={pausingPromo}
            onClick={handlePause}
          >
            {pausingPromo ? "Pausing…" : "Pause code"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
