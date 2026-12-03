"use client";

import type { ReactNode } from "react";
import { Check, X } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { SalesAvatar } from "./SalesPrimitives";
import { formatNairaCompact } from "./salesView";
import { useAffiliatesStore } from "@/store/sales/useAffiliatesStore";

export type ConvertMember = {
  id: number;
  name: string;
  avatarUrl?: string | null;
  team: string;
  orders: number;
  commission: number;
  handle: string;
};

type Props = {
  member: ConvertMember | null;
  open: boolean;
  onClose: () => void;
  onConverted?: () => void;
};

export function MakeAffiliateModal({ member, open, onClose, onConverted }: Props) {
  const makeAffiliate = useAffiliatesStore((s) => s.makeAffiliate);
  const acting = useAffiliatesStore((s) => s.acting);

  if (!member) return null;

  const firstName = member.name.trim().split(/\s+/)[0] || member.name;
  const handle = member.handle || firstName.toLowerCase();

  const submit = async () => {
    try {
      const ok = await makeAffiliate(member.id);
      if (ok) {
        toast.success(`${member.name} is now a sales affiliate.`);
        onConverted?.();
        onClose();
      }
    } catch (error: unknown) {
      toast.error(
        error instanceof Error ? error.message : "Failed to convert to affiliate",
      );
    }
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="max-h-[92vh] w-[95vw] max-w-[520px] gap-0 overflow-y-auto rounded-2xl p-0 sm:max-w-[520px]"
      >
        <div className="flex items-start justify-between px-6 pt-5">
          <div>
            <DialogTitle className="text-[18px] font-semibold text-[#101828]">
              Make {member.name} a sales affiliate?
            </DialogTitle>
            <DialogDescription className="mt-1 text-[13px] text-[#667085]">
              Same person, new account type. You can switch it back later.
            </DialogDescription>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex size-8 items-center justify-center rounded-full bg-primary/10 text-primary"
            aria-label="Close"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="space-y-5 px-6 py-5">
          <div className="flex items-center gap-3 rounded-xl border border-[#EAECF0] px-4 py-3">
            <SalesAvatar name={member.name} src={member.avatarUrl} />
            <div>
              <p className="text-[13px] font-semibold text-[#101828]">{member.name}</p>
              <p className="text-[12px] text-[#667085]">
                Sales rep · {member.team} · {member.orders} orders ·{" "}
                {formatNairaCompact(member.commission)} commission
              </p>
            </div>
          </div>

          <div>
            <p className="text-[11px] font-semibold tracking-wide text-[#98A2B3]">
              WHAT CHANGES
            </p>
            <ul className="mt-2 space-y-2">
              <ChangeRow>They move from Team Members to Affiliates</ChangeRow>
              <ChangeRow>
                They sign in on the affiliate login, web and app, with the same email
              </ChangeRow>
              <ChangeRow>
                Commission follows the affiliate rate, not team targets
              </ChangeRow>
            </ul>
          </div>

          <div>
            <p className="text-[11px] font-semibold tracking-wide text-[#98A2B3]">
              WHAT STAYS
            </p>
            <ul className="mt-2 space-y-2">
              <ChangeRow>
                Their download link, plenti.link/{handle}, and its stats
              </ChangeRow>
              <ChangeRow>Installs, sign ups and commission earned so far</ChangeRow>
              <ChangeRow>Any withdrawal already in review</ChangeRow>
            </ul>
          </div>

          <div className="flex items-start gap-2.5 rounded-xl border border-[#FEF0C7] bg-[#FFFAEB] px-3 py-3">
            <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-[#FEF0C7] text-[12px] font-semibold text-[#B54708]">
              !
            </span>
            <p className="text-[13px] leading-5 text-[#344054]">
              They leave the Leader Board and stop getting targets. We email them the
              new sign in link.
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 px-6 pb-5">
          <Button
            type="button"
            variant="outline"
            className="btn-outline h-10 rounded-lg px-4 text-[13px] font-medium shadow-none"
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button
            type="button"
            disabled={acting}
            className="btn-primary h-10 rounded-lg px-4 text-[13px] font-medium"
            onClick={() => void submit()}
          >
            Make affiliate
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function ChangeRow({ children }: { children: ReactNode }) {
  return (
    <li className="flex items-start gap-2 text-[13px] leading-5 text-[#344054]">
      <Check className="mt-0.5 size-4 shrink-0 text-[#12B76A]" />
      <span>{children}</span>
    </li>
  );
}
