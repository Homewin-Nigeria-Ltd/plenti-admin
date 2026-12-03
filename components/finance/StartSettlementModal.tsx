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
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatCurrency } from "@/lib/format";
import { useFinanceStore } from "@/store/useFinanceStore";
import { Check, Send, X } from "lucide-react";
import { last4, padCode, settlementPeriodLabel } from "./financeView";

type Props = {
  open: boolean;
  onClose: () => void;
};

const MOCK_NET = 544700;

export function StartSettlementModal({ open, onClose }: Props) {
  const {
    vendors,
    fetchVendors,
    fetchBanks,
    createSettlement,
    settlementActing,
  } = useFinanceStore();
  const [vendorId, setVendorId] = React.useState("");
  const [notes, setNotes] = React.useState("");

  React.useEffect(() => {
    if (!open) return;
    setVendorId("");
    setNotes("");
    void fetchVendors();
    void fetchBanks();
  }, [open, fetchVendors, fetchBanks]);

  const vendor = vendors.find((item) => String(item.id) === vendorId);
  const netAmount = vendor
    ? vendor.pending_amount ?? MOCK_NET
    : 0;
  const accountLast4 = last4(vendor?.account_number) || "4410";
  const accountName = (
    vendor?.account_name ||
    vendor?.name ||
    "STYLECITY NG LTD"
  ).toUpperCase();
  const bankName = vendor?.bank_name || "GTBank";
  const overThreshold = netAmount > 500000;
  const period = settlementPeriodLabel();

  const handleSubmit = async () => {
    if (!vendorId || netAmount <= 0 || !notes.trim()) return;
    const ok = await createSettlement({
      vendor_id: Number(vendorId),
      amount: netAmount,
      notes: notes.trim(),
    });
    if (ok) onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="max-h-[92vh] w-[95vw] max-w-[520px] gap-0 overflow-y-auto p-0 sm:max-w-[520px]"
      >
        <DialogHeader className="relative px-6 pt-5 pb-1">
          <DialogTitle className="text-[18px] font-semibold text-[#101828]">
            Start a settlement
          </DialogTitle>
          <DialogDescription className="text-[13px] text-[#667085]">
            Outside the Friday run. Needs Finance permission.
          </DialogDescription>
          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 right-4 flex size-8 items-center justify-center rounded-full bg-[#EEF2FF] text-primary"
            aria-label="Close"
          >
            <X className="size-4" />
          </button>
        </DialogHeader>

        <div className="space-y-4 px-6 py-4">
          <div>
            <Label className="text-[13px] font-medium text-[#344054]">
              Vendor <span className="text-[#D92D20]">*</span>
            </Label>
            <Select
              value={vendorId}
              onValueChange={setVendorId}
            >
              <SelectTrigger className="mt-1.5 h-11 w-full rounded-lg border-[#D0D5DD] bg-white text-[13px] text-[#101828] shadow-none">
                <SelectValue placeholder="Choose vendor" />
              </SelectTrigger>
              <SelectContent>
                {vendors.map((item) => (
                  <SelectItem key={item.id} value={String(item.id)}>
                    {item.name} · {item.code || padCode("VND", item.id)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {vendor ? (
            <>
              <div className="rounded-xl border border-[#EAECF0] bg-white px-4 py-3">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-[13px] font-semibold text-[#101828]">
                    New bank account
                  </p>
                  <span className="inline-flex items-center gap-1 text-[13px] font-medium text-[#027A48]">
                    <Check className="size-3.5" />
                    Validated
                  </span>
                </div>
                <p className="mt-1.5 text-[13px] text-[#667085]">
                  {bankName} ••{accountLast4} · {accountName} · name matches CAC
                </p>
                <p className="mt-1 text-[12px] text-[#98A2B3]">
                  Validated today with a ₦1 test transfer
                </p>
              </div>

              <div className="divide-y divide-[#EAECF0] overflow-hidden rounded-xl border border-[#EAECF0] bg-[#F9FAFB] text-[13px]">
                <Row label="Settlement period" value={period} />
                <Row
                  label="Net amount"
                  value={formatCurrency(netAmount)}
                  valueClass="font-semibold text-[#101828]"
                />
                <Row label="Reference" value="Generated on send" />
              </div>
            </>
          ) : null}

          <div>
            <Label className="text-[13px] font-medium text-[#344054]">
              Reason <span className="text-[#D92D20]">*</span>
            </Label>
            <Textarea
              className="mt-1.5 min-h-[88px] resize-none rounded-xl border-[#D0D5DD] text-[13px] shadow-none"
              placeholder="Why this run is going out now"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
        </div>

        <div className="flex flex-col gap-3 px-6 pt-1 pb-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[12px] leading-4 text-[#98A2B3]">
            {overThreshold
              ? "Logged with your name. Over ₦500,000, so a second Finance approver signs off."
              : vendor
                ? "Logged with your name."
                : ""}
          </p>
          <div className="flex shrink-0 justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              className="h-10 rounded-lg border-[#D0D5DD] px-4 text-[13px] font-medium text-[#344054]"
              onClick={onClose}
            >
              Cancel
            </Button>
            <Button
              type="button"
              className="btn-primary h-10 rounded-lg px-4 text-[13px]"
              disabled={!vendorId || !notes.trim() || settlementActing}
              onClick={() => void handleSubmit()}
            >
              <Send className="size-4" />
              {settlementActing
                ? "Sending…"
                : `Send ${vendor ? formatCurrency(netAmount) : ""}`.trim()}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Row({
  label,
  value,
  valueClass,
}: {
  label: string;
  value: string;
  valueClass?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-3">
      <span className="text-[#667085]">{label}</span>
      <span className={valueClass ?? "text-[#101828]"}>{value}</span>
    </div>
  );
}
