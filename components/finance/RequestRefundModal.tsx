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
import type {
  RefundDestinationCode,
  RefundDestinationOption,
  RefundOrderDetail,
  RefundOrderHit,
} from "@/types/FinanceTypes";
import { Loader2, Search, X } from "lucide-react";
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
  if (!raw) return "-";
  return raw.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function paymentLine(detail: RefundOrderDetail): string {
  const method = (detail.payment_method || "").toLowerCase();
  const last4 = detail.card_last4;
  if (method.includes("wallet")) return "Plenti wallet";
  if (method.includes("visa") || method.includes("card") || method.includes("paystack")) {
    return last4 ? `Card ••${last4}` : "Card";
  }
  if (method) return method.replace(/_/g, " ");
  return "-";
}

function destinationCopy(
  option: RefundDestinationOption,
  detail: RefundOrderDetail,
): { title: string; subtitle: string } {
  if (option.code === "original_card") {
    return {
      title: option.label || "Original card",
      subtitle:
        option.description ||
        (detail.card_last4
          ? `Card ••${detail.card_last4} · 3 to 5 working days`
          : "3 to 5 working days"),
    };
  }
  if (option.code === "wallet") {
    return {
      title: option.label || "Plenti wallet",
      subtitle: option.description || "Instant, can be spent right away",
    };
  }
  return {
    title: option.label || "Manual refund",
    subtitle: option.description || "Processed manually by finance",
  };
}

function isDeliveryFeeItem(item: { id: number; kind?: string; name: string }): boolean {
  return (
    item.kind === "delivery_fee" ||
    item.id < 0 ||
    item.name.toLowerCase().includes("delivery fee")
  );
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
  const [method, setMethod] = React.useState<RefundDestinationCode | "">("");
  const [amount, setAmount] = React.useState("");
  const [selectedItems, setSelectedItems] = React.useState<number[]>([]);
  const [searchingOrders, setSearchingOrders] = React.useState(false);
  const [loadingOrder, setLoadingOrder] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    setQuery("");
    setReason(REFUND_REASONS[0]);
    setMethod("");
    setAmount("");
    setSelectedItems([]);
    setSearchingOrders(false);
    setLoadingOrder(false);
    useFinanceStore.setState({ refundOrderDetail: null, refundOrders: [] });
  }, [open]);

  const destinations = React.useMemo<RefundDestinationOption[]>(
    () => refundOrderDetail?.refund_destinations ?? [],
    [refundOrderDetail],
  );

  const walletOption = React.useMemo(
    () => destinations.find((opt) => opt.code === "wallet") ?? null,
    [destinations],
  );

  const walletMaxAmount = React.useMemo(() => {
    if (!refundOrderDetail) return 0;
    return (
      walletOption?.max_amount ??
      refundOrderDetail.max_amount ??
      refundOrderDetail.refundable_amount ??
      0
    );
  }, [walletOption, refundOrderDetail]);

  const isWalletSelected = method === "wallet";

  const applyDetail = React.useCallback((detail: RefundOrderDetail) => {
    const allItems = detail.items ?? [];
    const productItems = allItems.filter((item) => !isDeliveryFeeItem(item));
    const first = productItems[0] ?? allItems[0];
    setSelectedItems(first ? [first.id] : []);

    const availableDestinations = detail.refund_destinations ?? [];
    const initialMethod = availableDestinations[0]?.code ?? "";
    setMethod(initialMethod);

    if (initialMethod === "wallet") {
      const walletDest = availableDestinations.find((d) => d.code === "wallet");
      const maxAmt =
        walletDest?.max_amount ??
        detail.max_amount ??
        detail.refundable_amount ??
        0;
      setAmount(formatAmountInput(String(maxAmt)));
    } else {
      setAmount(
        formatAmountInput(String(first?.amount ?? detail.refundable_amount ?? 0)),
      );
    }
  }, []);

  const handlePickOrder = React.useCallback(
    async (order: RefundOrderHit) => {
      setQuery(order.order_key);
      useFinanceStore.setState({ refundOrders: [] });
      setLoadingOrder(true);
      const detail = await fetchRefundOrder(order.order_key);
      setLoadingOrder(false);
      if (detail) {
        applyDetail(detail);
      }
    },
    [applyDetail, fetchRefundOrder],
  );

  React.useEffect(() => {
    if (!open) return;
    const term = query.trim();
    if (term.length < 2) {
      useFinanceStore.setState({ refundOrders: [] });
      return;
    }
    if (
      refundOrderDetail &&
      term.toLowerCase() === refundOrderDetail.order_key.toLowerCase()
    ) {
      return;
    }

    let cancelled = false;
    setSearchingOrders(true);
    const t = window.setTimeout(async () => {
      await searchRefundOrders(term);
      if (!cancelled) setSearchingOrders(false);
    }, 350);

    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [open, query, refundOrderDetail, searchRefundOrders]);

  const items = refundOrderDetail?.items ?? [];

  const deliveryFeeSelected = items.some(
    (item) => isDeliveryFeeItem(item) && selectedItems.includes(item.id),
  );

  const selectedProductItemIds = items
    .filter((item) => !isDeliveryFeeItem(item) && selectedItems.includes(item.id))
    .map((item) => item.id)
    .filter((id) => id > 0);

  const toggleItem = (id: number) => {
    setSelectedItems((prev) => {
      const next = prev.includes(id)
        ? prev.filter((x) => x !== id)
        : [...prev, id];
      if (!isWalletSelected) {
        const sum = items
          .filter((item) => next.includes(item.id))
          .reduce((acc, item) => acc + item.amount, 0);
        setAmount(formatAmountInput(String(sum)));
      }
      return next;
    });
  };

  const handleSelectMethod = (nextMethod: RefundDestinationCode) => {
    setMethod(nextMethod);
    if (nextMethod === "wallet") {
      setAmount(formatAmountInput(String(walletMaxAmount)));
    } else if (refundOrderDetail) {
      const sum = items
        .filter((item) => selectedItems.includes(item.id))
        .reduce((acc, item) => acc + item.amount, 0);
      setAmount(
        formatAmountInput(
          String(sum > 0 ? sum : refundOrderDetail.refundable_amount ?? 0),
        ),
      );
    }
  };

  const handleSubmit = async () => {
    if (!refundOrderDetail || !method) return;
    const value = isWalletSelected ? walletMaxAmount : parseAmountInput(amount);
    if (!Number.isFinite(value) || value <= 0) return;
    if (
      items.length > 0 &&
      selectedProductItemIds.length === 0 &&
      !deliveryFeeSelected
    ) {
      return;
    }

    const ok = await createRefund({
      order_id: refundOrderDetail.order_id,
      amount: value,
      reason,
      refund_destination: method,
      ...(selectedProductItemIds.length > 0
        ? { order_item_ids: selectedProductItemIds }
        : {}),
      ...(deliveryFeeSelected ? { include_delivery_fee: true } : {}),
    });
    if (ok) onClose();
  };

  const ticket = refundOrderDetail?.ticket || "-";
  const amountValue = isWalletSelected
    ? walletMaxAmount
    : parseAmountInput(amount);
  const showSuperAdminNote = amountValue > 250000;
  const canSubmit =
    Boolean(refundOrderDetail) &&
    !creatingRefund &&
    !loadingOrder &&
    Boolean(method) &&
    amountValue > 0 &&
    (items.length === 0 ||
      selectedProductItemIds.length > 0 ||
      deliveryFeeSelected);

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
                    setMethod("");
                  }
                }}
              />
            </div>
            {searchingOrders && !refundOrderDetail && query.trim().length >= 2 ? (
              <div className="mt-1 flex items-center gap-2 rounded-lg border border-[#EAECF0] bg-white px-3 py-2.5 text-[12px] text-[#667085]">
                <Loader2 className="size-3.5 animate-spin text-primary" />
                Searching orders...
              </div>
            ) : refundOrders.length > 0 && !refundOrderDetail ? (
              <div className="mt-1 max-h-44 overflow-y-auto rounded-lg border border-[#EAECF0] bg-white">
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

          {loadingOrder ? (
            <div className="flex items-center gap-2 py-4 text-[13px] text-[#667085]">
              <Loader2 className="size-4 animate-spin text-primary" />
              Loading order details...
            </div>
          ) : refundOrderDetail ? (
            <>
              <div className="grid grid-cols-2 gap-4 text-[13px] sm:grid-cols-4">
                <div>
                  <p className="text-[12px] text-[#98A2B3]">Customer</p>
                  <p className="font-medium text-[#101828]">
                    {refundOrderDetail.customer_name || "-"}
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
                  <p className="font-medium text-primary">{ticket}</p>
                </div>
              </div>

              {items.length > 0 ? (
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
              ) : null}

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
                      className={cn(
                        "h-11 rounded-lg border-[#D0D5DD] pl-8 text-[13px] shadow-none",
                        isWalletSelected && "bg-[#F9FAFB] text-[#667085]",
                      )}
                      value={
                        isWalletSelected
                          ? formatAmountInput(String(walletMaxAmount))
                          : amount
                      }
                      readOnly={isWalletSelected}
                      disabled={isWalletSelected}
                      onChange={(e) => {
                        if (isWalletSelected) return;
                        setAmount(formatAmountInput(e.target.value));
                      }}
                    />
                  </div>
                  <p className="mt-1 text-[12px] text-[#98A2B3]">
                    {isWalletSelected
                      ? `Locked to max amount (${formatCurrency(walletMaxAmount)}) for wallet refunds`
                      : selectedItems.length > 1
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
                {destinations.length === 0 ? (
                  <p className="mt-2 text-[12px] text-[#667085]">
                    No refund destinations available for this order.
                  </p>
                ) : (
                  <div
                    className={cn(
                      "mt-2 grid grid-cols-1 gap-2",
                      destinations.length > 1 && "sm:grid-cols-2",
                    )}
                  >
                    {destinations.map((option) => {
                      const selected = method === option.code;
                      const copy = destinationCopy(option, refundOrderDetail);
                      return (
                        <button
                          key={option.code}
                          type="button"
                          onClick={() => handleSelectMethod(option.code)}
                          className={cn(
                            "flex items-start gap-3 rounded-xl border px-4 py-3 text-left",
                            selected
                              ? "border-primary bg-primary/5"
                              : "border-[#EAECF0] bg-white",
                          )}
                        >
                          <span
                            className={cn(
                              "mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border",
                              selected ? "border-primary" : "border-[#D0D5DD]",
                            )}
                          >
                            {selected ? (
                              <span className="size-2 rounded-full bg-primary" />
                            ) : null}
                          </span>
                          <span>
                            <p className="text-[13px] font-medium text-[#101828]">
                              {copy.title}
                            </p>
                            <p className="text-[12px] text-[#667085]">
                              {copy.subtitle}
                            </p>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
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
              disabled={!canSubmit}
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
