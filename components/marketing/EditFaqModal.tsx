"use client";

import { CreateFaqModal } from "./CreateFaqModal";
import type { Faq } from "@/types/MarketingTypes";

type EditFaqModalProps = {
  isOpen: boolean;
  onClose: () => void;
  faq: Faq | null;
};

export function EditFaqModal({ isOpen, onClose, faq }: EditFaqModalProps) {
  return <CreateFaqModal isOpen={isOpen} onClose={onClose} faq={faq} />;
}
