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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatCurrency } from "@/lib/format";
import { useFinanceStore } from "@/store/useFinanceStore";
import { X } from "lucide-react";

type Props = {
  open: boolean;
  onClose: () => void;
};

export function StartSettlementModal({ open, onClose }: Props) {
  const {
    vendors,
    fetchVendors,
    fetchBanks,
    createSettlement,
    settlementActing,
    validateVendorAccount,
  } = useFinanceStore();
  const [vendorId, setVendorId] = React.useState("");
  const [amount, setAmount] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [validatedName, setValidatedName] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) return;
    setVendorId("");
    setAmount("");
    setNotes("");
    setValidatedName(null);
    void fetchVendors();
    void fetchBanks();
  }, [open, fetchVendors, fetchBanks]);

  const vendor = vendors.find((item) => String(item.id) === vendorId);

  React.useEffect(() => {
    if (vendor) setAmount((prev) => prev || "");
  }, [vendor]);

  const handleValidate = async () => {
    if (!vendor || !vendor.bank_code) return;
    const result = await validateVendorAccount(vendor.id, {
      bank_code: vendor.bank_code,
      account_number: vendor.account_number,
    });
    if (result?.account_name) setValidatedName(result.account_name);
  };

  const handleSubmit = async () => {
    if (!vendorId || !amount) return;
    const ok = await createSettlement({
      vendor_id: Number(vendorId),
      amount: Number(amount),
      notes: notes.trim() || undefined,
    });
    if (ok) onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent showCloseButton={false} className="max-h-[92vh] w-[95vw] max-w-[560px] overflow-y-auto p-0">
        <DialogHeader className="relative border-b border-[#EAECF0] px-6 py-5">
          <DialogTitle className="text-[18px] font-semibold text-[#101828]">
            Start a settlement
          </DialogTitle>
          <DialogDescription className="text-[13px] text-[#667085]">
            Outside the Friday run. Needs Finance permission.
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

        <div className="space-y-4 px-6 py-5">
          <div>
            <Label className="text-[13px]">Vendor</Label>
            <select
              className="mt-1.5 h-11 w-full rounded-lg border border-[#D0D5DD] bg-white px-3 text-[13px]"
              value={vendorId}
              onChange={(e) => {
                setVendorId(e.target.value);
                setValidatedName(null);
              }}
            >
              <option value="">Choose vendor</option>
              {vendors.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} · VND-{String(item.id).padStart(4, "0")}
                </option>
              ))}
            </select>
          </div>

          {vendor ? (
            <div className="rounded-xl border border-[#EAECF0] px-4 py-3 text-[13px]">
              <p className="font-medium text-[#101828]">
                {vendor.bank_name || "Bank"} · {vendor.account_number || "-"}
              </p>
              <p className="text-[#667085]">{vendor.account_name || vendor.name}</p>
              <div className="mt-2 flex items-center justify-between">
                <span className={vendor.account_verified ? "text-[#027A48]" : "text-[#B54708]"}>
                  {validatedName || (vendor.account_verified ? "Validated" : "Not validated")}
                </span>
                <button
                  type="button"
                  className="text-[13px] font-medium text-primary"
                  onClick={() => void handleValidate()}
                >
                  Validate
                </button>
              </div>
            </div>
          ) : null}

          <div>
            <Label className="text-[13px]">Net amount</Label>
            <Input
              className="mt-1.5 h-11 rounded-lg"
              placeholder="0"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
            {amount ? (
              <p className="mt-1 text-[12px] text-[#98A2B3]">{formatCurrency(Number(amount) || 0)}</p>
            ) : null}
          </div>

          <div>
            <Label className="text-[13px]">Reason</Label>
            <Textarea
              className="mt-1.5 min-h-20"
              placeholder="Why this run is going out now"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 border-t border-[#EAECF0] px-6 py-4">
          <Button variant="outline" className="h-10 rounded-lg" onClick={onClose}>
            Cancel
          </Button>
          <Button
            className="btn-primary h-10 rounded-lg"
            disabled={!vendorId || !amount || settlementActing}
            onClick={() => void handleSubmit()}
          >
            {settlementActing
              ? "Sending…"
              : `Send ${amount ? formatCurrency(Number(amount) || 0) : ""}`.trim()}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
