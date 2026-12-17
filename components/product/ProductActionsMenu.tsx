"use client";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Product } from "@/data/products";
import { cn } from "@/lib/utils";
import {
  Ellipsis,
  Eye,
  EyeOff,
  ExternalLink,
  Pencil,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { productShopHref } from "./productManagementView";

type ProductActionsMenuProps = {
  product: Product;
  canEditProducts: boolean;
  canDeleteProducts: boolean;
  canPublishProducts: boolean;
  isPublishing?: boolean;
  triggerClassName?: string;
  onEdit: () => void;
  onUnpublish: () => void;
  onPublish: () => void;
  onDelete: () => void;
};

export function ProductActionsMenu({
  product,
  canEditProducts,
  canDeleteProducts,
  canPublishProducts,
  isPublishing = false,
  triggerClassName,
  onEdit,
  onUnpublish,
  onPublish,
  onDelete,
}: ProductActionsMenuProps) {
  const isActive = product.status !== "Unavailable";
  const shopHref = productShopHref(product);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          className={cn("size-7 bg-white/90 shadow-sm", triggerClassName)}
          aria-label="Product actions"
        >
          <Ellipsis className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="w-48 rounded-xl border border-[#EAECF0] bg-white p-1 shadow-lg"
      >
        {canEditProducts ? (
          <DropdownMenuItem
            className="gap-2.5 rounded-lg px-2.5 py-2 text-[13px] text-[#344054]"
            onSelect={onEdit}
          >
            <Pencil className="size-4 text-[#667085]" />
            Edit product
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuItem
          className="gap-2.5 rounded-lg px-2.5 py-2 text-[13px] text-[#344054]"
          onSelect={() => {
            if (!shopHref) {
              toast.info("Shop link is not available for this product");
              return;
            }
            window.open(shopHref, "_blank", "noopener,noreferrer");
          }}
        >
          <ExternalLink className="size-4 text-[#667085]" />
          View in shop
        </DropdownMenuItem>
        {canPublishProducts ? (
          <DropdownMenuItem
            disabled={isPublishing}
            className="gap-2.5 rounded-lg px-2.5 py-2 text-[13px] text-[#344054]"
            onSelect={() => {
              if (isActive) onUnpublish();
              else void onPublish();
            }}
          >
            {isActive ? (
              <EyeOff className="size-4 text-[#667085]" />
            ) : (
              <Eye className="size-4 text-[#667085]" />
            )}
            {isActive ? "Unpublish" : "Publish"}
          </DropdownMenuItem>
        ) : null}
        {canDeleteProducts ? (
          <>
            <DropdownMenuSeparator className="my-1 bg-[#F2F4F7]" />
            <DropdownMenuItem
              variant="destructive"
              className="gap-2.5 rounded-lg px-2.5 py-2 text-[13px] text-[#D92D20] focus:text-[#D92D20]"
              onSelect={onDelete}
            >
              <Trash2 className="size-4 text-[#D92D20]" />
              Delete
            </DropdownMenuItem>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
