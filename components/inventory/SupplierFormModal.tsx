"use client";

import * as React from "react";
import { X } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  localNgPhone,
  toSupplierPhone,
  type SupplierRow,
} from "./inventoryView";
import { useSuppliersStore } from "@/store/useSuppliersStore";

type SupplierFormModalProps = {
  open: boolean;
  supplier?: SupplierRow | null;
  onClose: () => void;
  onCreated?: (supplier: SupplierRow) => void;
};

export function SupplierFormModal({
  open,
  supplier,
  onClose,
  onCreated,
}: SupplierFormModalProps) {
  const { saving, createSupplier, updateSupplier } = useSuppliersStore();
  const editing = Boolean(supplier);
  const [name, setName] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [address, setAddress] = React.useState("");

  React.useEffect(() => {
    if (!open) return;
    setName(supplier?.name ?? "");
    setPhone(supplier ? localNgPhone(supplier.phone).replace(/\s/g, "") : "");
    setAddress(supplier?.address ?? "");
  }, [open, supplier]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const payload = {
      name: name.trim(),
      phone: toSupplierPhone(phone),
      address: address.trim(),
    };
    if (!payload.name || !payload.phone || !payload.address) {
      toast.error("Name, phone and address are required");
      return;
    }
    try {
      if (editing && supplier) {
        await updateSupplier(supplier.id, payload);
        toast.success("Supplier updated");
        onClose();
        return;
      }
      const created = await createSupplier(payload);
      toast.success("Supplier added");
      if (created) onCreated?.(created);
      onClose();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save supplier");
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="flex max-h-[min(90dvh,40rem)] w-[calc(100%-1.5rem)] max-w-[480px] flex-col gap-0 overflow-hidden rounded-2xl border border-[#E4E6EB] p-0 shadow-lg sm:w-full"
      >
        <div className="flex shrink-0 items-start justify-between gap-3 px-4 pt-4 sm:px-5 sm:pt-5">
          <div className="min-w-0 pr-2">
            <DialogTitle className="text-[16px] font-semibold text-[#101828]">
              {editing ? "Edit supplier" : "Add supplier"}
            </DialogTitle>
            <DialogDescription className="mt-1 text-[13px] text-[#667085]">
              {editing
                ? "Changes apply to new stock. Past receipts keep their history."
                : "Name, phone and address are all we need for now."}
            </DialogDescription>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-lg p-1 text-[#98A2B3] hover:bg-[#F2F4F7] hover:text-[#344054]"
            aria-label="Close"
          >
            <X className="size-4" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-5 sm:py-5">
          <Field label="Supplier name">
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Greenfield Foods Ltd"
              className="h-10 rounded-lg border-[#E4E6EB] text-[13px] shadow-none"
            />
          </Field>
          <Field label="Phone number">
            <Input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="e.g. 0802 645 1190"
              className="h-10 rounded-lg border-[#E4E6EB] text-[13px] shadow-none"
            />
          </Field>
          <Field label="Address">
            <Input
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Street, city and state"
              className="h-10 rounded-lg border-[#E4E6EB] text-[13px] shadow-none"
            />
          </Field>
          <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              className="h-9 w-full rounded-lg border-[#D0D5DD] bg-white px-3 text-[13px] font-medium text-[#344054] sm:w-auto"
              onClick={onClose}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="h-9 w-full rounded-lg bg-primary px-3 text-[13px] font-medium text-white hover:bg-primary/90 sm:w-auto"
              disabled={saving}
            >
              {saving
                ? "Saving…"
                : editing
                  ? "Save changes"
                  : "Add supplier"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13px] font-medium text-[#344054]">
        {label}
      </span>
      {children}
    </label>
  );
}
