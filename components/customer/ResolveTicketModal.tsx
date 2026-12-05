"use client";

import * as React from "react";
import { X } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { useSupportStore } from "@/store/useSupportStore";

const RESOLUTION_TYPES = [
  "Refund issued",
  "Item exchanged",
  "Answered the question",
  "No action needed",
] as const;

type Props = {
  isOpen: boolean;
  onClose: () => void;
  ticketId: number;
  ticketNumber: string;
  customerName: string;
  onResolved?: () => void;
};

export function ResolveTicketModal({
  isOpen,
  onClose,
  ticketId,
  ticketNumber,
  customerName,
  onResolved,
}: Props) {
  const { addTicketReply, updateTicketStatus, updatingStatus, addingReply } =
    useSupportStore();
  const [resolution, setResolution] = React.useState<string>("");
  const [note, setNote] = React.useState("");
  const [survey, setSurvey] = React.useState(true);

  const busy = updatingStatus || addingReply;
  const firstName = customerName.trim().split(/\s+/)[0] || "The customer";

  const reset = () => {
    setResolution("");
    setNote("");
    setSurvey(true);
  };

  const handleClose = () => {
    if (busy) return;
    reset();
    onClose();
  };

  const handleResolve = async () => {
    if (!resolution) {
      toast.error("Choose how this was solved");
      return;
    }
    const message = note.trim();
    if (message) {
      const replied = await addTicketReply(ticketId, message);
      if (!replied) {
        toast.error("Failed to send the closing note");
        return;
      }
    }
    const ok = await updateTicketStatus(ticketId, "resolved");
    if (!ok) {
      toast.error("Failed to resolve ticket");
      return;
    }
    toast.success(`${ticketNumber} resolved`);
    reset();
    onClose();
    onResolved?.();
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent
        className="w-[calc(100%-2rem)] max-w-120 gap-0 overflow-hidden rounded-2xl border-[#E4E6EB] p-0 sm:max-w-120"
        showCloseButton={false}
      >
        <div className="flex max-h-[90dvh] flex-col">
          <div className="flex items-start justify-between gap-3 px-6 pt-6">
            <div className="min-w-0">
              <DialogTitle className="text-[20px] font-semibold leading-7 text-[#101828]">
                Resolve {ticketNumber}
              </DialogTitle>
              <DialogDescription className="mt-0.5 text-[14px] text-[#667085]">
                {firstName} gets a message and a 1 question survey.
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

          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 pb-5 pt-5">
            <div>
              <p className="mb-2 text-[13px] font-medium text-[#101828]">
                How was it solved? <span className="text-[#D92D20]">*</span>
              </p>
              <div
                role="radiogroup"
                aria-label="Resolution type"
                className="grid grid-cols-1 gap-2.5 sm:grid-cols-2"
              >
                {RESOLUTION_TYPES.map((option) => {
                  const active = resolution === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setResolution(option)}
                      className={cn(
                        "flex h-11 items-center gap-2.5 rounded-xl border px-3.5 text-left text-[14px] transition-colors",
                        active
                          ? "border-primary bg-primary/5 font-medium text-[#101828]"
                          : "border-[#E4E6EB] bg-white text-[#344054] hover:bg-[#F9FAFB]",
                      )}
                    >
                      <span
                        className={cn(
                          "flex size-4 shrink-0 items-center justify-center rounded-full border",
                          active ? "border-primary" : "border-[#D0D5DD]",
                        )}
                      >
                        {active && <span className="size-2 rounded-full bg-primary" />}
                      </span>
                      {option}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label
                htmlFor="closing-note"
                className="mb-1.5 block text-[13px] font-medium text-[#101828]"
              >
                Closing note{" "}
                <span className="font-normal text-[#98A2B3]">
                  (sent to {firstName})
                </span>
              </label>
              <textarea
                id="closing-note"
                rows={4}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={`Glad we could sort this out, ${firstName}. Reply here if anything else comes up.`}
                className="w-full resize-none rounded-lg border border-[#E4E6EB] bg-white px-3 py-2.5 text-[14px] text-[#101828] outline-none placeholder:text-[#98A2B3] focus:border-[#98A2B3]"
              />
            </div>

            <div className="flex items-center justify-between gap-4 rounded-xl border border-[#E4E6EB] px-4 py-3">
              <div className="min-w-0">
                <p className="text-[14px] font-medium text-[#101828]">
                  Send satisfaction survey
                </p>
                <p className="text-[12px] text-[#667085]">
                  One question: was the problem fixed?
                </p>
              </div>
              <Switch
                checked={survey}
                onCheckedChange={setSurvey}
                aria-label="Send satisfaction survey"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-[#E4E6EB] px-6 py-4">
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={busy}
              className="h-10 rounded-lg border-[#E4E6EB] px-4 text-[14px] font-medium text-[#344054]"
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={() => void handleResolve()}
              disabled={busy || !resolution}
              className="h-10 rounded-lg bg-primary px-4 text-[14px] font-medium text-white hover:bg-primary/90 disabled:opacity-60"
            >
              {busy ? "Resolving..." : "Resolve ticket"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
