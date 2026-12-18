"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { SlideOver } from "@/components/common/SlideOver";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useFinanceStore } from "@/store/useFinanceStore";
import type { Refund } from "@/types/FinanceTypes";
import { Check, X } from "lucide-react";
import {
  padCode,
  refundStatusMeta,
  REJECT_REFUND_REASONS,
  relativeAgo,
} from "./financeView";

type Props = {
  refund: Refund | null;
  open: boolean;
  onClose: () => void;
};

export function RefundDetailSheet({ refund, open, onClose }: Props) {
  const {
    fetchRefundDetail,
    selectedRefundDetail,
    loadingRefundDetail,
    approveRefund,
    rejectRefund,
    processRefund,
    updateRefundStatus,
    refundActionLoading,
    fetchRefunds,
    fetchRefundMetrics,
  } = useFinanceStore();
  const [mode, setMode] = React.useState<"view" | "reject">("view");
  const [reason, setReason] = React.useState(REJECT_REFUND_REASONS[0]);
  const [notes, setNotes] = React.useState("");

  React.useEffect(() => {
    if (open && refund) {
      setMode("view");
      setReason(REJECT_REFUND_REASONS[0]);
      setNotes("");
      void fetchRefundDetail(refund.id);
    }
  }, [open, refund, fetchRefundDetail]);

  if (!refund) return null;

  const status = refundStatusMeta(
    selectedRefundDetail?.status || refund.status,
    selectedRefundDetail?.status_label || refund.status_label,
  );
  const amount = selectedRefundDetail?.amount ?? refund.amount;
  const orderAmount = selectedRefundDetail?.order_amount ?? amount;
  const customer = selectedRefundDetail?.customer_name || refund.customerName || "-";
  const orderKey =
    selectedRefundDetail?.order_number || refund.order_key || refund.orderId || "-";
  const refundCode =
    selectedRefundDetail?.refund_id ||
    (typeof refund.refundId === "string" && refund.refundId.startsWith("#")
      ? refund.refundId
      : padCode("RF", refund.refundId));
  const requestedBy =
    selectedRefundDetail?.requested_by || refund.requested_by || "Admin";
  const rejectCopy =
    selectedRefundDetail?.description ||
    selectedRefundDetail?.gateway_message ||
    refund.reason ||
    "Customer has been told to check their statement.";
  const paymentMethod = selectedRefundDetail?.payment_method;
  const paymentReference = selectedRefundDetail?.payment_reference;
  const paymentLine =
    [paymentMethod, paymentReference].filter(Boolean).join(" · ") || "No older refund";

  const refresh = async () => {
    await fetchRefunds();
    await fetchRefundMetrics();
  };

  const handleApprove = async () => {
    const ok = await approveRefund(refund.id, notes.trim() || undefined);
    if (ok) {
      await refresh();
      onClose();
    }
  };

  const handleReject = async () => {
    const ok = await rejectRefund(refund.id, notes.trim() || reason);
    if (ok) {
      await refresh();
      setMode("view");
      onClose();
    }
  };

  const handleReopen = async () => {
    const ok = await updateRefundStatus(
      refund.id,
      "waiting_for_approval",
      "Reopened",
    );
    if (ok) {
      await refresh();
      onClose();
    }
  };

  const handleProcess = async () => {
    const ok = await processRefund(refund.id, refund.refund_method || "wallet");
    if (ok) {
      await refresh();
      onClose();
    }
  };

  return (
    <SlideOver open={open} onClose={onClose} title="Refund details" widthClass="sm:max-w-[520px]">
      <div className="flex items-start justify-between gap-3 border-b border-[#EAECF0] px-5 py-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-[16px] font-semibold text-[#101828]">
              {refundCode}
            </h2>
            <span className={cn("inline-flex items-center gap-1.5 text-[12px] font-medium", status.className)}>
              <span className={cn("size-1.5 rounded-full", status.dot)} />
              {status.label}
            </span>
          </div>
          <p className="mt-1 text-[12px] text-[#667085]">
            Requested by {requestedBy},{" "}
            {relativeAgo(selectedRefundDetail?.requested_at || refund.requestedAt)}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="flex size-8 items-center justify-center rounded-full bg-primary/10"
          aria-label="Close"
        >
          <X className="size-4 text-primary" />
        </button>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
        {status.key === "rejected" ? (
          <div className="rounded-xl border border-[#FECDCA] bg-[#FEF3F2] px-4 py-3 text-[13px] text-[#B42318]">
            Rejected. {rejectCopy}
          </div>
        ) : null}

        {loadingRefundDetail ? (
          <p className="text-sm text-[#667085]">Loading details...</p>
        ) : null}

        <div>
          <p className="text-[12px] text-[#667085]">Refund</p>
          <p className="text-[28px] font-semibold text-[#101828]">{formatCurrency(amount)}</p>
          <p className="text-[13px] text-[#667085]">
            To {customer} · {orderKey}
          </p>
          {selectedRefundDetail?.customer_email || selectedRefundDetail?.customer_phone ? (
            <p className="mt-0.5 text-[12px] text-[#98A2B3]">
              {[selectedRefundDetail.customer_email, selectedRefundDetail.customer_phone]
                .filter(Boolean)
                .join(" · ")}
            </p>
          ) : null}
        </div>

        <section>
          <h3 className="text-[13px] font-semibold text-[#101828]">Why</h3>
          <p className="mt-1 text-[13px] leading-5 text-[#344054]">
            {selectedRefundDetail?.reason ||
              refund.reason ||
              "Customer requested a refund on this order."}
          </p>
          {selectedRefundDetail?.description ? (
            <p className="mt-1 text-[13px] leading-5 text-[#667085]">
              {selectedRefundDetail.description}
            </p>
          ) : null}
        </section>

        <section>
          <h3 className="text-[13px] font-semibold text-[#101828]">Payment records</h3>
          <div className="mt-2 space-y-2 text-[13px]">
            <div className="flex items-center justify-between gap-3">
              <span className="text-[#667085]">Linked to order</span>
              <span className="font-medium text-[#027A48]">
                {formatCurrency(orderAmount)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-[#667085]">{paymentLine}</span>
              <span className="text-[#344054]">{formatCurrency(amount)}</span>
            </div>
            {selectedRefundDetail?.gateway_message ? (
              <p className="text-[12px] leading-4 text-[#98A2B3]">
                {selectedRefundDetail.gateway_message}
              </p>
            ) : null}
          </div>
        </section>

        <section>
          <h3 className="text-[13px] font-semibold text-[#101828]">Checks</h3>
          <ul className="mt-2 space-y-1.5 text-[13px] text-[#344054]">
            <li className="flex items-start gap-2">
              <Check className="mt-0.5 size-4 text-[#027A48]" />
              Second charge has no order attached
            </li>
            <li className="flex items-start gap-2">
              <Check className="mt-0.5 size-4 text-[#027A48]" />
              No earlier refund on this order
            </li>
            <li className="flex items-start gap-2 text-[#667085]">
              Customer history loaded from this refund
            </li>
          </ul>
        </section>

        {mode === "reject" ? (
          <section className="space-y-3 rounded-xl border border-[#EAECF0] p-3">
            <p className="text-[13px] font-semibold text-[#101828]">Reason</p>
            {REJECT_REFUND_REASONS.map((item) => (
              <label key={item} className="flex items-center gap-2 text-[13px] text-[#344054]">
                <input
                  type="radio"
                  name="reject-reason"
                  className="size-4 accent-primary"
                  checked={reason === item}
                  onChange={() => setReason(item)}
                />
                {item}
              </label>
            ))}
            <Textarea
              className="min-h-20"
              placeholder="Message to customer (optional)"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </section>
        ) : null}
      </div>

      <div className="flex items-center justify-end gap-2 border-t border-[#EAECF0] px-5 py-4">
        {mode === "reject" ? (
          <>
            <Button variant="outline" className="h-10 rounded-lg" onClick={() => setMode("view")}>
              Back
            </Button>
            <Button
              className="h-10 rounded-lg bg-[#D92D20] text-white hover:bg-[#D92D20]/90"
              disabled={refundActionLoading}
              onClick={() => void handleReject()}
            >
              Reject refund
            </Button>
          </>
        ) : status.key === "waiting" ? (
          <>
            <Button variant="outline" className="h-10 rounded-lg" onClick={() => setMode("reject")}>
              Reject
            </Button>
            <Button
              className="btn-primary h-10 rounded-lg"
              disabled={refundActionLoading}
              onClick={() => void handleApprove()}
            >
              Approve {formatCurrency(amount)}
            </Button>
          </>
        ) : status.key === "approved" ? (
          <>
            <Button variant="outline" className="h-10 rounded-lg" onClick={onClose}>
              Close
            </Button>
            <Button
              className="btn-primary h-10 rounded-lg"
              disabled={refundActionLoading}
              onClick={() => void handleProcess()}
            >
              Process refund
            </Button>
          </>
        ) : status.key === "rejected" ? (
          <>
            <Button variant="outline" className="h-10 rounded-lg" onClick={onClose}>
              Close
            </Button>
            <Button
              className="btn-primary h-10 rounded-lg"
              disabled={refundActionLoading}
              onClick={() => void handleReopen()}
            >
              Reopen
            </Button>
          </>
        ) : (
          <Button className="h-10 rounded-lg btn-primary" onClick={onClose}>
            Close
          </Button>
        )}
      </div>
    </SlideOver>
  );
}
