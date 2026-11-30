"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Check, CircleCheck, CircleX, X } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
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

const FALLBACK_WAITING_CHECKS = [
  "Commission comes from 46 delivered orders since 14 Oct",
  "No open refunds on his orders",
  `3 orders still in progress. ${formatNaira(6150)} commission is pending and not included`,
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
  const [forcedDecline, setForcedDecline] = useState(false);
  const [reasonId, setReasonId] = useState("amount_exceeds_balance");
  const [message, setMessage] = useState("");
  const [detail, setDetail] = useState<Withdrawal | null>(withdrawal);

  useEffect(() => {
    if (!isOpen || !withdrawal) return;
    const exceeds = Boolean(withdrawal.exceeds_balance);
    const startDecline = exceeds || withdrawal.can_approve === false;
    setMode(startDecline ? "decline" : "review");
    setForcedDecline(startDecline);
    setReasonId("amount_exceeds_balance");
    setDetail(withdrawal);
    const extra = MOCK_WITHDRAWAL_EXTRAS[0];
    const openingBalance = num(
      withdrawal.rep_balance ?? (withdrawal as { balance?: number }).balance,
      extra.balance,
    );
    setMessage(
      withdrawal.suggested_decline_message ||
        `Your balance is ${formatNaira(openingBalance)}. Send a new request for ${formatNaira(openingBalance)} or less and we will pay it today.`,
    );
    void fetchWithdrawal(withdrawal.id).then((full) => {
      if (full) setDetail(full);
    });
  }, [isOpen, withdrawal, fetchWithdrawal]);

  useEffect(() => {
    if (!detail) return;
    if (detail.suggested_decline_message) {
      setMessage(detail.suggested_decline_message);
    }
    const firstReason = detail.decline_reasons?.[0]?.value;
    if (firstReason) setReasonId(firstReason);
    if (detail.exceeds_balance || detail.can_approve === false) {
      setForcedDecline(true);
      setMode("decline");
    }
  }, [detail]);

  if (!withdrawal) return null;

  const extra = MOCK_WITHDRAWAL_EXTRAS[0];
  const source = detail || withdrawal;
  const name = source?.user?.name || "Unknown";
  const amount = num(source?.amount);
  const balance = num(
    source?.rep_balance ?? (source as { balance?: number }).balance,
    extra.balance,
  );
  const shortfall = num(
    source?.shortfall_amount ?? source?.checks?.shortfall_amount,
    Math.max(0, amount - balance),
  );
  const knownBalance =
    source?.rep_balance ?? (source as { balance?: number }).balance;
  const exceeds =
    Boolean(source?.exceeds_balance) ||
    source?.checks?.balance_sufficient === false ||
    (knownBalance != null && amount > num(knownBalance));
  const leftAfter = num(source?.balance_after, Math.max(0, balance - amount));
  const pay = payToDetails(source?.pay_to, extra);
  const label = withdrawalStatusLabel(
    source?.status || "",
    source?.display_status,
    exceeds,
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
  const position = source?.user?.position?.trim() || "Sales-rep";
  const firstName = name.split(" ")[0];
  const isClosed = label === "Paid" || label === "Declined";
  const canApprove = source?.can_approve !== false && !isClosed && !exceeds;
  const canDecline = source?.can_decline !== false && !isClosed;
  const declineReasons =
    source?.decline_reasons?.length
      ? source.decline_reasons.map((reason) => ({
          id: reason.value,
          label: reason.label,
        }))
      : FALLBACK_DECLINE_REASONS;
  const bankVerified = source?.checks?.bank_details_verified;
  const nameCheck =
    bankVerified === false ? "Bank details unverified" : "Matches the rep's name";
  const checkItems = buildCheckItems(source, {
    exceeds,
    shortfall,
    amount,
    bankVerified,
  });
  const pillTone =
    label === "Paid"
      ? "success"
      : label === "Declined" || label === "More than balance"
        ? "danger"
        : "warning";
  const showingDecline = mode === "decline" && canDecline && !isClosed;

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
      declineReasons.find((r) => r.id === reasonId)?.label ||
      reasonId ||
      "Declined";
    const ok = await rejectWithdrawal(withdrawal.id, reason, message);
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
        className="fixed inset-y-0 right-0 left-auto top-0 flex h-screen w-full max-w-[420px] translate-x-0 translate-y-0 flex-col gap-0 overflow-y-auto rounded-none border-l border-[#E4E6EB] p-0 sm:max-w-[420px]"
      >
        <div className="px-5 pt-4">
          <div className="flex items-start justify-between gap-3">
            <p className="text-[12px] text-[#667085]">
              {reference} · requested {requested}
            </p>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-[#667085] hover:bg-[#F9FAFB]"
              aria-label="Close"
            >
              <X className="size-4" />
            </button>
          </div>
          <div className="mt-1 flex items-center gap-2">
            <DialogTitle className="text-[18px] font-semibold text-[#101828]">
              Withdrawal request
            </DialogTitle>
            <StatusPill label={label} tone={pillTone} />
          </div>
        </div>

        <div className="flex-1 px-5 py-5">
          <div className="flex items-start justify-between gap-3">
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
              className="shrink-0 pt-1 text-[13px] font-medium text-primary"
              onClick={() => {
                if (source?.user?.id) {
                  onClose();
                  router.push(`/user/${source.user.id}`);
                }
              }}
            >
              Profile
            </button>
          </div>

          <p className="mt-5 text-center text-[12px] text-[#667085]">
            Amount requested
          </p>
          <p className="mt-1 text-center text-[32px] font-semibold tracking-tight text-[#101828]">
            {formatNaira(amount)}
          </p>
          {exceeds ? (
            <p className="mt-1 text-center text-[13px] text-[#D92D20]">
              Balance is only {formatNaira(balance)}
            </p>
          ) : (
            <p className="mt-1 text-center text-[13px] text-[#667085]">
              Balance {formatNaira(balance)} · left after this {formatNaira(leftAfter)}
            </p>
          )}

          <div className="mt-6">
            <p className="mb-1 text-[15px] font-semibold text-[#101828]">Pay to</p>
            <InfoRow label="Bank" value={pay.bank} />
            <InfoRow
              label="Account"
              value={`${pay.accountName.toUpperCase()} · ${pay.masked}`}
            />
            <InfoRow
              label="Name check"
              value={nameCheck}
              icon={
                bankVerified === false ? (
                  <CircleX className="size-4 text-[#D92D20]" />
                ) : (
                  <Check className="size-4 text-[#12B76A]" strokeWidth={2.5} />
                )
              }
              valueClass={
                bankVerified === false ? "text-[#D92D20]" : "text-[#027A48]"
              }
            />
          </div>

          <div className="mt-5">
            <p className="text-[15px] font-semibold text-[#101828]">Checks</p>
            <ul className="mt-2 space-y-2">
              {checkItems.map((item) => (
                <li
                  key={item.text}
                  className={cn(
                    "flex items-start gap-2 text-[13px] leading-5",
                    item.tone === "danger" ? "text-[#D92D20]" : "text-[#344054]",
                  )}
                >
                  {item.tone === "danger" ? (
                    <CircleX className="mt-0.5 size-4 shrink-0 text-[#F04438]" />
                  ) : (
                    <CircleCheck className="mt-0.5 size-4 shrink-0 text-[#12B76A]" />
                  )}
                  {item.text}
                </li>
              ))}
            </ul>
          </div>

          {showingDecline ? (
            <div className="mt-6 space-y-4">
              <p className="text-[13px] font-medium text-[#344054]">
                Reason for declining{" "}
                <span className="text-[#D92D20]">*</span>
              </p>
              <RadioGroup value={reasonId} onValueChange={setReasonId}>
                {declineReasons.map((reason) => (
                  <Label
                    key={reason.id}
                    htmlFor={`decline-${reason.id}`}
                    className={cn(
                      "flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 text-[13px] font-normal text-[#344054]",
                      reasonId === reason.id
                        ? "border-primary"
                        : "border-[#E4E6EB]",
                    )}
                  >
                    <RadioGroupItem
                      id={`decline-${reason.id}`}
                      value={reason.id}
                      className="accent-primary"
                    />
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
                  className="min-h-[88px] rounded-xl border-[#E4E6EB] text-[13px] shadow-none"
                />
              </div>
            </div>
          ) : null}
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
          <div className="sticky bottom-0 flex gap-3 border-t border-[#E4E6EB] bg-white px-5 py-4">
            {showingDecline ? (
              <>
                <Button
                  type="button"
                  variant="outline"
                  className="h-10 flex-1 rounded-lg border-[#E4E6EB] text-[13px] text-[#344054]"
                  onClick={() => {
                    if (forcedDecline) onClose();
                    else setMode("review");
                  }}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  className="h-10 flex-1 rounded-lg bg-[#D92D20] text-[13px] text-white hover:bg-[#B42318]"
                  disabled={acting}
                  onClick={() => void handleDecline()}
                >
                  {acting ? "Declining…" : "Decline request"}
                </Button>
              </>
            ) : (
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
                    onClick={() => void handleApprove()}
                  >
                    {acting
                      ? "Paying…"
                      : `Approve and pay ${formatNairaCompact(amount)}`}
                  </Button>
                ) : null}
              </>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function InfoRow({
  label,
  value,
  valueClass,
  icon,
}: {
  label: string;
  value: string;
  valueClass?: string;
  icon?: ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-4 py-1.5 text-[13px]">
      <span className="text-[#667085]">{label}</span>
      <span className={cn("inline-flex items-center gap-1 text-right text-[#101828]", valueClass)}>
        {icon}
        {value}
      </span>
    </div>
  );
}

function buildCheckItems(
  source: Withdrawal,
  opts: {
    exceeds: boolean;
    shortfall: number;
    amount: number;
    bankVerified?: boolean;
  },
): Array<{ text: string; tone?: "danger" }> {
  const refunds = source.checks?.open_refunds_count;
  const refundLine =
    refunds == null
      ? "No open refunds on his orders"
      : refunds === 0
        ? "No open refunds on his orders"
        : `${refunds} open refund${refunds === 1 ? "" : "s"} on his orders`;

  if (opts.exceeds) {
    return [
      {
        text: `Requested ${formatNaira(opts.shortfall || opts.amount)} more than he has earned`,
        tone: "danger",
      },
      { text: refundLine },
      {
        text:
          opts.bankVerified === false
            ? "Bank details unverified"
            : "Bank details verified",
        tone: opts.bankVerified === false ? "danger" : undefined,
      },
    ];
  }

  const lines = withdrawalCheckLines(source.checks);
  return (lines ?? FALLBACK_WAITING_CHECKS).map((text) => ({ text }));
}
