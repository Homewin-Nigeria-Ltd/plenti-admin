"use client";

import { useEffect, useState, type FormEvent } from "react";
import { X } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAffiliatesStore } from "@/store/sales/useAffiliatesStore";

type Props = {
  open: boolean;
  onClose: () => void;
};

function slugify(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/^plenti\.link\//, "")
    .replace(/[^a-z0-9-]/g, "");
}

export function AddAffiliateModal({ open, onClose }: Props) {
  const createAffiliate = useAffiliatesStore((s) => s.createAffiliate);
  const acting = useAffiliatesStore((s) => s.acting);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [handle, setHandle] = useState("");
  const [handleTouched, setHandleTouched] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName("");
    setPhone("");
    setEmail("");
    setHandle("");
    setHandleTouched(false);
  }, [open]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const slug = slugify(handle) || slugify(name.split(/\s+/)[0] ?? "");
    if (!name.trim() || !phone.trim() || !email.trim() || !slug) {
      toast.error("Fill in name, phone, email and link handle.");
      return;
    }
    try {
      const ok = await createAffiliate({
        name: name.trim(),
        phone: phone.trim(),
        email: email.trim(),
        slug,
      });
      if (ok) {
        toast.success("Sales affiliate created successfully.");
        onClose();
      }
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : "Failed to add affiliate");
    }
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="max-h-[92vh] w-[95vw] max-w-[480px] gap-0 overflow-y-auto rounded-2xl p-0 sm:max-w-[480px]"
      >
        <div className="flex items-start justify-between px-6 pt-5">
          <div>
            <DialogTitle className="text-[18px] font-semibold text-[#101828]">
              Add affiliate
            </DialogTitle>
            <DialogDescription className="mt-1 text-[13px] text-[#667085]">
              For people who are not on a sales team. They sign in with their email.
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

        <form onSubmit={(e) => void submit(e)} className="space-y-4 px-6 py-5">
          <div>
            <Label className="text-[13px] font-medium text-[#344054]">Full name</Label>
            <Input
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (!handleTouched) {
                  setHandle(slugify(e.target.value.split(/\s+/)[0] ?? ""));
                }
              }}
              className="mt-1.5 h-11 rounded-lg border-[#D0D5DD] text-[13px] shadow-none"
              placeholder="Ifeoma Okoro"
            />
          </div>
          <div>
            <Label className="text-[13px] font-medium text-[#344054]">Phone number</Label>
            <Input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="mt-1.5 h-11 rounded-lg border-[#D0D5DD] text-[13px] shadow-none"
              placeholder="0815 220 6633"
            />
          </div>
          <div>
            <Label className="text-[13px] font-medium text-[#344054]">Email</Label>
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1.5 h-11 rounded-lg border-[#D0D5DD] text-[13px] shadow-none"
              placeholder="ifeoma.okoro@gmail.com"
            />
          </div>
          <div>
            <Label className="text-[13px] font-medium text-[#344054]">Link handle</Label>
            <div className="mt-1.5 flex h-11 items-center rounded-lg border border-[#D0D5DD] bg-white px-3">
              <span className="shrink-0 text-[13px] text-[#667085]">plenti.link/</span>
              <input
                value={handle}
                onChange={(e) => {
                  setHandleTouched(true);
                  setHandle(slugify(e.target.value));
                }}
                className="h-full min-w-0 flex-1 bg-transparent text-[13px] text-[#101828] outline-none"
                placeholder="ifeoma"
              />
            </div>
            <p className="mt-1.5 text-[12px] text-[#98A2B3]">
              This becomes their personal download link.
            </p>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              className="btn-outline h-10 rounded-lg px-4 text-[13px] font-medium shadow-none"
              onClick={onClose}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={acting}
              className="btn-primary h-10 rounded-lg px-4 text-[13px] font-medium"
            >
              Add affiliate
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
