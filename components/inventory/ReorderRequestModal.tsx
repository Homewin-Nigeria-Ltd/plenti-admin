"use client";

import * as React from "react";
import { CalendarDays, MapPin, Send, X } from "lucide-react";
import { toast } from "sonner";
import api from "@/lib/api";
import { INVENTORY_API } from "@/data/inventory";
import type {
  CreateReorderRequestResponse,
  RestockRecommendationItem,
} from "@/types/InventoryTypes";
import { useInventoryStore } from "@/store/useInventoryStore";
import { useSuppliersStore } from "@/store/useSuppliersStore";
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
import { naira } from "./inventoryView";

export type ReorderLineDraft = {
  key: string;
  product_id: number;
  product_name: string;
  supplier: string;
  supplier_id: number | null;
  supplier_contact: string | null;
  supplier_phone: string | null;
  warehouse_id: number | null;
  warehouse_name: string;
  unit_price: number;
  quantity: number;
  lead_days: number;
};

type ReorderRequestModalProps = {
  open: boolean;
  onClose: () => void;
  items: RestockRecommendationItem[];
  onSuccess?: () => void;
};

function expectedLabel(leadDays: number): string {
  const date = new Date();
  date.setDate(date.getDate() + Math.max(1, leadDays));
  return date.toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

function neededByIso(leadDays: number): string {
  const date = new Date();
  date.setDate(date.getDate() + Math.max(1, leadDays));
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function getApiErrorMessage(err: unknown): string | null {
  if (typeof err !== "object" || err === null) return null;
  const response = (err as { response?: { data?: unknown } }).response;
  const data = response?.data;
  if (typeof data !== "object" || data === null) return null;
  const message = (data as { message?: unknown }).message;
  if (typeof message === "string" && message.trim()) return message;
  const nested = (data as { data?: unknown }).data;
  if (typeof nested === "object" && nested !== null) {
    const first = Object.values(nested as Record<string, unknown>)[0];
    if (Array.isArray(first) && typeof first[0] === "string") return first[0];
  }
  return null;
}

function toDraft(
  item: RestockRecommendationItem,
  resolveSupplierId: (name: string) => number | null,
  resolveWarehouseId: (name: string | null | undefined) => number | null,
): ReorderLineDraft {
  const qty = Math.max(1, Number(item.recommended_restock_quantity) || 1);
  const unit =
    typeof item.unit_price === "number" && Number.isFinite(item.unit_price)
      ? item.unit_price
      : item.potential_revenue_loss > 0 && qty > 0
        ? Math.round(item.potential_revenue_loss / qty)
        : 0;
  const supplierName = item.supplier?.trim() || "Unknown supplier";
  return {
    key: `${item.product_id}-${item.warehouse_id ?? item.warehouse_name ?? "any"}-${supplierName}`,
    product_id: item.product_id,
    product_name: item.product_name,
    supplier: supplierName,
    supplier_id:
      item.supplier_id != null && item.supplier_id > 0
        ? item.supplier_id
        : resolveSupplierId(supplierName),
    supplier_contact: item.supplier_contact ?? null,
    supplier_phone: item.supplier_phone ?? null,
    warehouse_id:
      item.warehouse_id != null && item.warehouse_id > 0
        ? item.warehouse_id
        : resolveWarehouseId(item.warehouse_name),
    warehouse_name: item.warehouse_name?.trim() || "Warehouse",
    unit_price: unit,
    quantity: qty,
    lead_days: Math.max(1, Number(item.supplier_lead_days) || 2),
  };
}

export function ReorderRequestModal({
  open,
  onClose,
  items,
  onSuccess,
}: ReorderRequestModalProps) {
  const warehouses = useInventoryStore((s) => s.warehouses);
  const suppliers = useSuppliersStore((s) => s.suppliers);
  const [lines, setLines] = React.useState<ReorderLineDraft[]>([]);
  const [note, setNote] = React.useState("");
  const [sending, setSending] = React.useState(false);

  const resolveSupplierId = React.useCallback(
    (name: string) => {
      const match = suppliers.find(
        (s) => s.name.toLowerCase() === name.trim().toLowerCase(),
      );
      const id = Number(match?.id);
      return Number.isFinite(id) && id > 0 ? id : null;
    },
    [suppliers],
  );

  const resolveWarehouseId = React.useCallback(
    (name: string | null | undefined) => {
      if (!name?.trim()) return null;
      const match = warehouses.find(
        (w) => w.name.toLowerCase() === name.trim().toLowerCase(),
      );
      const id = Number(match?.id);
      return Number.isFinite(id) && id > 0 ? id : null;
    },
    [warehouses],
  );

  React.useEffect(() => {
    if (!open) return;
    setLines(
      items.map((item) =>
        toDraft(item, resolveSupplierId, resolveWarehouseId),
      ),
    );
    setNote("");
  }, [open, items, resolveSupplierId, resolveWarehouseId]);

  const groups = React.useMemo(() => {
    const map = new Map<string, ReorderLineDraft[]>();
    for (const line of lines) {
      const list = map.get(line.supplier) ?? [];
      list.push(line);
      map.set(line.supplier, list);
    }
    return Array.from(map.entries()).map(([supplier, groupLines]) => ({
      supplier,
      lines: groupLines,
      contact: groupLines[0]?.supplier_contact,
      phone: groupLines[0]?.supplier_phone,
      warehouse: groupLines[0]?.warehouse_name || "Warehouse",
      leadDays: groupLines[0]?.lead_days || 2,
      total: groupLines.reduce(
        (sum, line) => sum + line.quantity * line.unit_price,
        0,
      ),
    }));
  }, [lines]);

  const grandTotal = groups.reduce((sum, group) => sum + group.total, 0);
  const maxLeadDays = Math.max(1, ...lines.map((line) => line.lead_days), 2);

  const setQty = (key: string, quantity: number) => {
    setLines((prev) =>
      prev.map((line) =>
        line.key === key
          ? { ...line, quantity: Math.max(1, Math.floor(quantity) || 1) }
          : line,
      ),
    );
  };

  const handleSend = async () => {
    if (lines.length === 0) return;

    setSending(true);
    try {
      const { data } = await api.post<CreateReorderRequestResponse>(
        INVENTORY_API.reorderRequests,
        {
          items: lines.map((line) => ({
            product_id: line.product_id,
            warehouse_id: line.warehouse_id,
            supplier_id: line.supplier_id,
            quantity: line.quantity,
          })),
          needed_by: neededByIso(maxLeadDays),
          note: note.trim() || undefined,
        },
      );
      const created = data?.data?.requests ?? [];
      const refs = created
        .map((request) => request.reference)
        .filter((ref): ref is string => Boolean(ref));
      toast.success(
        refs.length > 0
          ? `Created ${refs.length} request${refs.length === 1 ? "" : "s"}: ${refs.join(", ")}`
          : `Sent reorder request for ${lines.length} product${lines.length === 1 ? "" : "s"}`,
      );
      onSuccess?.();
      onClose();
    } catch (error) {
      console.error("Reorder request error:", error);
      toast.error(getApiErrorMessage(error) ?? "Could not send reorder request");
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="flex max-h-[92vh] w-[95vw] max-w-[720px] flex-col gap-0 overflow-hidden rounded-2xl border-[#E4E6EB] p-0 sm:max-w-[720px]"
      >
        <DialogHeader className="relative border-b border-[#EAECF0] px-5 py-5 sm:px-6">
          <DialogTitle className="text-[18px] font-semibold text-[#101828]">
            Reorder request
          </DialogTitle>
          <DialogDescription className="text-[13px] text-[#667085]">
            {lines.length} product{lines.length === 1 ? "" : "s"} · {groups.length}{" "}
            supplier{groups.length === 1 ? "" : "s"}. Each supplier gets its own
            request.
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

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-5 sm:px-6">
          {groups.map((group) => (
            <div
              key={group.supplier}
              className="rounded-xl border border-[#E4E6EB] p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-[14px] font-semibold text-[#101828]">
                    {group.supplier}
                  </p>
                  <p className="mt-0.5 text-[12px] text-[#667085]">
                    {[group.contact, group.phone].filter(Boolean).join(" · ") ||
                      "Supplier contact unavailable"}
                  </p>
                </div>
                <p className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#475467]">
                  <MapPin className="size-3.5 text-[#98A2B3]" />
                  Deliver to {group.warehouse}
                </p>
              </div>

              <div className="mt-3 space-y-3">
                {group.lines.map((line) => (
                  <div
                    key={line.key}
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 sm:grid-cols-[minmax(0,1.2fr)_88px_auto_auto]"
                  >
                    <p className="truncate text-[13px] font-medium text-[#101828]">
                      {line.product_name}
                    </p>
                    <Input
                      type="number"
                      min={1}
                      value={line.quantity}
                      onChange={(e) => setQty(line.key, Number(e.target.value))}
                      className="h-9 w-[88px] rounded-lg border-[#E4E6EB] text-[13px]"
                    />
                    <p className="text-[12px] text-[#667085]">
                      × {naira(line.unit_price)}
                    </p>
                    <p className="text-right text-[13px] font-semibold text-[#101828]">
                      {naira(line.quantity * line.unit_price)}
                    </p>
                  </div>
                ))}
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#F2F4F7] pt-3">
                <p className="inline-flex items-center gap-1.5 text-[12px] text-[#667085]">
                  <CalendarDays className="size-3.5" />
                  Expected {expectedLabel(group.leadDays)}
                </p>
                <p className="text-[13px] font-semibold text-[#101828]">
                  {naira(group.total)}
                </p>
              </div>
            </div>
          ))}

          <div className="space-y-1.5">
            <p className="text-[13px] font-medium text-[#344054]">Note</p>
            <Textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Optional note for this reorder"
              className="min-h-[88px] resize-none rounded-xl border-[#E4E6EB] text-[13px]"
            />
            <p className="text-[11px] text-[#98A2B3]">
              Needed by {neededByIso(maxLeadDays)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EAECF0] px-5 py-4 sm:px-6">
          <p className="text-[14px] font-semibold text-[#101828]">
            Total {naira(grandTotal)}
          </p>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              className="h-10 rounded-lg"
              onClick={onClose}
              disabled={sending}
            >
              Back
            </Button>
            <Button
              type="button"
              className="h-10 rounded-lg bg-primary text-white hover:bg-primary/90"
              disabled={sending || groups.length === 0}
              onClick={() => void handleSend()}
            >
              <Send className="size-3.5" />
              {sending
                ? "Sending…"
                : `Send ${groups.length} request${groups.length === 1 ? "" : "s"}`}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
