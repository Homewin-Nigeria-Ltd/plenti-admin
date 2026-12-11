"use client";

import * as React from "react";
import Image from "next/image";
import { useDebounce } from "use-debounce";
import {
  ArrowLeft,
  Check,
  Loader2,
  MoreHorizontal,
  Package,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useHomeSectionsStore } from "@/store/useHomeSectionsStore";
import { useProductStore } from "@/store/useProductStore";
import type { HomeSection } from "@/types/HomeSectionTypes";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { naira } from "@/components/inventory/inventoryView";

function formatAddedAt(iso?: string | null): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function HomeSections() {
  const {
    sections,
    pagination,
    loading,
    saving,
    deletingId,
    detail,
    loadingDetail,
    fetchSections,
    fetchSection,
    createSection,
    updateSection,
    deleteSection,
    addProducts,
    removeProduct,
    clearDetail,
  } = useHomeSectionsStore();

  const products = useProductStore((s) => s.products);
  const fetchProducts = useProductStore((s) => s.fetchProducts);
  const loadingProducts = useProductStore((s) => s.loadingProducts);

  const [search, setSearch] = React.useState("");
  const [page, setPage] = React.useState(1);
  const [selectedId, setSelectedId] = React.useState<number | null>(null);
  const [productsPage, setProductsPage] = React.useState(1);

  const [createOpen, setCreateOpen] = React.useState(false);
  const [renameOpen, setRenameOpen] = React.useState(false);
  const [addProductsOpen, setAddProductsOpen] = React.useState(false);
  const [pendingDelete, setPendingDelete] = React.useState<HomeSection | null>(
    null,
  );

  const [sectionName, setSectionName] = React.useState("");
  const [selectedProductIds, setSelectedProductIds] = React.useState<number[]>(
    [],
  );
  const [selectedProductLabels, setSelectedProductLabels] = React.useState<
    Record<number, string>
  >({});
  const [productSearch, setProductSearch] = React.useState("");
  const [debouncedProductSearch] = useDebounce(productSearch, 300);

  React.useEffect(() => {
    void fetchSections(page);
  }, [fetchSections, page]);

  React.useEffect(() => {
    if (selectedId == null) {
      clearDetail();
      return;
    }
    void fetchSection(selectedId, productsPage);
  }, [selectedId, productsPage, fetchSection, clearDetail]);

  React.useEffect(() => {
    if (!createOpen && !addProductsOpen) return;
    void fetchProducts({
      page: 1,
      categoryId: null,
      search: debouncedProductSearch.trim(),
      perPage: 50,
    });
  }, [createOpen, addProductsOpen, debouncedProductSearch, fetchProducts]);

  const visibleSections = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return sections;
    return sections.filter(
      (section) =>
        section.name.toLowerCase().includes(q) ||
        section.slug.toLowerCase().includes(q),
    );
  }, [sections, search]);

  const openCreate = () => {
    setSectionName("");
    setSelectedProductIds([]);
    setSelectedProductLabels({});
    setProductSearch("");
    setCreateOpen(true);
  };

  const openRename = (section: HomeSection) => {
    setSectionName(section.name);
    setRenameOpen(true);
  };

  const openAddProducts = () => {
    setSelectedProductIds([]);
    setSelectedProductLabels({});
    setProductSearch("");
    setAddProductsOpen(true);
  };

  const toggleProductId = (id: number, label?: string) => {
    setSelectedProductIds((prev) => {
      if (prev.includes(id)) {
        setSelectedProductLabels((labels) => {
          const next = { ...labels };
          delete next[id];
          return next;
        });
        return prev.filter((value) => value !== id);
      }
      if (label) {
        setSelectedProductLabels((labels) => ({ ...labels, [id]: label }));
      }
      return [...prev, id];
    });
  };

  const handleCreate = async () => {
    const name = sectionName.trim();
    if (!name) {
      toast.error("Enter a section name");
      return;
    }
    const created = await createSection({
      name,
      ...(selectedProductIds.length > 0
        ? { product_ids: selectedProductIds }
        : {}),
    });
    if (created) {
      setCreateOpen(false);
      setSelectedId(created.id);
      setProductsPage(1);
    }
  };

  const handleRename = async () => {
    if (selectedId == null) return;
    const name = sectionName.trim();
    if (!name) {
      toast.error("Enter a section name");
      return;
    }
    const updated = await updateSection(selectedId, { name });
    if (updated) setRenameOpen(false);
  };

  const handleAddProducts = async () => {
    if (selectedId == null) return;
    if (selectedProductIds.length === 0) {
      toast.error("Pick at least one product");
      return;
    }
    const ok = await addProducts(selectedId, {
      product_ids: selectedProductIds,
    });
    if (ok) setAddProductsOpen(false);
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    const ok = await deleteSection(pendingDelete.id);
    if (ok) {
      if (selectedId === pendingDelete.id) {
        setSelectedId(null);
        setProductsPage(1);
      }
      setPendingDelete(null);
    }
  };

  const productPicker = (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[13px] font-medium text-[#344054]">Products</p>
        {selectedProductIds.length > 0 ? (
          <p className="text-[12px] text-[#667085]">
            {selectedProductIds.length} selected
          </p>
        ) : null}
      </div>
      <div className="flex h-10 items-center gap-2 rounded-lg border border-[#E4E6EB] bg-white px-3">
        <Search className="size-4 shrink-0 text-[#98A2B3]" />
        <Input
          value={productSearch}
          onChange={(e) => setProductSearch(e.target.value)}
          placeholder="Search by name or SKU…"
          className="h-9 border-0 p-0 shadow-none focus-visible:ring-0"
        />
        {productSearch ? (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => setProductSearch("")}
            className="rounded p-0.5 text-[#98A2B3] hover:bg-[#F2F4F7] hover:text-[#667085]"
          >
            <X className="size-3.5" />
          </button>
        ) : null}
      </div>
      <div className="max-h-[240px] overflow-y-auto rounded-lg border border-[#E4E6EB]">
        {loadingProducts ? (
          <div className="flex items-center justify-center gap-2 py-8 text-[13px] text-[#667085]">
            <Loader2 className="size-4 animate-spin" />
            Searching products…
          </div>
        ) : products.length === 0 ? (
          <p className="px-3 py-8 text-center text-[13px] text-[#667085]">
            No products found.
          </p>
        ) : (
          <ul className="divide-y divide-[#EAECF0]">
            {products.map((product) => {
              const id = Number(product.id);
              const selected = selectedProductIds.includes(id);
              return (
                <li key={id}>
                  <button
                    type="button"
                    onClick={() => toggleProductId(id, product.name)}
                    className={cn(
                      "flex w-full items-center gap-2.5 px-3 py-2.5 text-left hover:bg-[#F9FAFB]",
                      selected && "bg-[#EEF4FF]",
                    )}
                  >
                    <div className="relative size-9 shrink-0 overflow-hidden rounded-md bg-[#F2F4F7]">
                      {product.imageUrl ? (
                        <Image
                          src={product.imageUrl}
                          alt=""
                          fill
                          className="object-cover"
                          unoptimized
                        />
                      ) : (
                        <span className="flex size-full items-center justify-center text-[#98A2B3]">
                          <Package className="size-3.5" />
                        </span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-medium text-[#101828]">
                        {product.name}
                      </p>
                      <p className="truncate text-[11px] text-[#98A2B3]">
                        {product.sku || `ID ${id}`}
                      </p>
                    </div>
                    <Check
                      className={cn(
                        "size-4 shrink-0 text-primary",
                        selected ? "opacity-100" : "opacity-0",
                      )}
                    />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      {selectedProductIds.length > 0 ? (
        <div className="flex max-h-[88px] flex-wrap gap-1.5 overflow-y-auto">
          {selectedProductIds.map((id) => {
            const product = products.find((item) => Number(item.id) === id);
            return (
              <span
                key={id}
                className="inline-flex items-center gap-1 rounded-full border border-[#B2CCFF] bg-[#EEF4FF] px-2.5 py-1 text-[12px] font-medium text-primary"
              >
                {product?.name || selectedProductLabels[id] || `Product #${id}`}
                <button
                  type="button"
                  aria-label="Remove product"
                  onClick={() => toggleProductId(id)}
                  className="rounded-full p-0.5 hover:bg-primary/10"
                >
                  <X className="size-3" />
                </button>
              </span>
            );
          })}
        </div>
      ) : null}
    </div>
  );

  if (selectedId != null) {
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <button
              type="button"
              onClick={() => {
                setSelectedId(null);
                setProductsPage(1);
                clearDetail();
              }}
              className="mb-2 inline-flex items-center gap-1.5 text-[13px] font-medium text-[#667085] hover:text-[#101828]"
            >
              <ArrowLeft className="size-3.5" />
              Back to sections
            </button>
            <h1 className="text-[20px] font-semibold text-[#101828]">
              {detail?.name || "Home section"}
            </h1>
            <p className="mt-1 text-[13px] text-[#667085]">
              {detail?.slug || "—"}
              {detail
                ? ` · ${detail.products_count} product${detail.products_count === 1 ? "" : "s"}`
                : ""}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              className="h-10 rounded-lg"
              onClick={() =>
                openRename({
                  id: selectedId,
                  name: detail?.name || "",
                  slug: detail?.slug || "",
                  products_count: detail?.products_count || 0,
                })
              }
            >
              <Pencil className="size-3.5" />
              Rename
            </Button>
            <Button
              type="button"
              className="h-10 rounded-lg bg-primary text-white hover:bg-primary/90"
              onClick={openAddProducts}
            >
              <Plus className="size-3.5" />
              Add products
            </Button>
          </div>
        </div>

        <div className="overflow-hidden rounded-xl border border-[#EAECF0] bg-white">
          {loadingDetail && !detail ? (
            <div className="flex items-center justify-center gap-2 px-4 py-12 text-sm text-[#667085]">
              <Loader2 className="size-4 animate-spin" />
              Loading section…
            </div>
          ) : (detail?.products.items.length ?? 0) === 0 ? (
            <div className="px-4 py-12 text-center text-sm text-[#667085]">
              No products in this section yet. Add products to show it on Home.
            </div>
          ) : (
            <div className="divide-y divide-[#EAECF0]">
              {detail?.products.items.map((product) => (
                <div
                  key={product.id}
                  className="flex items-center gap-3 px-4 py-3"
                >
                  <div className="relative size-12 shrink-0 overflow-hidden rounded-lg bg-[#F2F4F7]">
                    {product.image_url ? (
                      <Image
                        src={product.image_url}
                        alt=""
                        fill
                        className="object-cover"
                        unoptimized
                      />
                    ) : (
                      <span className="flex size-full items-center justify-center text-[#98A2B3]">
                        <Package className="size-4" />
                      </span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-medium text-[#101828]">
                      {product.name}
                    </p>
                    <p className="text-[12px] text-[#667085]">
                      {product.price != null ? naira(product.price) : "—"}
                      {product.stock != null ? ` · ${product.stock} in stock` : ""}
                      {!product.is_active ? " · inactive" : ""}
                      {` · added ${formatAddedAt(product.added_at)}`}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-9 rounded-lg text-[#B42318]"
                    disabled={saving}
                    onClick={() => void removeProduct(selectedId, product.id)}
                  >
                    Remove
                  </Button>
                </div>
              ))}
            </div>
          )}

          {(detail?.products.pagination.last_page ?? 1) > 1 ? (
            <div className="flex items-center justify-between border-t border-[#EAECF0] px-4 py-3 text-sm text-[#667085]">
              <p>
                Page {detail?.products.pagination.current_page} of{" "}
                {detail?.products.pagination.last_page}
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={productsPage <= 1}
                  onClick={() => setProductsPage((p) => Math.max(1, p - 1))}
                  className="h-9 rounded-lg border border-[#EAECF0] px-3 text-[13px] disabled:opacity-50"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={
                    productsPage >= (detail?.products.pagination.last_page ?? 1)
                  }
                  onClick={() =>
                    setProductsPage((p) =>
                      Math.min(
                        detail?.products.pagination.last_page ?? 1,
                        p + 1,
                      ),
                    )
                  }
                  className="h-9 rounded-lg border border-[#EAECF0] px-3 text-[13px] disabled:opacity-50"
                >
                  Next
                </button>
              </div>
            </div>
          ) : null}
        </div>

        <Dialog open={renameOpen} onOpenChange={setRenameOpen}>
          <DialogContent className="max-w-md rounded-2xl">
            <DialogHeader>
              <DialogTitle>Rename section</DialogTitle>
              <DialogDescription>
                The slug stays the same so the app keeps loading this section.
              </DialogDescription>
            </DialogHeader>
            <Input
              value={sectionName}
              onChange={(e) => setSectionName(e.target.value)}
              placeholder="Section name"
              className="h-10 rounded-lg"
            />
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                className="h-10 rounded-lg"
                onClick={() => setRenameOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                className="h-10 rounded-lg bg-primary text-white hover:bg-primary/90"
                disabled={saving}
                onClick={() => void handleRename()}
              >
                {saving ? "Saving…" : "Save"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        <Dialog open={addProductsOpen} onOpenChange={setAddProductsOpen}>
          <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto rounded-2xl">
            <DialogHeader>
              <DialogTitle>Add products</DialogTitle>
              <DialogDescription>
                Search by name or SKU, then select products to add.
              </DialogDescription>
            </DialogHeader>
            {productPicker}
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                className="h-10 rounded-lg"
                onClick={() => setAddProductsOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                className="h-10 rounded-lg bg-primary text-white hover:bg-primary/90"
                disabled={saving}
                onClick={() => void handleAddProducts()}
              >
                {saving ? "Adding…" : "Add products"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-semibold text-[#101828]">
            Home Sections
          </h1>
          <p className="mt-1 text-[13px] text-[#667085]">
            Curate product groups shown on the customer Home screen
          </p>
        </div>
        <Button
          type="button"
          className="h-10 rounded-lg bg-primary text-white hover:bg-primary/90"
          onClick={openCreate}
        >
          <Plus className="size-3.5" />
          New section
        </Button>
      </div>

      <div className="flex h-10 max-w-md items-center gap-2 rounded-lg border border-[#EAECF0] bg-white px-3">
        <Search className="size-4 text-[#98A2B3]" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search sections"
          className="h-9 border-0 p-0 shadow-none focus-visible:ring-0"
        />
      </div>

      <div className="overflow-hidden rounded-xl border border-[#EAECF0] bg-white">
        {loading && sections.length === 0 ? (
          <div className="flex items-center justify-center gap-2 px-4 py-12 text-sm text-[#667085]">
            <Loader2 className="size-4 animate-spin" />
            Loading home sections…
          </div>
        ) : visibleSections.length === 0 ? (
          <div className="px-4 py-12 text-center text-sm text-[#667085]">
            No home sections yet.
          </div>
        ) : (
          <table className="min-w-full text-left">
            <thead>
              <tr className="border-b border-[#EAECF0] text-[12px] font-medium text-[#667085]">
                <th className="px-4 py-3">Name</th>
                <th className="px-3 py-3">Slug</th>
                <th className="px-3 py-3">Products</th>
                <th className="px-3 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {visibleSections.map((section) => (
                <tr
                  key={section.id}
                  className="cursor-pointer border-b border-[#EAECF0] last:border-0 hover:bg-[#F9FAFB]"
                  onClick={() => {
                    setSelectedId(section.id);
                    setProductsPage(1);
                  }}
                >
                  <td className="px-4 py-3 text-[14px] font-medium text-[#101828]">
                    {section.name}
                  </td>
                  <td className="px-3 py-3 text-[13px] text-[#667085]">
                    {section.slug || "—"}
                  </td>
                  <td className="px-3 py-3 text-[13px] text-[#344054]">
                    {section.products_count}
                  </td>
                  <td className="px-3 py-3 text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button
                          type="button"
                          onClick={(event) => event.stopPropagation()}
                          className="inline-flex size-8 items-center justify-center rounded-md border border-[#EAECF0] text-[#667085] hover:bg-[#F9FAFB]"
                          aria-label="Open row actions"
                        >
                          <MoreHorizontal className="size-4" />
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-36">
                        <DropdownMenuItem
                          onSelect={() => {
                            setSelectedId(section.id);
                            setProductsPage(1);
                          }}
                        >
                          Manage
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          variant="destructive"
                          disabled={deletingId === section.id}
                          onSelect={() => setPendingDelete(section)}
                        >
                          <Trash2 className="size-3.5" />
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {pagination.last_page > 1 ? (
          <div className="flex items-center justify-between border-t border-[#EAECF0] px-4 py-3 text-sm text-[#667085]">
            <p>
              Page {pagination.current_page} of {pagination.last_page} ·{" "}
              {pagination.total} total
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="h-9 rounded-lg border border-[#EAECF0] px-3 text-[13px] disabled:opacity-50"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= pagination.last_page}
                onClick={() =>
                  setPage((p) => Math.min(pagination.last_page, p + 1))
                }
                className="h-9 rounded-lg border border-[#EAECF0] px-3 text-[13px] disabled:opacity-50"
              >
                Next
              </button>
            </div>
          </div>
        ) : null}
      </div>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto rounded-2xl">
          <DialogHeader>
            <DialogTitle>New home section</DialogTitle>
            <DialogDescription>
              It appears on Home once it has an in-stock, active product. Search
              to find products quickly.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <p className="text-[13px] font-medium text-[#344054]">Name</p>
              <Input
                value={sectionName}
                onChange={(e) => setSectionName(e.target.value)}
                placeholder="e.g. Christmas Picks"
                className="h-10 rounded-lg"
              />
            </div>
            {productPicker}
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              className="h-10 rounded-lg"
              onClick={() => setCreateOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              className="h-10 rounded-lg bg-primary text-white hover:bg-primary/90"
              disabled={saving}
              onClick={() => void handleCreate()}
            >
              {saving ? "Creating…" : "Create section"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={pendingDelete != null}
        onOpenChange={(open) => !open && setPendingDelete(null)}
      >
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete home section?</AlertDialogTitle>
            <AlertDialogDescription>
              {pendingDelete
                ? `“${pendingDelete.name}” will be removed from Home. Products stay in the catalog.`
                : null}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-lg">Cancel</AlertDialogCancel>
            <Button
              type="button"
              className="rounded-lg bg-[#D92D20] text-white hover:bg-[#B42318]"
              disabled={deletingId != null}
              onClick={() => void confirmDelete()}
            >
              {deletingId != null ? "Deleting…" : "Delete"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
