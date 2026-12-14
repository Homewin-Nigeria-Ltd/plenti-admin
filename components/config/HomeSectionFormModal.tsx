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
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import api from "@/lib/api";
import { useHomeSectionsStore } from "@/store/useHomeSectionsStore";
import type { HomeSection } from "@/types/HomeSectionTypes";
import type { AdminProductsResponse } from "@/types/ProductTypes";
import { Loader2, Search, X } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";
import { useDebounce } from "use-debounce";

type HomeSectionFormModalProps = {
  isOpen: boolean;
  section?: HomeSection | null;
  onClose: () => void;
};

export default function HomeSectionFormModal({
  isOpen,
  section,
  onClose,
}: HomeSectionFormModalProps) {
  const { saving, createSection, renameSection } = useHomeSectionsStore();
  const [name, setName] = React.useState("");
  const [search, setSearch] = React.useState("");
  const [debouncedSearch] = useDebounce(search, 400);
  const [products, setProducts] = React.useState<
    Array<{ id: number; name: string; sku: string | null }>
  >([]);
  const [loadingProducts, setLoadingProducts] = React.useState(false);
  const [selectedIds, setSelectedIds] = React.useState<number[]>([]);
  const isEdit = section != null;

  React.useEffect(() => {
    if (!isOpen) return;
    setName(section?.name ?? "");
    setSearch("");
    setSelectedIds([]);
  }, [isOpen, section]);

  React.useEffect(() => {
    if (!isOpen || isEdit) return;

    let cancelled = false;
    const load = async () => {
      setLoadingProducts(true);
      try {
        const params: Record<string, string | number> = { page: 1 };
        if (debouncedSearch.trim()) params.search = debouncedSearch.trim();
        const { data } = await api.get<AdminProductsResponse>(
          "/api/admin/products",
          { params },
        );
        if (cancelled) return;
        const list = Array.isArray(data?.data?.data) ? data.data.data : [];
        setProducts(
          list.map((item) => ({
            id: item.id,
            name: item.name,
            sku: item.sku ?? null,
          })),
        );
      } catch {
        if (!cancelled) {
          setProducts([]);
          toast.error("Failed to load products");
        }
      } finally {
        if (!cancelled) setLoadingProducts(false);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [isOpen, isEdit, debouncedSearch]);

  const toggleProduct = (productId: number) => {
    setSelectedIds((prev) =>
      prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : [...prev, productId],
    );
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      toast.error("Please enter a section name");
      return;
    }

    if (isEdit && section) {
      const updated = await renameSection(section.id, { name: trimmed });
      if (!updated) {
        toast.error("Failed to rename home section");
        return;
      }
      toast.success("Home section renamed");
      onClose();
      return;
    }

    const created = await createSection({
      name: trimmed,
      product_ids: selectedIds,
    });
    if (!created) {
      toast.error("Failed to create home section");
      return;
    }
    toast.success("Home section created");
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className="flex max-h-[90vh] w-[95vw] max-w-[520px] flex-col p-0"
        showCloseButton={false}
      >
        <DialogHeader className="relative border-b border-neutral-100 px-4 pb-4 pt-4 sm:px-6 sm:pt-6">
          <DialogTitle className="text-xl font-semibold text-[#101928]">
            {isEdit ? "Rename Home Section" : "Create Home Section"}
          </DialogTitle>
          <DialogDescription className="text-sm text-[#667085]">
            {isEdit
              ? "Update the name shown on the home page."
              : "Add a new product group for the customer home page."}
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

        <form
          onSubmit={(event) => void handleSubmit(event)}
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-6">
            <div className="space-y-2">
              <Label htmlFor="home-section-name">Section name</Label>
              <Input
                id="home-section-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="e.g. Christmas Picks"
                className="form-control"
                required
              />
            </div>

            {!isEdit ? (
              <div className="space-y-2">
                <Label>Products (optional)</Label>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#98A2B3]" />
                  <Input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search products"
                    className="h-10 rounded-lg border-[#EAECF0] bg-white pl-9 text-sm shadow-none focus-visible:ring-0"
                  />
                </div>
                {loadingProducts ? (
                  <div className="space-y-2">
                    {Array.from({ length: 4 }).map((_, index) => (
                      <Skeleton key={index} className="h-12 w-full rounded-xl" />
                    ))}
                  </div>
                ) : products.length === 0 ? (
                  <p className="py-4 text-center text-sm text-[#667085]">
                    No products found
                  </p>
                ) : (
                  <ul className="max-h-56 space-y-2 overflow-y-auto">
                    {products.map((product) => {
                      const checked = selectedIds.includes(product.id);
                      return (
                        <li key={product.id}>
                          <div
                            role="button"
                            tabIndex={0}
                            onClick={() => toggleProduct(product.id)}
                            onKeyDown={(event) => {
                              if (event.key === "Enter" || event.key === " ") {
                                event.preventDefault();
                                toggleProduct(product.id);
                              }
                            }}
                            className="flex w-full cursor-pointer items-center gap-3 rounded-xl border border-[#E4E6EB] px-3 py-2 text-left"
                          >
                            <Checkbox
                              checked={checked}
                              onCheckedChange={() => toggleProduct(product.id)}
                            />
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium text-[#101828]">
                                {product.name}
                              </p>
                              <p className="text-xs text-[#667085]">
                                {product.sku || `ID: ${product.id}`}
                              </p>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
                <p className="text-xs text-[#667085]">
                  {selectedIds.length} selected. The section appears on Home once
                  it has an in-stock, active product.
                </p>
              </div>
            ) : null}
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-neutral-100 px-4 py-4 sm:px-6">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? (
                <span className="inline-flex items-center gap-2">
                  <Loader2 className="size-4 animate-spin" />
                  Saving…
                </span>
              ) : isEdit ? (
                "Save name"
              ) : (
                "Create section"
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
