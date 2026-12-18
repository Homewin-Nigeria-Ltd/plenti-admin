"use client";

import * as React from "react";
import Image from "next/image";
import { Camera, Loader2, Package, X } from "lucide-react";
import { toast } from "sonner";
import type { TransferHistoryEntry } from "@/types/InventoryTypes";
import { useTransfersStore } from "@/store/useTransfersStore";
import { useInventoryStore } from "@/store/useInventoryStore";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { uploadImage } from "@/lib/upload";
import {
  transferCode,
  transferStatusLabel,
  warehouseDisplayName,
} from "./inventoryView";

type ReceiveTransferModalProps = {
  transfer: TransferHistoryEntry | null;
  open: boolean;
  onClose: () => void;
};

type ReceiveLine = {
  key: string;
  lineId: number;
  name: string;
  image: string | null;
  sent: number;
  received: number;
  damaged: number;
};

function lookupWarehouse(
  warehouses: Array<{ id: number; name: string }>,
  id?: number,
): string {
  if (id == null || !Number.isFinite(id)) return "";
  return warehouses.find((wh) => Number(wh.id) === Number(id))?.name?.trim() ?? "";
}

function leftLabel(iso?: string | null): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const then = new Date(date);
  then.setHours(0, 0, 0, 0);
  const day =
    start.getTime() === then.getTime()
      ? "Today"
      : date.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  const time = date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
  return `${day}, ${time}`;
}

function toLines(transfer: TransferHistoryEntry): ReceiveLine[] {
  if (transfer.items && transfer.items.length > 0) {
    return transfer.items.map((item, index) => {
      const sent = Number(item.quantity ?? item.qty) || 0;
      const lineId = Number(item.transfer_id) || transfer.id;
      return {
        key: `${lineId}-${item.product?.id ?? index}`,
        lineId,
        name: item.product?.name ?? transfer.product?.name ?? "Product",
        image: item.product?.image_url ?? transfer.product?.image_url ?? null,
        sent,
        received: sent,
        damaged: 0,
      };
    });
  }
  const sent = Number(transfer.total_units ?? transfer.quantity) || 0;
  return [
    {
      key: String(transfer.id),
      lineId: transfer.id,
      name: transfer.product?.name ?? "Product",
      image: transfer.product?.image_url ?? null,
      sent,
      received: sent,
      damaged: 0,
    },
  ];
}

export function ReceiveTransferModal({
  transfer,
  open,
  onClose,
}: ReceiveTransferModalProps) {
  const receiveTransfer = useTransfersStore((s) => s.receiveTransfer);
  const fetchTransferById = useTransfersStore((s) => s.fetchTransferById);
  const selectedTransfer = useTransfersStore((s) => s.selectedTransfer);
  const loadingSelected = useTransfersStore((s) => s.loadingSelected);
  const acting = useTransfersStore((s) => s.acting);
  const warehouses = useInventoryStore((s) => s.warehouses);

  const [lines, setLines] = React.useState<ReceiveLine[]>([]);
  const [note, setNote] = React.useState("");
  const [notifyRequester, setNotifyRequester] = React.useState(true);
  const [photoUrl, setPhotoUrl] = React.useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = React.useState(false);
  const fileRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (!open || transfer?.id == null) return;
    void fetchTransferById(transfer.id);
  }, [open, transfer?.id, fetchTransferById]);

  const detail =
    transfer && selectedTransfer?.id === transfer.id
      ? selectedTransfer
      : transfer;

  React.useEffect(() => {
    if (!open || !detail) return;
    setLines(toLines(detail));
    setNote("");
    setNotifyRequester(true);
    setPhotoUrl(null);
  }, [open, detail]);

  if (!transfer || !detail) return null;

  const code = transferCode(detail.id, detail.reference);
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
  const requester =
    detail.requested_by?.name ||
    detail.transferred_by?.name ||
    detail.created_by?.name ||
    "warehouse officer";
  const driver =
    detail.transferred_by?.name ||
    detail.requested_by?.name ||
    detail.created_by?.name ||
    null;
  const vehicleRaw = detail.vehicle?.trim() || "";
  const vehicle =
    vehicleRaw && driver
      ? `${vehicleRaw} · ${driver}`
      : vehicleRaw || driver || "—";
  const leftAt = leftLabel(
    detail.sent_at || detail.dispatched_at || detail.status_changed_at,
  );

  const totalReceived = lines.reduce((sum, line) => sum + line.received, 0);
  const hasIssue = lines.some(
    (line) => line.received !== line.sent || line.damaged > 0,
  );

  const updateLine = (key: string, patch: Partial<ReceiveLine>) => {
    setLines((prev) =>
      prev.map((line) => {
        if (line.key !== key) return line;
        const next = { ...line, ...patch };
        next.received = Math.max(0, Math.min(next.sent, Math.floor(next.received) || 0));
        next.damaged = Math.max(
          0,
          Math.min(next.received, Math.floor(next.damaged) || 0),
        );
        return next;
      }),
    );
  };

  const handlePhoto = async (file: File | null) => {
    if (!file) return;
    setUploadingPhoto(true);
    const result = await uploadImage(file, "transfers");
    setUploadingPhoto(false);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    setPhotoUrl(result.url);
  };

  const handleConfirm = async () => {
    if (hasIssue && !note.trim()) {
      toast.error("Add a note about what happened");
      return;
    }

    const noteParts = [
      note.trim() || null,
      photoUrl ? `Photo: ${photoUrl}` : null,
      hasIssue && notifyRequester
        ? `Notify ${requester} at ${fromName}`
        : null,
    ].filter(Boolean);

    const ok = await receiveTransfer(detail.id, {
      items: lines.map((line) => ({
        transfer_id: line.lineId,
        received_quantity: line.received,
        damaged_quantity: line.damaged,
      })),
      note: noteParts.length > 0 ? noteParts.join(" · ") : undefined,
    });
    if (ok) onClose();
  };

  const productWord =
    lines.length === 1
      ? lines[0]?.name.split(/\s+/).pop()?.replace(/[^a-zA-Z]/g, "") || "units"
      : "units";
  const productLabel =
    totalReceived === 1
      ? productWord.replace(/s$/i, "") || "unit"
      : /s$/i.test(productWord)
        ? productWord
        : `${productWord}s`;

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="flex max-h-[92vh] w-[95vw] max-w-[640px] flex-col gap-0 overflow-hidden rounded-2xl border-[#E4E6EB] p-0 sm:max-w-[640px]"
      >
        <DialogHeader className="relative border-b border-[#EAECF0] px-5 py-5 sm:px-6">
          <DialogTitle className="pr-10 text-[18px] font-semibold text-[#101828]">
            Receive {code} at {toName}
          </DialogTitle>
          <DialogDescription className="text-[13px] text-[#667085]">
            Count what came off the truck. Anything short or damaged goes to the
            Audit Log.
          </DialogDescription>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute top-5 right-5 flex size-8 items-center justify-center rounded-lg text-[#667085] hover:bg-[#F2F4F7]"
          >
            <X className="size-4" />
          </button>
        </DialogHeader>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
          <div className="grid grid-cols-3 gap-3 rounded-xl bg-[#F9FAFB] px-4 py-3 text-[13px]">
            <div>
              <p className="text-[11px] text-[#98A2B3]">From</p>
              <p className="mt-0.5 font-medium text-[#101828]">{fromName}</p>
            </div>
            <div>
              <p className="text-[11px] text-[#98A2B3]">Truck</p>
              <p className="mt-0.5 font-medium text-[#101828]">{vehicle}</p>
            </div>
            <div>
              <p className="text-[11px] text-[#98A2B3]">Left</p>
              <p className="mt-0.5 font-medium text-[#101828]">{leftAt}</p>
            </div>
          </div>

          {loadingSelected && lines.length === 0 ? (
            <div className="flex items-center justify-center gap-2 py-10 text-[13px] text-[#667085]">
              <Loader2 className="size-4 animate-spin" />
              Loading transfer…
            </div>
          ) : null}

          <div className="overflow-hidden rounded-xl border border-[#EAECF0]">
            <div className="grid grid-cols-[minmax(0,1.4fr)_64px_88px_120px] gap-2 border-b border-[#EAECF0] bg-[#F9FAFB] px-3 py-2 text-[11px] font-medium text-[#667085]">
              <span>Product</span>
              <span className="text-center">Sent</span>
              <span className="text-center">Received</span>
              <span>Condition</span>
            </div>
            {lines.map((line) => {
              const short = Math.max(0, line.sent - line.received);
              const issue = short > 0 || line.damaged > 0;
              return (
                <div
                  key={line.key}
                  className={cn(
                    "grid grid-cols-[minmax(0,1.4fr)_64px_88px_120px] items-center gap-2 border-b border-[#EAECF0] px-3 py-3 last:border-0",
                    issue && "bg-[#FFFAEB]",
                  )}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div className="relative size-10 shrink-0 overflow-hidden rounded-lg bg-[#F2F4F7]">
                      {line.image ? (
                        <Image
                          src={line.image}
                          alt=""
                          fill
                          className="object-cover"
                          unoptimized
                        />
                      ) : (
                        <span className="flex size-full items-center justify-center text-[#98A2B3]">
                          <Package className="size-4" />
                        </span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-medium text-[#101828]">
                        {line.name}
                      </p>
                      {short > 0 ? (
                        <p className="text-[12px] font-medium text-[#B42318]">
                          {short} short
                        </p>
                      ) : null}
                    </div>
                  </div>
                  <p className="text-center text-[13px] text-[#344054]">
                    {line.sent}
                  </p>
                  <Input
                    type="number"
                    min={0}
                    max={line.sent}
                    value={line.received}
                    onChange={(e) =>
                      updateLine(line.key, {
                        received: Number(e.target.value),
                      })
                    }
                    className="h-9 rounded-lg border-[#E4E6EB] text-center text-[13px]"
                  />
                  <Select
                    value={String(line.damaged)}
                    onValueChange={(value) =>
                      updateLine(line.key, { damaged: Number(value) })
                    }
                  >
                    <SelectTrigger className="h-9 rounded-lg border-[#E4E6EB] text-[13px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="0">All good</SelectItem>
                      {Array.from({ length: line.sent }, (_, i) => i + 1).map(
                        (count) => (
                          <SelectItem key={count} value={String(count)}>
                            {count} damaged
                          </SelectItem>
                        ),
                      )}
                    </SelectContent>
                  </Select>
                </div>
              );
            })}
          </div>

          {hasIssue ? (
            <div className="space-y-3">
              <div>
                <p className="text-[13px] font-medium text-[#344054]">
                  What happened? <span className="text-[#D92D20]">*</span>
                </p>
                <Textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Describe the short or damaged units"
                  className="mt-2 min-h-[96px] resize-none rounded-xl border-[#E4E6EB] text-[13px]"
                />
              </div>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => void handlePhoto(e.target.files?.[0] ?? null)}
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={uploadingPhoto}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-[#D0D5DD] px-4 py-3 text-[13px] font-medium text-[#667085] hover:border-primary hover:text-primary"
              >
                {uploadingPhoto ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Camera className="size-4" />
                )}
                {photoUrl
                  ? "Photo added — tap to replace"
                  : "Add a photo of the damage — optional"}
              </button>
              <label className="flex items-center gap-2 text-[13px] text-[#344054]">
                <Checkbox
                  checked={notifyRequester}
                  onCheckedChange={(checked) =>
                    setNotifyRequester(checked === true)
                  }
                />
                Notify {requester} at {fromName}
              </label>
            </div>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EAECF0] px-5 py-4 sm:px-6">
          <p className="text-[12px] text-[#667085]">
            {totalReceived} {productLabel} will be added to {toName} right away
          </p>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              className="h-10 rounded-lg"
              onClick={onClose}
              disabled={acting}
            >
              Cancel
            </Button>
            <Button
              type="button"
              className="h-10 rounded-lg bg-primary text-white hover:bg-primary/90"
              disabled={
                acting ||
                lines.length === 0 ||
                transferStatusLabel(detail.status).label !== "On the road"
              }
              onClick={() => void handleConfirm()}
            >
              {acting ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Confirming…
                </>
              ) : (
                `Confirm ${totalReceived} received`
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
