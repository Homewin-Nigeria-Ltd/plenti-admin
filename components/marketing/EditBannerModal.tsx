"use client";

import { CreateBannerModal } from "./CreateBannerModal";
import type { Banner } from "@/types/MarketingTypes";

type EditBannerModalProps = {
  isOpen: boolean;
  onClose: () => void;
  banner: Banner | null;
};

export function EditBannerModal({ isOpen, onClose, banner }: EditBannerModalProps) {
  return (
    <CreateBannerModal isOpen={isOpen} onClose={onClose} banner={banner} />
  );
}
