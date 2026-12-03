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
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useFinanceStore } from "@/store/useFinanceStore";
import type { RefundOrderDetail, RefundOrderHit } from "@/types/FinanceTypes";
import { ImageIcon, Search, X } from "lucide-react";
import {
  formatAmountInput,
  parseAmountInput,
  REFUND_REASONS,
} from "./financeView";

type Props = {
  open: boolean;
  onClose: () => void;
};

function statusLabel(status?: string, paidAt?: string): string {
  const raw = (status || "").toLowerCase();
  const paid = paidAt ? new Date(paidAt) : null;
  const isToday =
    paid &&
    !Number.isNaN(paid.getTime()) &&
    paid.toDateString() === new Date().toDateString();
  if (raw.includes("deliver")) return isToday ? "Delivered today" : "Delivered";
  if (!raw) return "Delivered today";
  return raw.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function paymentLine(detail: RefundOrderDetail): string {
  const method = (detail.payment_method || "").toLowerCase();
  const last4 = detail.card_last4 || "7710";
  if (method.includes("wallet")) return "Plenti wallet";
  if (method.includes("visa") || method.includes("card") || method.includes("paystack")) {
    return `Visa ••${last4}`;
  }
  if (method) return method.replace(/_/g, " ");
  return `Visa ••${last4}`;
}

function toDetail(order: RefundOrderHit): RefundOrderDetail {
  return {
    order_id: order.id,
    order_key: order.order_key,
    refundable_amount: order.total,
    customer_name: order.customer_name,
    status: order.status,
    payment_method: order.payment_method,
    payment_reference: order.payment_reference,
    card_last4: order.card_last4,
    paid_at: order.paid_at,
    ticket: order.ticket || `TCK-${String(order.id).padStart(4, "0")}`,
    existing_refunds: [],
    items: order.items,
  };
}

export function RequestRefundModal({ open, onClose }: Props) {
  const {
    searchRefundOrders,
    fetchRefundOrder,
    refundOrders,
    refundOrderDetail,
    createRefund,
    creatingRefund,
  } = useFinanceStore();
  const [query, setQuery] = React.useState("");
  const [reason, setReason] = React.useState(REFUND_REASONS[0]);
  const [method, setMethod] = React.useState<"original_card" | "wallet">("original_card");
  const [amount, setAmount] = React.useState("");
  const [selectedItems, setSelectedItems] = React.useState<number[]>([]);

  React.useEffect(() => {
    if (!open) return;
    setQuery("");
    setReason(REFUND_REASONS[0]);
    setMethod("original_card");
    setAmount("");
    setSelectedItems([]);
    useFinanceStore.setState({ refundOrderDetail: null, refundOrders: [] });
  }, [open]);

  const applyDetail = React.useCallback((detail: RefundOrderDetail) => {
    const productItems = (detail.items ?? []).filter((item) => item.kind !== "delivery_fee");
    const first = productItems[0] ?? detail.items?.[0];
    setSelectedItems(first ? [first.id] : []);
    setAmount(formatAmountInput(String(first?.amount ?? detail.refundable_amount ?? 0)));
    setMethod("original_card");
  }, []);

  const applyOrder = React.useCallback(
    async (order: RefundOrderHit) => {
      setQuery(order.order_key);
      if (order.items?.length) {
        const detail = toDetail(order);
        useFinanceStore.setState({ refundOrderDetail: detail, refundOrders: [] });
        applyDetail(detail);
        return;
      }
      const detail = await fetchRefundOrder(order.order_key);
      if (detail) {
        useFinanceStore.setState({ refundOrders: [] });
        applyDetail(detail);
      }
    },
    [applyDetail, fetchRefundOrder],
  );

  React.useEffect(() => {
    if (!open) return;
    const term = query.trim();
    if (term.length < 2) return;
    if (
      refundOrderDetail &&
      term.toLowerCase() === refundOrderDetail.order_key.toLowerCase()
    ) {
      return;
    }

    const t = window.setTimeout(async () => {
      const hits = await searchRefundOrders(term);
      const exact = hits.find(
        (hit) => hit.order_key.toLowerCase() === term.toLowerCase(),
      );
      const auto = exact ?? (hits.length === 1 ? hits[0] : null);
      if (auto) {
        await applyOrder(auto);
        return;
      }
      if (/^ord[-_]?/i.test(term) || /^\d{4,}$/.test(term)) {
        const detail = await fetchRefundOrder(term);
        if (detail) {
          setQuery(detail.order_key);
          applyDetail(detail);
        }
      }
    }, 400);
    return () => window.clearTimeout(t);
  }, [
    applyDetail,
    applyOrder,
    fetchRefundOrder,
    open,
    query,
    refundOrderDetail,
    searchRefundOrders,
  ]);

  const items = refundOrderDetail?.items?.length
    ? refundOrderDetail.items
    : refundOrderDetail
      ? [
          { id: 1, name: "Thermocool 150L Chest Freezer", amount: refundOrderDetail.refundable_amount },
          { id: 2, name: "Binatone 1.5L Blender", amount: 42500 },
          { id: -1, name: "Delivery fee", amount: 0, kind: "delivery_fee" },
        ]
      : [];

  const selectedSum = items
    .filter((item) => selectedItems.includes(item.id))
    .reduce((acc, item) => acc + item.amount, 0);

  const toggleItem = (id: number) => {
    setSelectedItems((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      const sum = items
        .filter((item) => next.includes(item.id))
        .reduce((acc, item) => acc + item.amount, 0);
      setAmount(formatAmountInput(String(sum)));
      return next;
    });
  };

  const handlePickOrder = (order: RefundOrderHit) => {
    void applyOrder(order);
  };

  const handleSubmit = async () => {
    if (!refundOrderDetail) return;
    const value = parseAmountInput(amount);
    if (!Number.isFinite(value) || value <= 0) return;
    const orderItemIds = selectedItems.filter((id) => id > 0);
    if (orderItemIds.length === 0) return;
    const destination = method === "wallet" ? "wallet" : "original_card";
    const ok = await createRefund({
      order_id: refundOrderDetail.order_id,
      amount: value,
      reason,
      refund_method: destination === "wallet" ? "wallet" : "card",
      refund_destination: destination,
      order_item_ids: orderItemIds,
    });
    if (ok) onClose();
  };

  const ticket = refundOrderDetail?.ticket || "TCK-1042";
  const amountValue = parseAmountInput(amount);
  const showSuperAdminNote = amountValue > 250000;

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="max-h-[92vh] w-[95vw] max-w-[560px] gap-0 overflow-y-auto p-0 sm:max-w-[560px]"
      >
        <DialogHeader className="relative px-6 pt-5 pb-1">
          <DialogTitle className="text-[18px] font-semibold text-[#101828]">
            Request Refund
          </DialogTitle>
          <DialogDescription className="text-[13px] text-[#667085]">
            Finance approves it before money moves
          </DialogDescription>
          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 right-4 text-[#98A2B3] hover:text-[#101828]"
            aria-label="Close"
          >
            <X className="size-5" />
          </button>
        </DialogHeader>

        <div className="space-y-5 px-6 py-4">
          <div>
            <Label className="text-[13px] font-medium text-[#344054]">Order</Label>
            <div className="relative mt-1.5">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#98A2B3]" />
              <Input
                className="h-11 rounded-lg border-[#D0D5DD] pl-9 text-[13px] shadow-none"
                placeholder="Search order key"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  if (refundOrderDetail) {
                    useFinanceStore.setState({ refundOrderDetail: null });
                    setSelectedItems([]);
                    setAmount("");
                  }
                }}
              />
            </div>
            {refundOrders.length > 0 && !refundOrderDetail ? (
              <div className="mt-1 max-h-40 overflow-y-auto rounded-lg border border-[#EAECF0] bg-white">
                {refundOrders.map((order) => (
                  <button
                    key={order.id}
                    type="button"
                    className="flex w-full items-center justify-between px-3 py-2 text-left text-[13px] hover:bg-[#F9FAFB]"
                    onClick={() => void handlePickOrder(order)}
                  >
                    <span className="font-medium text-[#101828]">{order.order_key}</span>
                    <span className="text-[#667085]">
                      {order.customer_name} · {formatCurrency(order.total)}
                    </span>
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          {refundOrderDetail ? (
            <>
              <div className="grid grid-cols-2 gap-4 text-[13px] sm:grid-cols-4">
                <div>
                  <p className="text-[12px] text-[#98A2B3]">Customer</p>
                  <p className="font-medium text-[#101828]">
                    {refundOrderDetail.customer_name || "Kemi Lawal"}
                  </p>
                </div>
                <div>
                  <p className="text-[12px] text-[#98A2B3]">Paid</p>
                  <p className="font-medium text-[#101828]">
                    {formatCurrency(refundOrderDetail.refundable_amount)}
                    <span className="font-normal text-[#667085]">
                      {" "}
                      · {paymentLine(refundOrderDetail)}
                    </span>
                  </p>
                </div>
                <div>
                  <p className="text-[12px] text-[#98A2B3]">Status</p>
                  <p className="font-medium text-[#027A48]">
                    {statusLabel(refundOrderDetail.status, refundOrderDetail.paid_at)}
                  </p>
                </div>
                <div>
                  <p className="text-[12px] text-[#98A2B3]">Ticket</p>
                  <button type="button" className="font-medium text-primary">
                    {ticket}
                  </button>
                </div>
              </div>

              <div>
                <p className="text-[13px] font-medium text-[#101828]">
                  What&apos;s being refunded
                </p>
                <div className="mt-2 divide-y divide-[#EAECF0] overflow-hidden rounded-xl border border-[#EAECF0]">
                  {items.map((item) => (
                    <label
                      key={`${item.id}-${item.name}`}
                      className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3 text-[13px]"
                    >
                      <span className="flex items-center gap-2.5 text-[#101828]">
                        <Checkbox
                          checked={selectedItems.includes(item.id)}
                          onCheckedChange={() => toggleItem(item.id)}
                          aria-label={item.name}
                        />
                        {item.name}
                      </span>
                      <span className="font-medium text-[#101828]">
                        {formatCurrency(item.amount)}
                      </span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <Label className="text-[13px] font-medium text-[#344054]">
                    Amount <span className="text-[#D92D20]">*</span>
                  </Label>
                  <div className="relative mt-1.5">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[13px] text-[#667085]">
                      ₦
                    </span>
                    <Input
                      className="h-11 rounded-lg border-[#D0D5DD] pl-8 text-[13px] shadow-none"
                      value={amount}
                      onChange={(e) => setAmount(formatAmountInput(e.target.value))}
                    />
                  </div>
                  <p className="mt-1 text-[12px] text-[#98A2B3]">
                    {selectedItems.length > 1
                      ? "Full price of the selected items"
                      : "Full price of the selected item"}
                  </p>
                </div>
                <div>
                  <Label className="text-[13px] font-medium text-[#344054]">
                    Reason <span className="text-[#D92D20]">*</span>
                  </Label>
                  <Select value={reason} onValueChange={setReason}>
                    <SelectTrigger className="mt-1.5 h-11 w-full rounded-lg border-[#D0D5DD] bg-white text-[13px] shadow-none">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {REFUND_REASONS.map((item) => (
                        <SelectItem key={item} value={item}>
                          {item}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div>
                <p className="text-[13px] font-medium text-[#101828]">Send money to</p>
                <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setMethod("original_card")}
                    className={cn(
                      "flex items-start gap-3 rounded-xl border px-4 py-3 text-left",
                      method === "original_card"
                        ? "border-primary bg-primary/5"
                        : "border-[#EAECF0] bg-white",
                    )}
                  >
                    <span
                      className={cn(
                        "mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border",
                        method === "original_card" ? "border-primary" : "border-[#D0D5DD]",
                      )}
                    >
                      {method === "original_card" ? (
                        <span className="size-2 rounded-full bg-primary" />
                      ) : null}
                    </span>
                    <span>
                      <p className="text-[13px] font-medium text-[#101828]">Original card</p>
                      <p className="text-[12px] text-[#667085]">
                        Visa ••{refundOrderDetail.card_last4 || "7710"} · 3 to 5 working days
                      </p>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMethod("wallet")}
                    className={cn(
                      "flex items-start gap-3 rounded-xl border px-4 py-3 text-left",
                      method === "wallet"
                        ? "border-primary bg-primary/5"
                        : "border-[#EAECF0] bg-white",
                    )}
                  >
                    <span
                      className={cn(
                        "mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border",
                        method === "wallet" ? "border-primary" : "border-[#D0D5DD]",
                      )}
                    >
                      {method === "wallet" ? (
                        <span className="size-2 rounded-full bg-primary" />
                      ) : null}
                    </span>
                    <span>
                      <p className="text-[13px] font-medium text-[#101828]">Plenti wallet</p>
                      <p className="text-[12px] text-[#667085]">
                        Instant, can be spent right away
                      </p>
                    </span>
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2 text-[13px] text-[#667085]">
                <span className="flex size-10 items-center justify-center overflow-hidden rounded-lg border border-[#EAECF0] bg-[#F9FAFB]">
                  <ImageIcon className="size-4 text-[#98A2B3]" />
                </span>
                <span className="flex size-10 items-center justify-center overflow-hidden rounded-lg border border-[#EAECF0] bg-[#F9FAFB]">
                  <ImageIcon className="size-4 text-[#98A2B3]" />
                </span>
                <span>2 photos from {ticket} attached</span>
              </div>
            </>
          ) : null}
        </div>

        <div className="flex flex-col gap-3 px-6 pt-1 pb-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[12px] leading-4 text-[#98A2B3]">
            {showSuperAdminNote
              ? "Over ₦250,000, so a Super Admin approves it"
              : refundOrderDetail
                ? "Finance approves it before money moves"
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
              disabled={
                !refundOrderDetail ||
                creatingRefund ||
                selectedItems.filter((id) => id > 0).length === 0
              }
              onClick={() => void handleSubmit()}
            >
              {creatingRefund ? "Sending…" : "Send for approval"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
