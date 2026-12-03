"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useRiderStore } from "@/store/useRiderStore";
import type { OrderAssignment } from "@/types/RiderTypes";
import * as React from "react";
import { toast } from "sonner";

type Props = {
  assignment: OrderAssignment | null;
  open: boolean;
  onClose: () => void;
  onAssigned?: () => void;
};

export function AssignBroadcastModal({ assignment, open, onClose, onAssigned }: Props) {
  const riders = useRiderStore((state) => state.riders);
  const reassignDelivery = useRiderStore((state) => state.reassignDelivery);
  const [riderId, setRiderId] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (open) setRiderId("");
  }, [open]);

  if (!assignment) return null;

  const handleAssign = async () => {
    const id = Number(riderId);
    if (!id) {
      toast.error("Choose a rider");
      return;
    }
    setSaving(true);
    try {
      const ok = await reassignDelivery(assignment.plenti_delivery_id, id);
      if (ok) {
        onAssigned?.();
        onClose();
      } else toast.error("Failed to assign rider");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to assign rider");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="max-w-[420px] p-0 sm:max-w-[420px]" showCloseButton={false}>
        <DialogHeader className="px-6 pt-6">
          <DialogTitle className="text-[18px] font-semibold text-[#101828]">
            Assign {assignment.order_number}
          </DialogTitle>
          <DialogDescription className="text-[13px] text-[#667085]">
            Pick a free rider for this broadcast
          </DialogDescription>
        </DialogHeader>
        <div className="px-6 py-4">
          <select
            value={riderId}
            onChange={(event) => setRiderId(event.target.value)}
            className="h-11 w-full rounded-lg border border-[#D0D5DD] bg-white px-3 text-[13px]"
          >
            <option value="">Select rider</option>
            {riders.map((rider) => (
              <option key={rider.id} value={rider.id}>
                {rider.name}
                {rider.warehouse_name ? ` · ${rider.warehouse_name}` : ""}
              </option>
            ))}
          </select>
        </div>
        <div className="flex justify-end gap-2 border-t border-[#EAECF0] px-6 py-4">
          <Button variant="outline" className="h-10 rounded-lg" onClick={onClose}>
            Cancel
          </Button>
          <Button className="btn-primary h-10 rounded-lg" disabled={saving} onClick={() => void handleAssign()}>
            {saving ? "Assigning…" : "Assign Rider"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
