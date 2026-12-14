"use client";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import api from "@/lib/api";
import { useHomeSectionsStore } from "@/store/useHomeSectionsStore";
import type { AdminProductsResponse } from "@/types/ProductTypes";
import { Loader2, Search, X } from "lucide-react";
import Image from "next/image";
import * as React from "react";
import { toast } from "sonner";
import { useDebounce } from "use-debounce";

type ProductOption = {
  id: number;
  name: string;
  sku: string | null;
  imageUrl: string | null;
};

type AddHomeSectionProductsModalProps = {
  isOpen: boolean;
  sectionId: number;
  existingProductIds: number[];
  onClose: () => void;
};

function mapProductOption(raw: AdminProductsResponse["data"]["data"][number]): ProductOption {
  return {
    id: raw.id,
    name: raw.name,
    sku: raw.sku ?? null,
    imageUrl:
      raw.image_url ||
      (Array.isArray(raw.image_urls) && typeof raw.image_urls[0] === "string"
        ? raw.image_urls[0]
        : null),
  };
}

export default function AddHomeSectionProductsModal({
  isOpen,
  sectionId,
  existingProductIds,
  onClose,
}: AddHomeSectionProductsModalProps) {
  const { addingProducts, addProducts } = useHomeSectionsStore();
  const [search, setSearch] = React.useState("");
  const [debouncedSearch] = useDebounce(search, 400);
  const [products, setProducts] = React.useState<ProductOption[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [selectedIds, setSelectedIds] = React.useState<number[]>([]);
  const existing = React.useMemo(
    () => new Set(existingProductIds),
    [existingProductIds],
  );

  React.useEffect(() => {
    if (!isOpen) {
      setSearch("");
      setSelectedIds([]);
      return;
    }

    let cancelled = false;
    const load = async () => {
      setLoading(true);
      try {
        const params: Record<string, string | number> = { page: 1 };
        if (debouncedSearch.trim()) params.search = debouncedSearch.trim();
        const { data } = await api.get<AdminProductsResponse>(
          "/api/admin/products",
          { params },
        );
        if (cancelled) return;
        const list = Array.isArray(data?.data?.data) ? data.data.data : [];
        setProducts(list.map(mapProductOption));
      } catch {
        if (!cancelled) {
          setProducts([]);
          toast.error("Failed to load products");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [isOpen, debouncedSearch]);

  const toggle = (productId: number) => {
    if (existing.has(productId)) return;
    setSelectedIds((prev) =>
      prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : [...prev, productId],
    );
  };

  const handleSubmit = async () => {
    if (selectedIds.length === 0) {
      toast.error("Select at least one product");
      return;
    }
    const ok = await addProducts(sectionId, { product_ids: selectedIds });
    if (!ok) {
      toast.error("Failed to add products");
      return;
    }
    toast.success(
      selectedIds.length === 1
        ? "Product added to section"
        : `${selectedIds.length} products added to section`,
    );
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className="flex max-h-[90vh] w-[95vw] max-w-[560px] flex-col p-0"
        showCloseButton={false}
      >
        <DialogHeader className="relative border-b border-neutral-100 px-4 pb-4 pt-4 sm:px-6 sm:pt-6">
          <DialogTitle className="text-xl font-semibold text-[#101928]">
            Add products
          </DialogTitle>
          <DialogDescription className="text-sm text-[#667085]">
            Search and select products to include in this home section.
          </DialogDescription>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute right-4 top-4 flex size-[30px] items-center justify-center rounded-full bg-[#E8EEFF] sm:right-6 sm:top-6"
          >
            <X className="size-4 text-[#0B1E66]" />
          </button>
        </DialogHeader>

        <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4 sm:px-6">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#98A2B3]" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search products"
              className="h-10 rounded-lg border-[#EAECF0] bg-white pl-9 text-sm shadow-none focus-visible:ring-0"
            />
          </div>

          {loading ? (
            <div className="space-y-2">
              {Array.from({ length: 5 }).map((_, index) => (
                <Skeleton key={index} className="h-14 w-full rounded-xl" />
              ))}
            </div>
          ) : products.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#667085]">
              No products found
            </p>
          ) : (
            <ul className="space-y-2">
              {products.map((product) => {
                const alreadyAdded = existing.has(product.id);
                const checked = selectedIds.includes(product.id);
                return (
                  <li key={product.id}>
                    <div
                      role="button"
                      tabIndex={alreadyAdded ? -1 : 0}
                      onClick={() => toggle(product.id)}
                      onKeyDown={(event) => {
                        if (alreadyAdded) return;
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          toggle(product.id);
                        }
                      }}
                      className="flex w-full cursor-pointer items-center gap-3 rounded-xl border border-[#E4E6EB] px-3 py-2 text-left aria-disabled:cursor-not-allowed aria-disabled:opacity-60"
                      aria-disabled={alreadyAdded}
                    >
                      <Checkbox
                        checked={alreadyAdded || checked}
                        onCheckedChange={() => toggle(product.id)}
                      />
                      <div className="relative size-10 shrink-0 overflow-hidden rounded-lg bg-[#F2F4F7]">
                        {product.imageUrl ? (
                          <Image
                            src={product.imageUrl}
                            alt={product.name}
                            fill
                            className="object-cover"
                            unoptimized
                          />
                        ) : null}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-[#101828]">
                          {product.name}
                        </p>
                        <p className="text-xs text-[#667085]">
                          {alreadyAdded
                            ? "Already in this section"
                            : product.sku || `ID: ${product.id}`}
                        </p>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-neutral-100 px-4 py-4 sm:px-6">
          <p className="text-sm text-[#667085]">
            {selectedIds.length} selected
          </p>
          <div className="flex items-center gap-3">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="button"
              className="btn btn-primary"
              disabled={addingProducts || selectedIds.length === 0}
              onClick={() => void handleSubmit()}
            >
              {addingProducts ? (
                <span className="inline-flex items-center gap-2">
                  <Loader2 className="size-4 animate-spin" />
                  Adding…
                </span>
              ) : (
                "Add products"
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
