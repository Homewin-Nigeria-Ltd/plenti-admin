"use client";

import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useSuppliersStore } from "@/store/useSuppliersStore";
import type { SupplierRow } from "./inventoryView";

type DeleteSupplierModalProps = {
  supplier: SupplierRow | null;
  onClose: () => void;
};

export function DeleteSupplierModal({
  supplier,
  onClose,
}: DeleteSupplierModalProps) {
  const { saving, deleteSupplier } = useSuppliersStore();

  const handleDelete = async () => {
    if (!supplier) return;
    try {
      await deleteSupplier(supplier.id);
      toast.success("Supplier deleted");
      onClose();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not delete supplier",
      );
    }
  };

  return (
    <Dialog open={Boolean(supplier)} onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="flex w-[calc(100%-1.5rem)] max-w-[420px] flex-col gap-0 overflow-hidden rounded-2xl border border-[#E4E6EB] p-4 text-center shadow-lg sm:w-full sm:p-5"
      >
        <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-full bg-[#FEF3F2]">
          <Trash2 className="size-5 text-[#D92D20]" />
        </div>
        <DialogTitle className="text-[16px] font-semibold text-[#101828]">
          Delete {supplier?.name}?
        </DialogTitle>
        <DialogDescription className="mt-1 text-[13px] text-[#667085]">
          They will no longer show when you receive stock. Past receipts keep
          their history.
        </DialogDescription>
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-center">
          <Button
            type="button"
            variant="outline"
            className="h-9 w-full rounded-lg border-[#D0D5DD] bg-white px-3 text-[13px] font-medium text-[#344054] sm:w-auto"
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button
            type="button"
            className="h-9 w-full rounded-lg bg-[#D92D20] px-3 text-[13px] font-medium text-white hover:bg-[#B42318] sm:w-auto"
            disabled={saving}
            onClick={() => void handleDelete()}
          >
            {saving ? "Deleting…" : "Delete supplier"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
