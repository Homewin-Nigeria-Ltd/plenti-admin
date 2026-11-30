"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { useWithdrawalsStore, type Withdrawal } from "@/store/sales/useWithdrawalsStore";
import { SalesAvatar, StatusPill } from "./SalesPrimitives";
import {
  MOCK_WITHDRAWAL_EXTRAS,
  formatNaira,
  formatNairaCompact,
  num,
  payToDetails,
  relativeTime,
  teamNameOf,
  withdrawalCheckLines,
  withdrawalStatusLabel,
} from "./salesView";

type ReviewWithdrawalModalProps = {
  isOpen: boolean;
  onClose: () => void;
  withdrawal: Withdrawal | null;
  onDone?: () => void;
};

const FALLBACK_DECLINE_REASONS = [
  { id: "amount_exceeds_balance", label: "Amount is more than the balance" },
  { id: "bank_details_mismatch", label: "Bank details don't match" },
  { id: "commission_under_review", label: "Commission is under review" },
  { id: "other", label: "Something else" },
];

export function ReviewWithdrawalModal({
  isOpen,
  onClose,
  withdrawal,
  onDone,
}: ReviewWithdrawalModalProps) {
  const router = useRouter();
  const { approveWithdrawal, rejectWithdrawal, acting, fetchWithdrawal } =
    useWithdrawalsStore();
  const [mode, setMode] = useState<"review" | "decline">("review");
  const [reasonId, setReasonId] = useState("amount_exceeds_balance");
  const [message, setMessage] = useState("");
  const [detail, setDetail] = useState<Withdrawal | null>(withdrawal);

  useEffect(() => {
    if (!isOpen) return;
    setMode("review");
    setReasonId("amount_exceeds_balance");
    setDetail(withdrawal);
    if (withdrawal?.id) {
      void fetchWithdrawal(withdrawal.id).then((full) => {
        if (full) setDetail(full);
      });
    }
  }, [isOpen, withdrawal, fetchWithdrawal]);

  useEffect(() => {
    const extra = MOCK_WITHDRAWAL_EXTRAS[0];
    const balance = num(detail?.rep_balance ?? (detail as any)?.balance, extra.balance);
    setMessage(
      detail?.suggested_decline_message ||
        `Your balance is ${formatNaira(balance)}. Send a new request for ${formatNaira(balance)} or less and we will pay it today.`,
    );
    const firstReason = detail?.decline_reasons?.[0]?.value;
    if (firstReason) setReasonId(firstReason);
  }, [detail]);

  if (!withdrawal) return null;

  const extra = MOCK_WITHDRAWAL_EXTRAS[0];
  const source = detail || withdrawal;
  const name = source?.user?.name || "Unknown";
  const amount = num(source?.amount);
  const balance = num(source?.rep_balance ?? (source as any)?.balance, extra.balance);
  const shortfall = num(source?.shortfall_amount ?? source?.checks?.shortfall_amount);
  const pay = payToDetails(source?.pay_to, extra);
  const bank = pay.bank;
  const accountName = pay.accountName;
  const last4 = pay.last4;
  const label = withdrawalStatusLabel(
    source?.status || "",
    source?.display_status,
    Boolean(source?.exceeds_balance),
  );
  const requested =
    source?.requested_at_human ||
    relativeTime(source?.requested_at) ||
    extra.requested;
  const reference = source?.reference || `WD-${withdrawal.id}`;
  const team =
    teamNameOf(source?.user, "") ||
    teamNameOf(source, "") ||
    (typeof source?.user?.team === "string" ? source.user.team : "") ||
    "Port Harcourt";
  const position = source?.user?.position?.trim() || "Sales rep";
  const firstName = name.split(" ")[0];
  const isClosed = label === "Paid" || label === "Declined";
  const canApprove = source?.can_approve !== false && !isClosed;
  const canDecline = source?.can_decline !== false && !isClosed;
  const declineReasons =
    source?.decline_reasons?.length
      ? source.decline_reasons.map((reason) => ({
          id: reason.value,
          label: reason.label,
        }))
      : FALLBACK_DECLINE_REASONS;
  const checkLines = withdrawalCheckLines(source?.checks) ?? [
    "Commission comes from 46 delivered orders since 14 Oct",
    "No open refunds or lost orders",
    `3 orders still in progress. ${formatNaira(6150)} commission is pending and not included`,
  ];
  const bankVerified = source?.checks?.bank_details_verified;
  const nameCheck =
    bankVerified === false ? "Bank details unverified" : "Matches the rep's name";

  const handleApprove = async () => {
    const ok = await approveWithdrawal(withdrawal.id);
    if (ok) {
      toast.success("Withdrawal approved");
      onDone?.();
      onClose();
    } else {
      toast.error("Could not approve this request");
    }
  };

  const handleDecline = async () => {
    const reason =
      declineReasons.find((r) => r.id === reasonId)?.label || "Declined";
    const ok = await rejectWithdrawal(withdrawal.id, `${reason}. ${message}`.trim());
    if (ok) {
      toast.success("Withdrawal declined");
      onDone?.();
      onClose();
    } else {
      toast.error("Could not decline this request");
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="fixed inset-y-0 right-0 left-auto top-0 flex h-screen w-full max-w-[440px] translate-x-0 translate-y-0 flex-col gap-0 overflow-y-auto rounded-none border-l border-[#E4E6EB] p-0 sm:max-w-[440px]"
      >
        <div className="flex items-center justify-between border-b border-[#E4E6EB] px-5 py-4">
          <div>
            <p className="text-[12px] text-[#667085]">{reference}</p>
            <DialogTitle className="text-[16px] font-semibold text-[#101828]">
              Withdrawal request
            </DialogTitle>
          </div>
          <div className="flex items-center gap-2">
            <StatusPill
              label={
                mode === "decline" && reasonId.includes("amount")
                  ? "More than balance"
                  : label
              }
              tone={
                label === "Paid"
                  ? "success"
                  : label === "Declined"
                    ? "danger"
                    : "warning"
              }
            />
            <button
              type="button"
              onClick={onClose}
              className="inline-flex size-8 items-center justify-center rounded-lg text-[#667085] hover:bg-[#F9FAFB]"
              aria-label="Close"
            >
              <X className="size-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 px-5 py-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <SalesAvatar name={name} src={source?.user?.avatar_url} size="lg" />
              <div>
                <p className="text-[15px] font-semibold text-[#101828]">{name}</p>
                <p className="text-[12px] text-[#667085]">
                  {position} · {team}
                </p>
              </div>
            </div>
            <button
              type="button"
              className="text-[13px] font-medium text-primary"
              onClick={() => {
                if (source?.user?.id) {
                  router.push(`/sales/team-members/${source.user.id}`);
                }
              }}
            >
              Profile
            </button>
          </div>

          <p className="mt-6 text-center text-[32px] font-semibold tracking-tight text-[#101828]">
            {formatNaira(amount)}
          </p>
          <p className="text-center text-[13px] text-[#667085]">
            Balance {formatNaira(balance)} · requested {requested}
          </p>
          {source?.exceeds_balance || shortfall > 0 ? (
            <p className="mt-1 text-center text-[12px] text-[#D92D20]">
              Shortfall {formatNaira(shortfall)}
            </p>
          ) : null}

          <div className="mt-6 space-y-4">
            <div>
              <p className="text-[12px] font-medium text-[#667085]">Pay to</p>
              <div className="mt-1 flex items-center justify-between">
                <p className="text-[14px] font-medium text-[#101828]">{bank}</p>
                <p className="text-[13px] text-[#344054]">{last4}</p>
              </div>
              <p className="text-[13px] text-[#667085]">{accountName}</p>
            </div>

            <div className="flex items-center justify-between rounded-lg bg-[#F9FAFB] px-3 py-2">
              <p className="text-[13px] text-[#344054]">Name check</p>
              <p
                className={`text-[13px] font-medium ${
                  bankVerified === false ? "text-[#D92D20]" : "text-[#027A48]"
                }`}
              >
                {nameCheck}
              </p>
            </div>
          </div>

          {mode === "review" ? (
            <div className="mt-6">
              <p className="text-[13px] font-semibold text-[#101828]">Checks</p>
              <ul className="mt-3 space-y-2 text-[13px] text-[#344054]">
                {checkLines.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </div>
          ) : (
            <div className="mt-6 space-y-4">
              <p className="text-[13px] font-semibold text-[#101828]">
                Reason for declining
              </p>
              <RadioGroup value={reasonId} onValueChange={setReasonId} className="space-y-2">
                {declineReasons.map((reason) => (
                  <Label
                    key={reason.id}
                    htmlFor={`decline-${reason.id}`}
                    className="flex items-center gap-2 rounded-lg border border-[#E4E6EB] px-3 py-2.5 text-[13px] font-normal text-[#344054]"
                  >
                    <RadioGroupItem id={`decline-${reason.id}`} value={reason.id} />
                    {reason.label}
                  </Label>
                ))}
              </RadioGroup>
              <div>
                <p className="mb-1.5 text-[13px] text-[#344054]">
                  Message to {firstName}
                </p>
                <Textarea
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="min-h-24 rounded-lg border-[#E4E6EB] text-[13px] shadow-none"
                />
              </div>
            </div>
          )}
        </div>

        {isClosed || (!canApprove && !canDecline) ? (
          <div className="sticky bottom-0 border-t border-[#E4E6EB] bg-white px-5 py-4">
            {source?.rejection_reason ? (
              <p className="mb-3 text-[13px] text-[#344054]">
                Reason: {source.rejection_reason}
              </p>
            ) : null}
            <Button
              type="button"
              variant="outline"
              className="h-10 w-full rounded-lg border-[#E4E6EB] text-[13px] text-[#344054]"
              onClick={onClose}
            >
              Close
            </Button>
          </div>
        ) : (
          <div className="sticky bottom-0 flex gap-2 border-t border-[#E4E6EB] bg-white px-5 py-4">
            {mode === "review" ? (
              <>
                {canDecline ? (
                  <Button
                    type="button"
                    variant="outline"
                    className="h-10 flex-1 rounded-lg border-[#E4E6EB] text-[13px] text-[#D92D20]"
                    onClick={() => setMode("decline")}
                  >
                    Decline
                  </Button>
                ) : null}
                {canApprove ? (
                  <Button
                    type="button"
                    className="h-10 flex-1 rounded-lg bg-primary text-[13px] text-white hover:bg-primary/90"
                    disabled={acting}
                    onClick={handleApprove}
                  >
                    {acting ? "Paying..." : `Approve and pay ${formatNairaCompact(amount)}`}
                  </Button>
                ) : null}
              </>
            ) : (
              <>
                <Button
                  type="button"
                  variant="outline"
                  className="h-10 flex-1 rounded-lg border-[#E4E6EB] text-[13px] text-[#344054]"
                  onClick={() => setMode("review")}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  className="h-10 flex-1 rounded-lg bg-[#D92D20] text-[13px] text-white hover:bg-[#D92D20]/90"
                  disabled={acting}
                  onClick={handleDecline}
                >
                  {acting ? "Declining..." : "Decline request"}
                </Button>
              </>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
