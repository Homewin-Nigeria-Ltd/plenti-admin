"use client";

import DataTable from "@/components/common/DataTable";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useHomeSectionsStore } from "@/store/useHomeSectionsStore";
import type { HomeSection } from "@/types/HomeSectionTypes";
import {
  ArrowLeft,
  Loader2,
  MoreHorizontal,
  Plus,
  Search,
} from "lucide-react";
import Image from "next/image";
import * as React from "react";
import { toast } from "sonner";
import AddHomeSectionProductsModal from "./AddHomeSectionProductsModal";
import HomeSectionFormModal from "./HomeSectionFormModal";

const PER_PAGE = 20;

function formatDateTime(value?: string | null): string {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatPrice(value: number | null) {
  if (value == null) return "-";
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    minimumFractionDigits: 0,
  }).format(value);
}

export default function HomeSections() {
  const {
    sections,
    pagination,
    loading,
    error,
    deletingId,
    detail,
    loadingDetail,
    detailError,
    removingProductId,
    fetchSections,
    fetchSection,
    deleteSection,
    removeProduct,
    clearDetail,
  } = useHomeSectionsStore();

  const [search, setSearch] = React.useState("");
  const [currentPage, setCurrentPage] = React.useState(1);
  const [isFormOpen, setIsFormOpen] = React.useState(false);
  const [editingSection, setEditingSection] = React.useState<HomeSection | null>(
    null,
  );
  const [pendingDelete, setPendingDelete] = React.useState<HomeSection | null>(
    null,
  );
  const [isAddProductsOpen, setIsAddProductsOpen] = React.useState(false);
  const [pendingRemoveId, setPendingRemoveId] = React.useState<number | null>(
    null,
  );

  React.useEffect(() => {
    void fetchSections(currentPage, PER_PAGE);
  }, [fetchSections, currentPage]);

  React.useEffect(() => {
    return () => clearDetail();
  }, [clearDetail]);

  const filteredSections = React.useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return sections;
    return sections.filter((section) =>
      section.name.toLowerCase().includes(query),
    );
  }, [search, sections]);

  const rows = filteredSections;

  const openCreate = () => {
    setEditingSection(null);
    setIsFormOpen(true);
  };

  const openRename = (section: HomeSection) => {
    setEditingSection(section);
    setIsFormOpen(true);
  };

  const openDetail = async (section: HomeSection, page = 1) => {
    await fetchSection(section.id, page, PER_PAGE);
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    const ok = await deleteSection(pendingDelete.id);
    if (ok) {
      toast.success("Home section deleted");
      setPendingDelete(null);
      if (detail?.id === pendingDelete.id) clearDetail();
    } else {
      toast.error("Failed to delete home section");
    }
  };

  const confirmRemoveProduct = async () => {
    if (!detail || pendingRemoveId == null) return;
    const ok = await removeProduct(detail.id, pendingRemoveId);
    if (ok) {
      toast.success("Product removed from section");
      setPendingRemoveId(null);
    } else {
      toast.error("Failed to remove product");
    }
  };

  const columns = [
    { key: "name", label: "Section" },
    { key: "products", label: "Products" },
    { key: "updated", label: "Updated" },
    { key: "actions", label: "Actions" },
  ];

  const tableRows = rows.map((section) => ({
    name: (
      <button
        type="button"
        className="text-left text-sm font-medium text-[#101928] hover:underline"
        onClick={() => void openDetail(section)}
      >
        {section.name}
      </button>
    ),
    products: (
      <span className="text-sm text-[#344054]">
        {section.products_count.toLocaleString()}
      </span>
    ),
    updated: (
      <span className="whitespace-nowrap text-sm text-[#344054]">
        {formatDateTime(section.updated_at || section.created_at)}
      </span>
    ),
    actions: (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className="inline-flex size-8 items-center justify-center rounded-lg text-[#667085] hover:bg-[#F2F4F7]"
            aria-label={`Actions for ${section.name}`}
            onClick={(event) => event.stopPropagation()}
          >
            <MoreHorizontal className="size-4" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          className="min-w-[140px]"
          onClick={(event) => event.stopPropagation()}
        >
          <DropdownMenuItem onClick={() => void openDetail(section)}>
            Manage products
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => openRename(section)}>
            Rename
          </DropdownMenuItem>
          <DropdownMenuItem
            variant="destructive"
            disabled={deletingId === section.id}
            onClick={() => setPendingDelete(section)}
          >
            {deletingId === section.id ? "Deleting..." : "Delete"}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    ),
  }));

  if (detail || loadingDetail) {
    return (
      <div className="space-y-5">
        <button
          type="button"
          onClick={() => clearDetail()}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#0B1E66]"
        >
          <ArrowLeft className="size-4" />
          Back to home sections
        </button>

        {loadingDetail && !detail ? (
          <div className="space-y-3 rounded-xl border border-[#EEF1F6] p-4">
            <Skeleton className="h-8 w-48" />
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
          </div>
        ) : detail ? (
          <>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h2 className="text-xl font-semibold text-[#101828]">
                  {detail.name}
                </h2>
                <p className="mt-1 text-sm text-[#667085]">
                  {(
                    detail.products_pagination.total || detail.products_count
                  ).toLocaleString()}{" "}
                  products in this section
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => openRename(detail)}
                >
                  Rename
                </Button>
                <Button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setIsAddProductsOpen(true)}
                >
                  <Plus className="size-4" />
                  Add products
                </Button>
              </div>
            </div>

            {detailError ? (
              <p className="text-sm text-red-600">{detailError}</p>
            ) : null}

            {detail.products.length === 0 ? (
              <div className="rounded-xl border border-[#EEF1F6] bg-white p-8 text-center">
                <p className="text-base font-medium text-[#101928]">
                  No products in this section yet
                </p>
                <p className="mt-1 text-sm text-[#667085]">
                  Add products to show them on the customer home page.
                </p>
              </div>
            ) : (
              <ul className="space-y-2">
                {detail.products.map((product) => (
                  <li
                    key={product.id}
                    className="flex items-center gap-3 rounded-xl border border-[#E4E6EB] px-3 py-3"
                  >
                    <div className="relative size-12 shrink-0 overflow-hidden rounded-lg bg-[#F2F4F7]">
                      {product.image_url ? (
                        <Image
                          src={product.image_url}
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
                        {product.sku || `ID: ${product.id}`}
                        {" · "}
                        {formatPrice(product.price)}
                        {product.stock != null
                          ? ` · Stock ${product.stock}`
                          : ""}
                        {product.is_active === false ? " · Inactive" : ""}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="text-[#D92D20]"
                      disabled={removingProductId === product.id}
                      onClick={() => setPendingRemoveId(product.id)}
                    >
                      {removingProductId === product.id ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : (
                        "Remove"
                      )}
                    </Button>
                  </li>
                ))}
              </ul>
            )}

            {detail.products_pagination.last_page > 1 ? (
              <div className="flex items-center justify-between gap-3 text-sm text-[#667085]">
                <span>
                  Page {detail.products_pagination.current_page} of{" "}
                  {detail.products_pagination.last_page}
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={
                      loadingDetail ||
                      detail.products_pagination.current_page <= 1
                    }
                    onClick={() =>
                      void openDetail(
                        detail,
                        detail.products_pagination.current_page - 1,
                      )
                    }
                  >
                    Previous
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={
                      loadingDetail ||
                      detail.products_pagination.current_page >=
                        detail.products_pagination.last_page
                    }
                    onClick={() =>
                      void openDetail(
                        detail,
                        detail.products_pagination.current_page + 1,
                      )
                    }
                  >
                    Next
                  </Button>
                </div>
              </div>
            ) : null}
          </>
        ) : (
          <p className="text-sm text-red-600">
            {detailError || "Failed to load home section"}
          </p>
        )}

        {detail ? (
          <AddHomeSectionProductsModal
            isOpen={isAddProductsOpen}
            sectionId={detail.id}
            existingProductIds={detail.products.map((product) => product.id)}
            onClose={() => setIsAddProductsOpen(false)}
          />
        ) : null}

        <HomeSectionFormModal
          isOpen={isFormOpen}
          section={editingSection}
          onClose={() => {
            setIsFormOpen(false);
            setEditingSection(null);
          }}
        />

        <AlertDialog
          open={pendingRemoveId != null}
          onOpenChange={(open) => {
            if (!open && removingProductId == null) setPendingRemoveId(null);
          }}
        >
          <AlertDialogContent className="rounded-[12px] border-0 p-6 sm:max-w-md">
            <AlertDialogHeader>
              <AlertDialogTitle className="text-center text-[18px] text-[#0B1E66]">
                Remove this product from the section?
              </AlertDialogTitle>
              <AlertDialogDescription className="text-center text-sm text-[#667085]">
                The product stays in the catalog. It is only removed from this
                home section.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <div className="mt-2 grid grid-cols-2 gap-3">
              <Button
                type="button"
                variant="outline"
                disabled={removingProductId != null}
                className="h-[52px] rounded-[8px] border border-[#D42620] bg-transparent text-[#D42620] hover:bg-white hover:text-[#D42620] disabled:pointer-events-none disabled:opacity-70"
                onClick={() => void confirmRemoveProduct()}
              >
                {removingProductId != null ? (
                  <span className="inline-flex items-center gap-2">
                    <Loader2 className="size-4 animate-spin" />
                    Removing…
                  </span>
                ) : (
                  "Remove"
                )}
              </Button>
              <AlertDialogCancel
                disabled={removingProductId != null}
                className="h-[52px] rounded-[8px] bg-[#0B1E66] text-white hover:bg-[#0B1E66] hover:text-white"
                onClick={() => setPendingRemoveId(null)}
              >
                Close
              </AlertDialogCancel>
            </div>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    );
  }

  return (
    <div className="rounded-xl bg-white">
      <div className="mb-5">
        <h2 className="text-xl font-semibold text-[#101828]">Home Sections</h2>
        <p className="mt-1 text-sm text-[#667085]">
          Manage product groups shown on the customer home page.
        </p>
      </div>

      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative w-full">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#98A2B3]" />
          <Input
            placeholder="Search"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setCurrentPage(1);
            }}
            className="h-10 rounded-lg border-[#EAECF0] bg-white pl-9 text-sm text-[#344054] shadow-none focus-visible:ring-0"
            aria-label="Search home sections"
          />
        </div>
        <Button
          className="h-10 w-full px-4 text-sm sm:w-auto"
          onClick={openCreate}
        >
          New Section
        </Button>
      </div>

      {error ? <p className="mb-3 text-sm text-red-600">{error}</p> : null}

      {loading && sections.length === 0 ? (
        <div className="space-y-3 rounded-xl border border-[#EEF1F6] p-4">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </div>
      ) : filteredSections.length === 0 ? (
        <div className="rounded-xl border border-[#EEF1F6] bg-white p-8 text-center">
          <p className="text-base font-medium text-[#101928]">
            {search.trim()
              ? "No home sections match your search"
              : "No home sections yet"}
          </p>
          <p className="mt-1 text-sm text-[#667085]">
            {search.trim()
              ? "Try a different keyword."
              : "Create a section to get started."}
          </p>
        </div>
      ) : (
        <DataTable
          columns={columns}
          rows={tableRows}
          page={pagination.current_page || currentPage}
          pageCount={pagination.last_page || 1}
          pageSize={pagination.per_page || PER_PAGE}
          total={pagination.total || filteredSections.length}
          onPageChange={setCurrentPage}
          className="border border-[#EEF1F6] shadow-xs"
        />
      )}

      <HomeSectionFormModal
        isOpen={isFormOpen}
        section={editingSection}
        onClose={() => {
          setIsFormOpen(false);
          setEditingSection(null);
        }}
      />

      <AlertDialog
        open={pendingDelete != null}
        onOpenChange={(open) => {
          if (!open && deletingId == null) setPendingDelete(null);
        }}
      >
        <AlertDialogContent className="rounded-[12px] border-0 p-6 sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-center text-[18px] text-[#0B1E66]">
              Delete {pendingDelete?.name ?? "this home section"}?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-center text-sm text-[#667085]">
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="mt-2 grid grid-cols-2 gap-3">
            <Button
              type="button"
              variant="outline"
              disabled={deletingId != null}
              className="h-[52px] rounded-[8px] border border-[#D42620] bg-transparent text-[#D42620] hover:bg-white hover:text-[#D42620] disabled:pointer-events-none disabled:opacity-70"
              onClick={() => void confirmDelete()}
            >
              {deletingId != null ? (
                <span className="inline-flex items-center gap-2">
                  <Loader2 className="size-4 animate-spin" />
                  Deleting…
                </span>
              ) : (
                "Delete"
              )}
            </Button>
            <AlertDialogCancel
              disabled={deletingId != null}
              className="h-[52px] rounded-[8px] bg-[#0B1E66] text-white hover:bg-[#0B1E66] hover:text-white"
              onClick={() => setPendingDelete(null)}
            >
              Close
            </AlertDialogCancel>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
