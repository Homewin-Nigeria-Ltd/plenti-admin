"use client";

import { CreatePromoCodeModal } from "./CreatePromoCodeModal";
import type { PromoCode } from "@/types/MarketingTypes";

type EditPromoCodeModalProps = {
  isOpen: boolean;
  onClose: () => void;
  promoCode: PromoCode | null;
};

export function EditPromoCodeModal({
  isOpen,
  onClose,
  promoCode,
}: EditPromoCodeModalProps) {
  return (
    <CreatePromoCodeModal isOpen={isOpen} onClose={onClose} promoCode={promoCode} />
  );
}
