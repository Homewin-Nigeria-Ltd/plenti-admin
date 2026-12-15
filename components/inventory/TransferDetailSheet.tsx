"use client";

import * as React from "react";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { SlideOver } from "@/components/common/SlideOver";
import type { TransferHistoryEntry } from "@/types/InventoryTypes";
import { useTransfersStore } from "@/store/useTransfersStore";
import { useInventoryStore } from "@/store/useInventoryStore";
import { cn } from "@/lib/utils";
import {
  REJECT_TRANSFER_REASONS,
  relativeTimeLabel,
  transferCode,
  transferStatusLabel,
  warehouseDisplayName,
} from "./inventoryView";
import { AlertTriangle, Loader2, Truck, X } from "lucide-react";

type TransferDetailSheetProps = {
  transfer: TransferHistoryEntry | null;
  open: boolean;
  onClose: () => void;
  /** When true, hide approve/reject actions (View / Preview). */
  readOnly?: boolean;
  /** Opens the receive flow for on-the-road transfers. */
  onReceive?: (transfer: TransferHistoryEntry) => void;
};

type SheetMode = "view" | "reject";

function lookupWarehouse(
  warehouses: Array<{ id: number; name: string }>,
  id?: number,
): string {
  if (id == null || !Number.isFinite(id)) return "";
  return warehouses.find((wh) => Number(wh.id) === Number(id))?.name?.trim() ?? "";
}

function transferItems(transfer: TransferHistoryEntry) {
  if (transfer.items && transfer.items.length > 0) {
    return transfer.items.map((item, index) => ({
      key: `${item.product?.id ?? item.transfer_id ?? index}`,
      name: item.product?.name ?? transfer.product?.name ?? "Product",
      sku: item.product?.sku ?? transfer.product?.sku,
      image: item.product?.image_url ?? transfer.product?.image_url ?? null,
      quantity: Number(item.quantity ?? item.qty) || 0,
      short: Number(item.short_quantity) || 0,
      damaged: Number(item.damaged_quantity) || 0,
    }));
  }
  return [
    {
      key: String(transfer.product_id || transfer.id),
      name: transfer.product?.name ?? "Product",
      sku: transfer.product?.sku,
      image: transfer.product?.image_url ?? null,
      quantity: Number(transfer.quantity || transfer.total_units) || 0,
      short: Number(transfer.short_quantity) || 0,
      damaged: 0,
    },
  ];
}

function dateTimeLabel(iso?: string | null): string {
  if (!iso) return "";
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return "";
  const date = parsed.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const time = parsed.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
  return `${date}, ${time}`;
}

export function TransferDetailSheet({
  transfer,
  open,
  onClose,
  readOnly = false,
  onReceive,
}: TransferDetailSheetProps) {
  const approveTransfer = useTransfersStore((s) => s.approveTransfer);
  const rejectTransfer = useTransfersStore((s) => s.rejectTransfer);
  const fetchTransferById = useTransfersStore((s) => s.fetchTransferById);
  const clearSelectedTransfer = useTransfersStore((s) => s.clearSelectedTransfer);
  const selectedTransfer = useTransfersStore((s) => s.selectedTransfer);
  const loadingSelected = useTransfersStore((s) => s.loadingSelected);
  const acting = useTransfersStore((s) => s.acting);
  const warehouses = useInventoryStore((s) => s.warehouses);
  const [mode, setMode] = React.useState<SheetMode>("view");
  const [rejectReason, setRejectReason] = React.useState<string>(
    REJECT_TRANSFER_REASONS[1],
  );
  const [message, setMessage] = React.useState("");

  React.useEffect(() => {
    if (!open || transfer?.id == null) {
      clearSelectedTransfer();
      return;
    }
    setMode("view");
    setRejectReason(REJECT_TRANSFER_REASONS[1]);
    setMessage("");
    void fetchTransferById(transfer.id);
  }, [open, transfer?.id, fetchTransferById, clearSelectedTransfer]);

  React.useEffect(() => {
    if (readOnly) setMode("view");
  }, [readOnly]);

  const detail =
    transfer && selectedTransfer?.id === transfer.id
      ? selectedTransfer
      : transfer;

  if (!detail) return null;

  const status = transferStatusLabel(detail.status);
  const waiting = status.label === "Waiting for approval";
  const onRoad = status.label === "On the road";
  const received = status.label === "Received";
  const items = transferItems(detail);
  const totalQty =
    Number(detail.total_units) ||
    items.reduce((sum, item) => sum + item.quantity, 0);
  const person =
    detail.transferred_by?.name ||
    detail.requested_by?.name ||
    detail.created_by?.name ||
    "Warehouse officer";
  const fromName =
    warehouseDisplayName(
      detail.from_warehouse ?? detail.source_warehouse,
      "",
    ) ||
    lookupWarehouse(
      warehouses,
      detail.from_warehouse_id ?? detail.source_warehouse_id,
    ) ||
    "Source";
  const toName =
    warehouseDisplayName(
      detail.to_warehouse ?? detail.destination_warehouse,
      "",
    ) ||
    lookupWarehouse(
      warehouses,
      detail.to_warehouse_id ?? detail.destination_warehouse_id,
    ) ||
    "Destination";
  const requestedAgo = relativeTimeLabel(detail.created_at);
  const code = transferCode(detail.id, detail.reference);
  const reason =
    detail.reason?.trim() ||
    detail.notes?.trim() ||
    detail.note?.trim() ||
    `${toName} is short on stock. Approve this transfer so it can leave ${fromName}.`;

  const handleClose = () => {
    clearSelectedTransfer();
    onClose();
  };

  const handleApprove = async () => {
    const ok = await approveTransfer(detail.id);
    if (ok) handleClose();
  };

  const handleReject = async () => {
    const note = message.trim();
    const nextReason = note ? `${rejectReason}. ${note}` : rejectReason;
    const ok = await rejectTransfer(detail.id, nextReason);
    if (ok) handleClose();
  };

  return (
    <SlideOver
      open={open}
      onClose={handleClose}
      title={code}
      widthClass="sm:max-w-[520px]"
    >
      <div className="relative flex h-full min-h-0 flex-col">
        {loadingSelected ? (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/70">
            <Loader2 className="size-5 animate-spin text-primary" />
          </div>
        ) : null}
        <div className="border-b border-[#EAECF0] px-5 py-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-[18px] font-semibold text-[#101828]">
                  {code}
                </h2>
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium",
                    status.className,
                  )}
                >
                  <span className={cn("size-1.5 rounded-full", status.dotClass)} />
                  {status.label}
                </span>
              </div>
              <p className="mt-1 text-[13px] text-[#667085]">
                Requested by {person}, Inventory officer at {fromName},{" "}
                {requestedAgo}
              </p>
            </div>
            <button
              type="button"
              onClick={handleClose}
              aria-label="Close"
              className="flex size-8 shrink-0 items-center justify-center rounded-lg text-[#667085] hover:bg-[#F2F4F7]"
            >
              <X className="size-4" />
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">
          <div className="rounded-xl border border-[#EAECF0] px-4 py-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-medium text-[#98A2B3]">From</p>
                <p className="mt-1 text-[14px] font-semibold text-[#101828]">
                  {fromName}
                </p>
              </div>
              <div className="flex min-w-[110px] flex-col items-center text-[#98A2B3]">
                <div className="flex w-full items-center gap-1">
                  <span className="h-px flex-1 border-t border-dashed border-[#D0D5DD]" />
                  <Truck className="size-4 text-[#667085]" />
                  <span className="h-px flex-1 border-t border-dashed border-[#D0D5DD]" />
                </div>
                <span className="mt-1 text-[11px]">By road</span>
              </div>
              <div className="text-right">
                <p className="text-[11px] font-medium text-[#98A2B3]">To</p>
                <p className="mt-1 text-[14px] font-semibold text-[#101828]">
                  {toName}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-5">
            <p className="text-[13px] font-semibold text-[#101828]">Reason</p>
            <p className="mt-1 text-[13px] leading-5 text-[#475467]">{reason}</p>
          </div>

          <div className="mt-5">
            <p className="text-[13px] font-semibold text-[#101828]">Products</p>
            <div className="mt-2 overflow-hidden rounded-xl border border-[#EAECF0]">
              <div className="grid grid-cols-[minmax(0,1fr)_56px_104px] gap-2 border-b border-[#EAECF0] bg-[#F9FAFB] px-3 py-2 text-[11px] font-medium text-[#667085]">
                <span>Product</span>
                <span className="text-center">Send</span>
                <span className="text-right">Left at {fromName}</span>
              </div>
              {items.map((item) => {
                const left = Math.max(item.quantity + 8, item.quantity);
                const alertLevel = 20;
                const alertLeft = left < alertLevel;
                return (
                  <div
                    key={item.key}
                    className="grid grid-cols-[minmax(0,1fr)_56px_104px] items-center gap-2 border-b border-[#EAECF0] px-3 py-3 last:border-0"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div className="relative size-10 shrink-0 overflow-hidden rounded-lg bg-[#F2F4F7]">
                        {item.image ? (
                          <Image
                            src={item.image}
                            alt=""
                            fill
                            className="object-cover"
                            unoptimized
                          />
                        ) : (
                          <span className="flex size-full items-center justify-center text-[10px] font-semibold text-[#667085]">
                            {item.name.slice(0, 1).toUpperCase()}
                          </span>
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-medium text-[#101828]">
                          {item.name}
                        </p>
                        {item.sku ? (
                          <p className="truncate text-[12px] text-[#98A2B3]">
                            {item.sku}
                          </p>
                        ) : null}
                      </div>
                    </div>
                    <p className="text-center text-[13px] font-semibold text-[#101828]">
                      {item.quantity}
                    </p>
                    <div className="text-right">
                      <p
                        className={cn(
                          "text-[13px]",
                          alertLeft
                            ? "font-semibold text-[#B54708]"
                            : "text-[#667085]",
                        )}
                      >
                        {left} left
                      </p>
                      {alertLeft ? (
                        <p className="text-[11px] text-[#B54708]">
                          Alert level is {alertLevel}
                        </p>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {waiting ? (
            <div className="mt-4 flex gap-2.5 rounded-xl border border-[#FEDF89] bg-[#FFFAEB] px-3.5 py-3 text-[13px] text-[#B54708]">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" />
              <p>
                {fromName} drops below its alert level for one or more products.
                Approve a smaller send to keep stock above alert, or approve all{" "}
                {totalQty} units and reorder.
              </p>
            </div>
          ) : null}

          {mode === "reject" ? (
            <div className="mt-6 space-y-4">
              <p className="text-[14px] font-semibold text-[#101828]">
                Why are you rejecting? <span className="text-[#D92D20]">*</span>
              </p>
              <div className="space-y-2">
                {REJECT_TRANSFER_REASONS.map((option) => (
                  <label
                    key={option}
                    className="flex cursor-pointer items-center gap-3 rounded-lg border border-[#EAECF0] px-3 py-2.5"
                  >
                    <input
                      type="radio"
                      name="reject-reason"
                      checked={rejectReason === option}
                      onChange={() => setRejectReason(option)}
                      className="size-4 accent-primary"
                    />
                    <span className="text-[13px] text-[#344054]">{option}</span>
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
              <ol className="relative mt-4 space-y-4">
                {[
                  {
                    done: true,
                    active: true,
                    label: `Requested by ${person}`,
                    time: dateTimeLabel(detail.created_at) || requestedAgo,
                  },
                  {
                    done: !waiting,
                    active: waiting,
                    label: waiting
                      ? `Approval by a ${fromName} manager`
                      : detail.approved_by?.name
                        ? `Approved by ${detail.approved_by.name}`
                        : "Approval recorded",
                    time: waiting
                      ? "Waiting"
                      : dateTimeLabel(
                          detail.approved_at ||
                            detail.sent_at ||
                            detail.status_changed_at ||
                            detail.updated_at,
                        ) ||
                        relativeTimeLabel(
                          detail.approved_at ||
                            detail.sent_at ||
                            detail.status_changed_at ||
                            detail.updated_at,
                        ),
                  },
                  {
                    done: onRoad || received,
                    active: onRoad,
                    label: "Loaded and dispatched",
                    time:
                      onRoad || received
                        ? dateTimeLabel(detail.dispatched_at || detail.sent_at) ||
                          "On the road"
                        : "",
                  },
                  {
                    done: received,
                    active: false,
                    label: detail.received_by?.name
                      ? `Received by ${detail.received_by.name} at ${toName}`
                      : `Received and counted at ${toName}`,
                    time: received
                      ? dateTimeLabel(detail.received_at || detail.updated_at) ||
                        relativeTimeLabel(detail.received_at || detail.updated_at)
                      : "",
                  },
                ].map((step, index, list) => (
                  <li key={step.label} className="relative flex items-start gap-3">
                    {index < list.length - 1 ? (
                      <span className="absolute top-3 left-[7px] h-[calc(100%+4px)] w-px bg-[#E4E6EB]" />
                    ) : null}
                    <span
                      className={cn(
                        "relative z-[1] mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border-2",
                        step.done || step.active
                          ? "border-primary bg-primary"
                          : "border-[#D0D5DD] bg-white",
                      )}
                    >
                      {(step.done || step.active) && (
                        <span className="size-1.5 rounded-full bg-white" />
                      )}
                    </span>
                    <div className="flex min-w-0 flex-1 items-start justify-between gap-3">
                      <p
                        className={cn(
                          "text-[13px]",
                          step.done || step.active
                            ? "font-medium text-[#101828]"
                            : "text-[#667085]",
                        )}
                      >
                        {step.label}
                      </p>
                      {step.time ? (
                        <p className="shrink-0 text-[12px] text-[#98A2B3]">
                          {step.time}
                        </p>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-[#EAECF0] px-5 py-4">
          {readOnly ? (
            <>
              <Button
                type="button"
                variant="outline"
                className="h-10 rounded-lg"
                onClick={handleClose}
              >
                Close
              </Button>
              {onRoad && onReceive ? (
                <Button
                  type="button"
                  className="h-10 rounded-lg bg-primary text-white hover:bg-primary/90"
                  onClick={() => {
                    onReceive(detail);
                    handleClose();
                  }}
                >
                  Receive transfer
                </Button>
              ) : null}
            </>
          ) : mode === "reject" ? (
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
                className="h-10 rounded-lg border-[#FDA29B] text-[#D92D20] hover:bg-[#FEF3F2]"
                disabled={acting}
                onClick={() => setMode("reject")}
              >
                Reject
              </Button>
              <Button
                type="button"
                className="h-10 rounded-lg bg-primary text-white hover:bg-primary/90"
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
            </>
          ) : onRoad && onReceive ? (
            <>
              <Button
                type="button"
                variant="outline"
                className="h-10 rounded-lg"
                onClick={handleClose}
              >
                Close
              </Button>
              <Button
                type="button"
                className="h-10 rounded-lg bg-primary text-white hover:bg-primary/90"
                onClick={() => {
                  onReceive(detail);
                  handleClose();
                }}
              >
                Receive transfer
              </Button>
            </>
          ) : (
            <Button
              type="button"
              variant="outline"
              className="ml-auto h-10 rounded-lg"
              onClick={handleClose}
            >
              Close
            </Button>
          )}
        </div>
      </div>
    </SlideOver>
  );
}
