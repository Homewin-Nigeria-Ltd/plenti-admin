"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { Search, X } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useSupportStore } from "@/store/useSupportStore";
import { useAccountStore } from "@/store/useAccountStore";

const UserSearchSelect = dynamic(
  () =>
    import("@/components/customer/UserSearchSelect").then((mod) => ({
      default: mod.UserSearchSelect,
    })),
  { ssr: false, loading: () => <Skeleton className="h-10 w-full rounded-lg" /> },
);

type Props = {
  isOpen: boolean;
  onClose: () => void;
  ticketId: number;
  currentAssigneeId?: number | null;
};

export function AssignTicketModal({
  isOpen,
  onClose,
  ticketId,
  currentAssigneeId,
}: Props) {
  const account = useAccountStore((s) => s.account);
  const { assignTicket, assigningTicket } = useSupportStore();
  const [selected, setSelected] = React.useState<{
    id: number | null;
    name: string;
  }>({ id: null, name: "" });

  const handleClose = () => {
    if (assigningTicket) return;
    setSelected({ id: null, name: "" });
    onClose();
  };

  const submit = async (assigneeId: number | null) => {
    if (!assigneeId) {
      toast.error("Pick an admin to assign this ticket to");
      return;
    }
    if (assigneeId === currentAssigneeId) {
      toast.info("Ticket is already assigned to this admin");
      return;
    }
    const ok = await assignTicket(ticketId, assigneeId);
    if (ok) {
      toast.success("Ticket assigned");
      setSelected({ id: null, name: "" });
      onClose();
    } else {
      toast.error("Failed to assign ticket");
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent
        className="w-[calc(100%-2rem)] max-w-105 gap-0 rounded-2xl border-[#E4E6EB] p-0 sm:max-w-105"
        showCloseButton={false}
      >
        <div className="flex items-start justify-between gap-3 px-6 pt-6">
          <div>
            <DialogTitle className="text-[20px] font-semibold leading-7 text-[#101828]">
              Assign ticket
            </DialogTitle>
            <DialogDescription className="mt-0.5 text-[14px] text-[#667085]">
              Choose the admin who will handle this ticket.
            </DialogDescription>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close dialog"
            className="-mr-1 flex size-8 shrink-0 items-center justify-center rounded-lg text-[#667085] transition-colors hover:bg-[#F2F4F7]"
          >
            <X className="size-5" />
          </button>
        </div>

        <div className="space-y-3 px-6 pb-5 pt-5">
          <UserSearchSelect
            id="assignTicketTo"
            role="admin"
            source="support"
            label="Assign to"
            hideLabel
            compact
            leadingIcon={<Search className="size-4" />}
            placeholder="Search for an admin"
            value={{ userId: selected.id, userName: selected.name }}
            onSelect={(userId, userName) =>
              setSelected({ id: userId, name: userName })
            }
          />
          {account?.id && account.id !== currentAssigneeId ? (
            <button
              type="button"
              onClick={() => void submit(account.id)}
              disabled={assigningTicket}
              className="text-[13px] font-medium text-primary hover:underline disabled:opacity-60"
            >
              Assign to me ({account.name})
            </button>
          ) : null}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[#E4E6EB] px-6 py-4">
          <Button
            type="button"
            variant="outline"
            onClick={handleClose}
            disabled={assigningTicket}
            className="h-10 rounded-lg border-[#E4E6EB] px-4 text-[14px] font-medium text-[#344054]"
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={() => void submit(selected.id)}
            disabled={assigningTicket || !selected.id}
            className="h-10 rounded-lg bg-primary px-4 text-[14px] font-medium text-white hover:bg-primary/90 disabled:opacity-60"
          >
            {assigningTicket ? "Assigning..." : "Assign"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
