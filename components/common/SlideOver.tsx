"use client";

import * as React from "react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

type SlideOverProps = {
  open: boolean;
  onClose: () => void;
  title?: string;
  className?: string;
  widthClass?: string;
  children: React.ReactNode;
};

export function SlideOver({
  open,
  onClose,
  title,
  className,
  widthClass = "sm:max-w-[480px]",
  children,
}: SlideOverProps) {
  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent
        showCloseButton={false}
        aria-describedby={undefined}
        className={cn(
          "fixed inset-y-0 right-0 left-auto top-0! flex h-screen max-h-screen w-full max-w-[calc(100%-1rem)] translate-x-0! translate-y-0! flex-col gap-0 overflow-hidden rounded-none border-l p-0 data-[state=open]:slide-in-from-right data-[state=closed]:slide-out-to-right data-[state=open]:zoom-in-100 data-[state=closed]:zoom-out-100",
          widthClass,
          className,
        )}
      >
        {title ? <DialogTitle className="sr-only">{title}</DialogTitle> : null}
        {children}
      </DialogContent>
    </Dialog>
  );
}
