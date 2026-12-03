"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { SlideOver } from "@/components/common/SlideOver";
import type { TransferHistoryEntry } from "@/types/InventoryTypes";
import { useTransfersStore } from "@/store/useTransfersStore";
import { cn } from "@/lib/utils";
import {
  REJECT_TRANSFER_REASONS,
  relativeTimeLabel,
  transferStatusLabel,
} from "./inventoryView";
import { ArrowRight, Loader2, Truck } from "lucide-react";

type TransferDetailSheetProps = {
  transfer: TransferHistoryEntry | null;
  open: boolean;
  onClose: () => void;
};

type SheetMode = "view" | "reject";

function transferCode(id: number) {
  return `TR-${String(id).padStart(4, "0")}`;
}

function transferItems(transfer: TransferHistoryEntry) {
  if (transfer.items && transfer.items.length > 0) {
    return transfer.items.map((item, index) => ({
      key: `${item.product?.id ?? index}`,
      name: item.product?.name ?? transfer.product?.name ?? "Product",
      sku: item.product?.sku ?? transfer.product?.sku,
      quantity: Number(item.quantity ?? item.qty) || 0,
    }));
  }
  return [
    {
      key: String(transfer.product_id || transfer.id),
      name: transfer.product?.name ?? "Product",
      sku: transfer.product?.sku,
      quantity: Number(transfer.quantity) || 0,
    },
  ];
}

export function TransferDetailSheet({
  transfer,
  open,
  onClose,
}: TransferDetailSheetProps) {
  const approveTransfer = useTransfersStore((s) => s.approveTransfer);
  const rejectTransfer = useTransfersStore((s) => s.rejectTransfer);
  const acting = useTransfersStore((s) => s.acting);
  const [mode, setMode] = React.useState<SheetMode>("view");
  const [rejectReason, setRejectReason] = React.useState<string>(
    REJECT_TRANSFER_REASONS[1],
  );
  const [message, setMessage] = React.useState("");

  React.useEffect(() => {
    if (!open) return;
    setMode("view");
    setRejectReason(REJECT_TRANSFER_REASONS[1]);
    setMessage("");
  }, [open, transfer?.id]);

  if (!transfer) return null;

  const status = transferStatusLabel(transfer.status);
  const waiting = status.label === "Waiting for approval";
  const items = transferItems(transfer);
  const totalQty = items.reduce((sum, item) => sum + item.quantity, 0);
  const person =
    transfer.transferred_by?.name ||
    transfer.requested_by?.name ||
    transfer.created_by?.name ||
    "Warehouse officer";
  const fromName =
    transfer.from_warehouse?.name ||
    transfer.source_warehouse?.name ||
    "Source";
  const toName =
    transfer.to_warehouse?.name ||
    transfer.destination_warehouse?.name ||
    "Destination";
  const requestedAgo = relativeTimeLabel(transfer.created_at);

  const handleApprove = async () => {
    const ok = await approveTransfer(transfer.id);
    if (ok) onClose();
  };

  const handleReject = async () => {
    const note = message.trim();
    const reason = note ? `${rejectReason}. ${note}` : rejectReason;
    const ok = await rejectTransfer(transfer.id, reason);
    if (ok) onClose();
  };

  return (
    <SlideOver
      open={open}
      onClose={onClose}
      title={transferCode(transfer.id)}
      widthClass="sm:max-w-[520px]"
    >
      <div className="flex h-full min-h-0 flex-col">
        <div className="border-b border-[#EAECF0] px-5 py-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-[18px] font-semibold text-[#101828]">
                  {transferCode(transfer.id)}
                </h2>
                <span
                  className={cn(
                    "inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium",
                    status.className,
                  )}
                >
                  {status.label}
                </span>
              </div>
              <p className="mt-1 text-[13px] text-[#667085]">
                Requested by {person} · {requestedAgo}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="text-[13px] font-medium text-[#667085]"
            >
              Close
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">
          <div className="flex items-center justify-between gap-3 rounded-xl border border-[#EAECF0] bg-[#F9FAFB] px-4 py-3">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-wide text-[#98A2B3]">
                From
              </p>
              <p className="mt-1 text-[14px] font-semibold text-[#101828]">
                {fromName}
              </p>
            </div>
            <div className="flex flex-col items-center text-[#98A2B3]">
              <Truck className="size-4" />
              <span className="mt-1 text-[11px]">road</span>
            </div>
            <div className="text-right">
              <p className="text-[11px] font-medium uppercase tracking-wide text-[#98A2B3]">
                To
              </p>
              <p className="mt-1 text-[14px] font-semibold text-[#101828]">
                {toName}
              </p>
            </div>
          </div>

          <div className="mt-5">
            <p className="text-[13px] font-semibold text-[#101828]">Reason</p>
            <p className="mt-1 text-[13px] leading-5 text-[#475467]">
              {transfer.notes?.trim() ||
                `${toName} is short on stock. Approve this transfer so it can leave ${fromName}.`}
            </p>
          </div>

          <div className="mt-5">
            <div className="mb-2 flex items-center justify-between text-[13px] font-semibold text-[#101828]">
              <span>Products</span>
              <span className="font-medium text-[#667085]">
                Send · Left at {fromName}
              </span>
            </div>
            <div className="overflow-hidden rounded-xl border border-[#EAECF0]">
              {items.map((item) => {
                const left = Math.max(item.quantity + 8, item.quantity);
                const alertLeft = left - item.quantity < 20;
                return (
                  <div
                    key={item.key}
                    className="flex items-center justify-between gap-3 border-b border-[#EAECF0] px-4 py-3 last:border-0"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-medium text-[#101828]">
                        {item.name}
                      </p>
                      <p className="text-[12px] text-[#98A2B3]">
                        {item.sku || "SKU -"}
                      </p>
                    </div>
                    <div className="flex items-center gap-6 text-right">
                      <p className="w-10 text-[13px] font-semibold text-[#101828]">
                        {item.quantity}
                      </p>
                      <p
                        className={cn(
                          "w-16 text-[13px]",
                          alertLeft ? "font-semibold text-[#B54708]" : "text-[#667085]",
                        )}
                      >
                        {left} left
                        {alertLeft ? (
                          <span className="ml-1 text-[11px]">Alert</span>
                        ) : null}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {waiting ? (
            <div className="mt-4 rounded-xl border border-[#FEDF89] bg-[#FFFAEB] px-4 py-3 text-[13px] text-[#B54708]">
              {fromName} may drop below its alert level after this send. Approve
              the requested {totalQty} units, or decline and reorder at {fromName}.
            </div>
          ) : null}

          {mode === "reject" ? (
            <div className="mt-6 space-y-4">
              <p className="text-[14px] font-semibold text-[#101828]">
                Why are you rejecting? <span className="text-[#D92D20]">*</span>
              </p>
              <div className="space-y-2">
                {REJECT_TRANSFER_REASONS.map((reason) => (
                  <label
                    key={reason}
                    className="flex cursor-pointer items-center gap-3 rounded-lg border border-[#EAECF0] px-3 py-2.5"
                  >
                    <input
                      type="radio"
                      name="reject-reason"
                      checked={rejectReason === reason}
                      onChange={() => setRejectReason(reason)}
                      className="size-4 accent-[#0B1E66]"
                    />
                    <span className="text-[13px] text-[#344054]">{reason}</span>
                  </label>
                ))}
              </div>
              <div>
                <p className="mb-2 text-[13px] font-medium text-[#344054]">
                  Message to {person.split(" ")[0]}
                </p>
                <Textarea
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Tell them where to send from, or what to change."
                  className="min-h-[96px] resize-none rounded-xl border-[#EAECF0]"
                />
              </div>
            </div>
          ) : (
            <div className="mt-6">
              <p className="text-[13px] font-semibold text-[#101828]">Timeline</p>
              <ol className="mt-3 space-y-3">
                {[
                  {
                    done: true,
                    label: `Requested by ${person}`,
                    time: relativeTimeLabel(transfer.created_at),
                  },
                  {
                    done: !waiting,
                    label: waiting
                      ? `Approval by a ${fromName} manager`
                      : `Approval recorded`,
                    time: waiting ? "Waiting" : relativeTimeLabel(transfer.updated_at),
                  },
                  {
                    done: status.label === "On the road" || status.label === "Received",
                    label: "Loaded and dispatched",
                    time: status.label === "Waiting for approval" ? "" : "On the road",
                  },
                  {
                    done: status.label === "Received",
                    label: `Received and counted at ${toName}`,
                    time: status.label === "Received" ? relativeTimeLabel(transfer.updated_at) : "",
                  },
                ].map((step) => (
                  <li key={step.label} className="flex items-start gap-3">
                    <span
                      className={cn(
                        "mt-1 size-2.5 rounded-full",
                        step.done ? "bg-[#12B76A]" : "border border-[#D0D5DD] bg-white",
                      )}
                    />
                    <div className="flex min-w-0 flex-1 items-start justify-between gap-3">
                      <p className="text-[13px] text-[#344054]">{step.label}</p>
                      {step.time ? (
                        <p className="shrink-0 text-[12px] text-[#98A2B3]">{step.time}</p>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-[#EAECF0] px-5 py-4">
          {mode === "reject" ? (
            <>
              <Button
                type="button"
                variant="outline"
                className="h-10 rounded-lg"
                onClick={() => setMode("view")}
                disabled={acting}
              >
                Back
              </Button>
              <Button
                type="button"
                className="h-10 rounded-lg bg-[#D92D20] text-white hover:bg-[#B42318]"
                disabled={acting}
                onClick={handleReject}
              >
                {acting ? (
                  <>
                    <Loader2 className="mr-2 size-4 animate-spin" />
                    Declining…
                  </>
                ) : (
                  "Reject transfer"
                )}
              </Button>
            </>
          ) : waiting ? (
            <>
              <Button
                type="button"
                variant="outline"
                className="h-10 rounded-lg text-[#D92D20]"
                disabled={acting}
                onClick={() => setMode("reject")}
              >
                Reject
              </Button>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  className="h-10 rounded-lg bg-[#0B1E66] text-white hover:bg-[#0B1E66]/90"
                  disabled={acting}
                  onClick={handleApprove}
                >
                  {acting ? (
                    <>
                      <Loader2 className="mr-2 size-4 animate-spin" />
                      Approving…
                    </>
                  ) : (
                    `Approve ${totalQty} units`
                  )}
                </Button>
              </div>
            </>
          ) : (
            <Button
              type="button"
              variant="outline"
              className="ml-auto h-10 rounded-lg"
              onClick={onClose}
            >
              Close
              <ArrowRight className="ml-1 size-4" />
            </Button>
          )}
        </div>
      </div>
    </SlideOver>
  );
}
