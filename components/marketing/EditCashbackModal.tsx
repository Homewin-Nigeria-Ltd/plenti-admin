"use client";

import { CreateCashbackModal } from "./CreateCashbackModal";
import type { CashbackRule } from "@/types/MarketingTypes";

type EditCashbackModalProps = {
  isOpen: boolean;
  onClose: () => void;
  rule: CashbackRule | null;
};

export function EditCashbackModal({ isOpen, onClose, rule }: EditCashbackModalProps) {
  return <CreateCashbackModal isOpen={isOpen} onClose={onClose} rule={rule} />;
}
