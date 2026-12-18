"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useUserStore } from "@/store/useUserStore";
import type { AdminUser, DeactivatePreview } from "@/types/UserTypes";
import { AlertCircle, Banknote, Lock, Monitor, Package } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";
type DeactivateUserModalProps = {
  user: AdminUser | null;
  open: boolean;
  onClose: () => void;
  onDeactivated?: () => void;
};

export function DeactivateUserModal({
  user,
  open,
  onClose,
  onDeactivated,
}: DeactivateUserModalProps) {
  const {
    fetchDeactivatePreview,
    deactivateUser,
    actingUser,
    users,
  } = useUserStore();
  const [preview, setPreview] = React.useState<DeactivatePreview | null>(null);
  const [transferTo, setTransferTo] = React.useState("");
  const [reason, setReason] = React.useState("");
  const [submitError, setSubmitError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open || !user) return;
    setReason("");
    setTransferTo("");
    setPreview(null);
    setSubmitError(null);
    void fetchDeactivatePreview(user.id).then((data) => {
      setPreview(data);
      if (data?.transfer_targets[0]) {
        setTransferTo(String(data.transfer_targets[0].id));
      }
    });
  }, [open, user, fetchDeactivatePreview]);

  if (!user) return null;

  const targets =
    preview?.transfer_targets?.length
      ? preview.transfer_targets
      : users
          .filter((item) => item.id !== user.id)
          .map((item) => ({
            id: item.id,
            name: item.name,
            team: item.team_name ?? item.warehouses ?? null,
          }));
  const customersCount = preview?.customers_count ?? 0;
  const openOrders = preview?.open_orders_count ?? 0;
  const commission = preview?.commission_amount ?? 0;
  const needsReassign =
    preview?.requires_reassignment ?? customersCount > 0;
  const roleLine =
    preview?.subtitle ||
    [preview?.role ?? user.role, preview?.team ?? user.team_name]
      .filter(Boolean)
      .join(" · ");

  const handleDeactivate = async () => {
    setSubmitError(null);
    if (needsReassign && !transferTo) {
      const msg = "Choose who should receive their customers";
      setSubmitError(msg);
      toast.error(msg);
      return;
    }
    try {
      const result = await deactivateUser(user.id, {
        reassign_to_user_id: transferTo ? Number(transferTo) : undefined,
        reason: reason.trim() || undefined,
      });
      toast.success(result.message || "User deactivated");
      onDeactivated?.();
      onClose();
    } catch (error) {
      const msg =
        error instanceof Error && error.message.trim()
          ? error.message
          : "Failed to deactivate user";
      setSubmitError(msg);
      toast.error(msg);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent
        className="w-[95vw] max-w-[480px] p-0 sm:max-w-[480px]"
        showCloseButton={false}
      >
        <DialogHeader className="px-6 pt-6">
          <div className="mb-3 flex size-10 items-center justify-center rounded-xl bg-[#FEF3F2]">
            <Lock className="size-5 text-[#D92D20]" />
          </div>
          <DialogTitle className="text-[18px] font-semibold text-[#101828]">
            Deactivate {preview?.name ?? user.name}?
          </DialogTitle>
          <DialogDescription className="text-[13px] text-[#667085]">
            {roleLine ? `${roleLine}. ` : null}
            You can turn the account back on later.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 px-6 py-2 text-[13px] text-[#344054]">
          {submitError ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-[#FECDCA] bg-[#FEF3F2] px-3 py-2.5 text-[13px] text-[#B42318]"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              <p>{submitError}</p>
            </div>
          ) : null}
          <p className="flex items-start gap-2">
            <Monitor className="mt-0.5 size-4 shrink-0 text-[#98A2B3]" />
            Logged out on every device now
          </p>
          <p className="flex items-start gap-2">
            <Package className="mt-0.5 size-4 shrink-0 text-[#98A2B3]" />
            {openOrders > 0
              ? `His ${openOrders} open order${openOrders === 1 ? "" : "s"} keep going`
              : "Open orders keep going"}
          </p>
          <p className="flex items-start gap-2">
            <Banknote className="mt-0.5 size-4 shrink-0 text-[#98A2B3]" />
            {commission > 0
              ? `${preview?.commission_formatted || `₦${commission.toLocaleString("en-US")}`} commission is still paid to him`
              : "Earned commission is still paid to him"}
          </p>

          <div className="pt-2">
            <Label className="text-[13px] text-[#344054]">
              Move his {customersCount || ""} customers to{" "}
              {needsReassign ? <span className="text-[#D92D20]">*</span> : null}
            </Label>
            <select
              value={transferTo}
              onChange={(event) => setTransferTo(event.target.value)}
              className="mt-1.5 h-11 w-full rounded-lg border border-[#D0D5DD] bg-white px-3 text-[13px]"
            >
              <option value="">Select a teammate</option>
              {targets.map((target) => (
                <option key={target.id} value={target.id}>
                  {target.name}
                  {target.team ? ` - ${target.team}` : ""}
                </option>
              ))}
            </select>
          </div>

          <div>
            <Label className="text-[13px] text-[#344054]">Reason</Label>
            <Textarea
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Left the company on 31 October."
              className="mt-1.5 min-h-20 rounded-lg"
            />
            <p className="mt-1 text-[12px] text-[#98A2B3]">Saved in the audit log</p>
          </div>
        </div>

        <div className="flex justify-end gap-2 border-t border-[#EAECF0] px-6 py-4">
          <Button type="button" variant="outline" className="h-10 rounded-lg" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="button"
            className="h-10 rounded-lg bg-[#D92D20] text-white hover:bg-[#B42318]"
            disabled={actingUser}
            onClick={handleDeactivate}
          >
            {actingUser ? "Deactivating…" : "Deactivate"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
