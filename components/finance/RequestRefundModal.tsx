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
  const [dropdownOpen, setDropdownOpen] = React.useState(false);
  const [hasSearched, setHasSearched] = React.useState(false);
  const [highlightedIndex, setHighlightedIndex] = React.useState(0);
  const dropdownContainerRef = React.useRef<HTMLDivElement>(null);
  const pickedOrderKeyRef = React.useRef<string | null>(null);

  React.useEffect(() => {
    if (!open) return;
    setQuery("");
    setReason(REFUND_REASONS[0]);
    setMethod("");
    setAmount("");
    setSelectedItems([]);
    setSearchingOrders(false);
    setLoadingOrder(false);
    setDropdownOpen(false);
    setHasSearched(false);
    setHighlightedIndex(0);
    pickedOrderKeyRef.current = null;
    useFinanceStore.setState({ refundOrderDetail: null, refundOrders: [] });
  }, [open]);

  React.useEffect(() => {
    const onMouseDown = (event: MouseEvent) => {
      if (
        dropdownContainerRef.current &&
        !dropdownContainerRef.current.contains(event.target as Node)
      ) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", onMouseDown);
    return () => document.removeEventListener("mousedown", onMouseDown);
  }, []);

  const destinations = React.useMemo<RefundDestinationOption[]>(
    () => refundOrderDetail?.refund_destinations ?? [],
    [refundOrderDetail],
  );

  const selectedDestination = React.useMemo(
    () => destinations.find((opt) => opt.code === method) ?? null,
    [destinations, method],
  );

  const selectedMaxAmount = React.useMemo(() => {
    if (!refundOrderDetail) return 0;
    return (
      selectedDestination?.max_amount ??
      refundOrderDetail.max_amount ??
      refundOrderDetail.refundable_amount ??
      0
    );
  }, [selectedDestination, refundOrderDetail]);

  const isAmountLocked = Boolean(
    selectedDestination?.full_amount_only || method === "wallet",
  );

  const applyDetail = React.useCallback((detail: RefundOrderDetail) => {
    const allItems = detail.items ?? [];
    const productItems = allItems.filter((item) => !isDeliveryFeeItem(item));
    const firstProduct = productItems[0];
    setSelectedItems(firstProduct ? [firstProduct.id] : []);

    const availableDestinations = detail.refund_destinations ?? [];
    const initialOption = availableDestinations[0] ?? null;
    const initialMethod = initialOption?.code ?? "";
    setMethod(initialMethod);

    const maxAmt =
      initialOption?.max_amount ??
      detail.max_amount ??
      detail.refundable_amount ??
      0;
    const locked = Boolean(
      initialOption?.full_amount_only || initialMethod === "wallet",
    );

    if (locked || !firstProduct) {
      setAmount(formatAmountInput(String(maxAmt)));
    } else {
      setAmount(formatAmountInput(String(firstProduct.amount)));
    }
  }, []);

  const handlePickOrder = React.useCallback(
    async (order: RefundOrderHit) => {
      pickedOrderKeyRef.current = order.order_key;
      setQuery(order.order_key);
      setDropdownOpen(false);
      setHasSearched(false);
      setSearchingOrders(false);
      setHighlightedIndex(0);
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
    if (term.length < 1) {
      setSearchingOrders(false);
      setHasSearched(false);
      setDropdownOpen(false);
      useFinanceStore.setState({ refundOrders: [] });
      return;
    }
    if (
      pickedOrderKeyRef.current &&
      term.toLowerCase() === pickedOrderKeyRef.current.toLowerCase()
    ) {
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
    setDropdownOpen(true);
    const t = window.setTimeout(async () => {
      await searchRefundOrders(term);
      if (!cancelled) {
        setSearchingOrders(false);
        setHasSearched(true);
        setHighlightedIndex(0);
      }
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [open, query, refundOrderDetail, searchRefundOrders]);

  const items = refundOrderDetail?.items ?? [];
  const productItems = items.filter((item) => !isDeliveryFeeItem(item));

  const deliveryFeeSelected = items.some(
    (item) => isDeliveryFeeItem(item) && selectedItems.includes(item.id),
  );

  const selectedProductItemIds = productItems
    .filter((item) => selectedItems.includes(item.id))
    .map((item) => item.id)
    .filter((id) => id > 0);

  const toggleItem = (id: number) => {
    setSelectedItems((prev) => {
      const next = prev.includes(id)
        ? prev.filter((x) => x !== id)
        : [...prev, id];
      if (!isAmountLocked) {
        const sum = items
          .filter((item) => next.includes(item.id))
          .reduce((acc, item) => acc + item.amount, 0);
        if (productItems.length > 0) {
          setAmount(formatAmountInput(String(sum)));
        } else if (sum > 0) {
          setAmount(formatAmountInput(String(sum)));
        }
      }
      return next;
    });
  };

  const handleSelectMethod = (nextMethod: RefundDestinationCode) => {
    setMethod(nextMethod);
    const nextOption = destinations.find((opt) => opt.code === nextMethod) ?? null;
    const nextMax =
      nextOption?.max_amount ??
      refundOrderDetail?.max_amount ??
      refundOrderDetail?.refundable_amount ??
      0;
    const nextLocked = Boolean(
      nextOption?.full_amount_only || nextMethod === "wallet",
    );

    if (nextLocked) {
      setAmount(formatAmountInput(String(nextMax)));
    } else if (refundOrderDetail) {
      const sum = items
        .filter((item) => selectedItems.includes(item.id))
        .reduce((acc, item) => acc + item.amount, 0);
      setAmount(formatAmountInput(String(sum > 0 ? sum : nextMax)));
    }
  };

  const amountValue = isAmountLocked
    ? selectedMaxAmount
    : parseAmountInput(amount);
  const exceedsMaxAmount =
    selectedMaxAmount > 0 && amountValue > selectedMaxAmount;

  const handleSubmit = async () => {
    if (!refundOrderDetail || !method) return;
    if (!Number.isFinite(amountValue) || amountValue <= 0 || exceedsMaxAmount) {
      return;
    }
    if (
      productItems.length > 0 &&
      selectedProductItemIds.length === 0 &&
      !deliveryFeeSelected
    ) {
      return;
    }

    const ok = await createRefund({
      order_id: refundOrderDetail.order_id,
      amount: amountValue,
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
  const showSuperAdminNote = amountValue > 250000;
  const canSubmit =
    Boolean(refundOrderDetail) &&
    !creatingRefund &&
    !loadingOrder &&
    Boolean(method) &&
    amountValue > 0 &&
    !exceedsMaxAmount &&
    (productItems.length === 0 ||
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
          <div ref={dropdownContainerRef} className="relative">
            <Label className="text-[13px] font-medium text-[#344054]">Order</Label>
            <div className="relative mt-1.5">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#98A2B3]" />
              <Input
                role="combobox"
                aria-expanded={dropdownOpen && !refundOrderDetail && query.trim().length > 0}
                aria-autocomplete="list"
                className="h-11 rounded-lg border-[#D0D5DD] pl-9 pr-9 text-[13px] shadow-none"
                placeholder="Type order number (e.g. ORD-...)"
                value={query}
                onFocus={() => {
                  if (!refundOrderDetail && query.trim().length > 0) {
                    setDropdownOpen(true);
                  }
                }}
                onKeyDown={(e) => {
                  if (!dropdownOpen || refundOrderDetail || refundOrders.length === 0) {
                    if (e.key === "Escape") setDropdownOpen(false);
                    return;
                  }
                  if (e.key === "ArrowDown") {
                    e.preventDefault();
                    setHighlightedIndex((idx) => (idx + 1) % refundOrders.length);
                  } else if (e.key === "ArrowUp") {
                    e.preventDefault();
                    setHighlightedIndex(
                      (idx) => (idx - 1 + refundOrders.length) % refundOrders.length,
                    );
                  } else if (e.key === "Enter") {
                    e.preventDefault();
                    const picked = refundOrders[highlightedIndex] ?? refundOrders[0];
                    if (picked) void handlePickOrder(picked);
                  } else if (e.key === "Escape") {
                    e.preventDefault();
                    setDropdownOpen(false);
                  }
                }}
                onChange={(e) => {
                  const nextValue = e.target.value;
                  pickedOrderKeyRef.current = null;
                  setQuery(nextValue);
                  setHasSearched(false);
                  if (refundOrderDetail) {
                    useFinanceStore.setState({ refundOrderDetail: null });
                    setSelectedItems([]);
                    setAmount("");
                    setMethod("");
                  }
                  if (nextValue.trim().length > 0) {
                    setDropdownOpen(true);
                  } else {
                    setDropdownOpen(false);
                  }
                }}
              />
              {query ? (
                <button
                  type="button"
                  aria-label="Clear order search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#98A2B3] hover:text-[#101828]"
                  onClick={() => {
                    pickedOrderKeyRef.current = null;
                    setQuery("");
                    setDropdownOpen(false);
                    setHasSearched(false);
                    setSelectedItems([]);
                    setAmount("");
                    setMethod("");
                    useFinanceStore.setState({
                      refundOrderDetail: null,
                      refundOrders: [],
                    });
                  }}
                >
                  <X className="size-4" />
                </button>
              ) : null}
            </div>
            {dropdownOpen && !refundOrderDetail && query.trim().length > 0 ? (
              <div
                role="listbox"
                className="mt-1.5 max-h-60 overflow-y-auto rounded-xl border border-[#EAECF0] bg-white shadow-lg"
              >
                {searchingOrders ? (
                  <div className="flex items-center gap-2 px-3.5 py-3 text-[12px] text-[#667085]">
                    <Loader2 className="size-3.5 animate-spin text-primary" />
                    Searching orders…
                  </div>
                ) : refundOrders.length > 0 ? (
                  <div className="divide-y divide-[#F2F4F7] py-1">
                    {refundOrders.map((order, index) => (
                      <button
                        key={`${order.id}-${order.order_key}`}
                        type="button"
                        role="option"
                        aria-selected={index === highlightedIndex}
                        className={cn(
                          "flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors",
                          index === highlightedIndex
                            ? "bg-[#F2F4F7]"
                            : "hover:bg-[#F9FAFB]",
                        )}
                        onMouseEnter={() => setHighlightedIndex(index)}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => void handlePickOrder(order)}
                      >
                        <div className="min-w-0">
                          <p className="truncate text-[13px] font-medium text-[#101828]">
                            {order.order_key}
                          </p>
                          <p className="truncate text-[12px] text-[#667085]">
                            {order.customer_name}
                            {order.status ? ` · ${statusLabel(order.status)}` : ""}
                          </p>
                        </div>
                        <span className="shrink-0 text-[13px] font-medium text-[#101828]">
                          {formatCurrency(order.total)}
                        </span>
                      </button>
                    ))}
                  </div>
                ) : hasSearched ? (
                  <p className="px-3.5 py-3 text-[12px] text-[#667085]">
                    No orders found for &ldquo;{query.trim()}&rdquo;
                  </p>
                ) : null}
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
                        isAmountLocked && "bg-[#F9FAFB] text-[#667085]",
                        exceedsMaxAmount && "border-[#D92D20]",
                      )}
                      value={
                        isAmountLocked
                          ? formatAmountInput(String(selectedMaxAmount))
                          : amount
                      }
                      readOnly={isAmountLocked}
                      disabled={isAmountLocked}
                      onChange={(e) => {
                        if (isAmountLocked) return;
                        setAmount(formatAmountInput(e.target.value));
                      }}
                    />
                  </div>
                  <p
                    className={cn(
                      "mt-1 text-[12px]",
                      exceedsMaxAmount ? "text-[#D92D20]" : "text-[#98A2B3]",
                    )}
                  >
                    {isAmountLocked
                      ? `Locked to full refundable amount (${formatCurrency(selectedMaxAmount)})`
                      : exceedsMaxAmount
                        ? `Amount cannot exceed ${formatCurrency(selectedMaxAmount)}`
                        : selectedMaxAmount > 0
                          ? `Max ${formatCurrency(selectedMaxAmount)}`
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
                {refundOrderDetail.refund_note ? (
                  <p className="mt-2.5 rounded-lg border border-[#EAECF0] bg-[#F9FAFB] px-3 py-2 text-[12px] leading-relaxed text-[#475467]">
                    {refundOrderDetail.refund_note}
                  </p>
                ) : null}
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
