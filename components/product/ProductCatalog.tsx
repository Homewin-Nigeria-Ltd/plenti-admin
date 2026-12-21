"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { getTopLevelCategories } from "@/lib/mappers/categories";
import { getProductPermissions } from "@/lib/modulePermissions";
import { cn } from "@/lib/utils";
import { useAccountStore } from "@/store/useAccountStore";
import { useProductStore } from "@/store/useProductStore";
import {
  ChevronDown,
  Download,
  LayoutGrid,
  List,
  Loader2,
  Plus,
  Search,
  Upload,
} from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import * as React from "react";
import { toast } from "sonner";
import { useDebounce } from "use-debounce";
import api from "@/lib/api";
import type { Product } from "@/data/products";
import { mapAdminProductsToUi } from "@/lib/mappers/products";
import { CreateProductModal } from "./CreateProductModal";
import { ProductBulkUploadModal } from "./ProductBulkUploadModal";
import { BulkDeleteProductModal } from "./DeleteProductModal";
import { EditProductModal } from "./EditProductModal";
import { ProductExportModal } from "./ProductExportModal";
import ProductGrid from "./ProductGrid";
import ProductTable from "./ProductTable";
import {
  listingFilterToQuery,
  type ProductListingFilter,
} from "./productManagementView";

export default function ProductCatalog() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const account = useAccountStore((state) => state.account);
  const {
    products,
    loadingProducts,
    fetchProducts,
    fetchCategories,
    fetchProductStatistics,
    categoriesTree,
    currentPage,
    lastPage,
    totalItems,
    perPage,
    statistics,
    loadingStatistics,
  } = useProductStore();
  const [selectedCategoryId, setSelectedCategoryId] = React.useState<
    number | null
  >(null);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [viewMode, setViewMode] = React.useState<"grid" | "list">("grid");
  const [listingFilter, setListingFilter] =
    React.useState<ProductListingFilter>("all");
  const [sellerFilter, setSellerFilter] = React.useState("all");
  const [isCreateModalOpen, setIsCreateModalOpen] = React.useState(false);
  const [isBulkUploadOpen, setIsBulkUploadOpen] = React.useState(false);
  const [isExportModalOpen, setIsExportModalOpen] = React.useState(false);
  const [selectedIds, setSelectedIds] = React.useState<Set<number>>(
    () => new Set(),
  );
  const [isBulkDeleteOpen, setIsBulkDeleteOpen] = React.useState(false);
  const [deepLinkedProduct, setDeepLinkedProduct] = React.useState<Product | null>(
    null,
  );
  const [loadingMore, setLoadingMore] = React.useState(false);
  const pageSize = perPage || 20;
  const [debouncedSearch] = useDebounce(searchQuery, 400);
  const {
    canViewProducts,
    canCreateProducts,
    canEditProducts,
    canDeleteProducts,
    canPublishProducts,
  } = React.useMemo(() => getProductPermissions(account), [account]);

  React.useEffect(() => {
    if (!canViewProducts) return;
    fetchCategories();
    void fetchProductStatistics();
  }, [fetchCategories, fetchProductStatistics, canViewProducts]);

  const formatCurrency = (n: number) =>
    new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency: "NGN",
      minimumFractionDigits: 0,
    }).format(n);

  const listQuery = React.useMemo(
    () => ({
      categoryId: selectedCategoryId,
      search: debouncedSearch,
      perPage: 20,
      ...listingFilterToQuery(listingFilter),
    }),
    [selectedCategoryId, debouncedSearch, listingFilter],
  );

  React.useEffect(() => {
    if (!canViewProducts) return;
    fetchProducts({ page: 1, ...listQuery });
  }, [fetchProducts, listQuery, canViewProducts]);

  const deepLinkProductId = searchParams.get("productId");
  React.useEffect(() => {
    if (!canViewProducts || !deepLinkProductId) {
      setDeepLinkedProduct(null);
      return;
    }
    const numericId = Number(deepLinkProductId);
    if (!Number.isFinite(numericId) || numericId <= 0) return;
    let cancelled = false;
    api
      .get<{ data?: Record<string, unknown> }>(
        `/api/admin/products/${numericId}`,
      )
      .then(({ data }) => {
        if (cancelled || !data?.data) return;
        const raw = data.data as Record<string, unknown>;
        const normalized = {
          ...raw,
          brand:
            typeof raw.brand === "object" && raw.brand !== null && "name" in raw.brand
              ? String((raw.brand as { name?: unknown }).name ?? "")
              : raw.brand,
        };
        const mapped = mapAdminProductsToUi(
          [normalized as never],
          categoriesTree,
        )[0];
        if (mapped) setDeepLinkedProduct(mapped);
      })
      .catch(() => {
        if (!cancelled) toast.error("Could not load product details");
      });
    return () => {
      cancelled = true;
    };
  }, [canViewProducts, deepLinkProductId, categoriesTree]);

  const handleSelectedChange = React.useCallback(
    (productId: number, checked: boolean) => {
      if (!Number.isFinite(productId) || productId <= 0) return;
      setSelectedIds((prev) => {
        const next = new Set(prev);
        if (checked) next.add(productId);
        else next.delete(productId);
        return next;
      });
    },
    [],
  );

  const handleToggleSelectAll = React.useCallback(
    (checked: boolean) => {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        for (const product of products) {
          const id = Number(product.id);
          if (!Number.isFinite(id) || id <= 0) continue;
          if (checked) next.add(id);
          else next.delete(id);
        }
        return next;
      });
    },
    [products],
  );

  const parentCategories = React.useMemo(
    () => getTopLevelCategories(categoriesTree).filter((c) => c.id > 0),
    [categoriesTree],
  );

  const visibleProducts = React.useMemo(() => {
    if (sellerFilter === "all") return products;
    return products.filter((product) => {
      const seller = (product.seller ?? "Plenti").toLowerCase();
      return seller === sellerFilter.toLowerCase();
    });
  }, [products, sellerFilter]);

  const statsLoading = loadingStatistics && !statistics;
  const productCountLabel = statsLoading
    ? "-"
    : Number(
        statistics?.total ?? totalItems,
      ).toLocaleString("en-US");
  const publishedLabel =
    statsLoading || statistics?.published == null
      ? "-"
      : Number(statistics.published).toLocaleString("en-US");
  const unpublishedLabel =
    statsLoading || statistics?.unpublished == null
      ? "-"
      : Number(statistics.unpublished).toLocaleString("en-US");
  const allCount = statistics?.total ?? totalItems;
  const categoryCountById = React.useMemo(() => {
    const map = new Map<number, number>();
    for (const row of statistics?.categories ?? []) {
      const count = Number(
        row.product_count ?? row.products_count ?? row.count ?? row.total,
      );
      if (Number.isFinite(row.id) && Number.isFinite(count)) {
        map.set(row.id, count);
      }
    }
    return map;
  }, [statistics]);

  const toggleListingFilter = (value: ProductListingFilter) => {
    setListingFilter((prev) => (prev === value ? "all" : value));
  };

  const loadMore = async () => {
    if (loadingMore || currentPage >= lastPage) return;
    setLoadingMore(true);
    await fetchProducts({
      page: currentPage + 1,
      ...listQuery,
      append: true,
    });
    setLoadingMore(false);
  };

  if (!account) {
    return (
      <div className="flex min-h-[360px] items-center justify-center">
        <Loader2 className="size-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-w-0 space-y-4 md:space-y-5">
      {!canViewProducts ? (
        <div className="rounded-xl border border-[#EAECF0] bg-[#F9FAFB] p-12 text-center">
          <p className="text-sm text-[#667085]">
            You do not have permission to view product management.
          </p>
        </div>
      ) : (
        <>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h1 className="text-[24px] leading-8 font-semibold text-[#101828] tracking-tight">
                Product Management
              </h1>
              <p className="mt-1 text-sm text-[#667085]">
                {productCountLabel} products · {publishedLabel} published ·{" "}
                {unpublishedLabel} unpublished
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {canDeleteProducts && selectedIds.size > 0 ? (
                <Button
                  variant="outline"
                  className="h-9 rounded-lg border-[#EAECF0] text-[13px] font-medium text-[#344054]"
                  onClick={() => {
                    if (selectedIds.size > 100) {
                      toast.error("You can delete up to 100 products at once");
                      return;
                    }
                    setIsBulkDeleteOpen(true);
                  }}
                >
                  Delete selected
                </Button>
              ) : null}
              {canViewProducts ? (
                <Button
                  variant="outline"
                  className="h-9 rounded-lg border-[#D0D5DD] bg-white text-[13px] font-medium text-[#344054]"
                  onClick={() => setIsExportModalOpen(true)}
                >
                  <Download className="size-3.5" />
                  Export
                </Button>
              ) : null}
              {canCreateProducts ? (
                <>
                  <Button
                    variant="outline"
                    className="h-9 rounded-lg border-[#D0D5DD] bg-white text-[13px] font-medium text-[#344054]"
                    onClick={() => setIsBulkUploadOpen(true)}
                  >
                    <Upload className="size-3.5" />
                    Bulk upload
                  </Button>
                  <Button
                    className="h-9 rounded-lg bg-primary hover:bg-primary/90 text-[13px] font-medium text-white"
                    onClick={() => setIsCreateModalOpen(true)}
                  >
                    <Plus className="size-3.5" />
                    Add New Product
                  </Button>
                </>
              ) : null}
            </div>
          </div>

          <div className="overflow-x-auto border-b border-[#E4E6EB]">
            <div className="flex min-w-max items-center gap-6">
              <CategoryTab
                active={selectedCategoryId == null}
                label="All"
                count={
                  statsLoading ? "-" : Number(allCount).toLocaleString("en-US")
                }
                onClick={() => setSelectedCategoryId(null)}
              />
              {parentCategories.map((category) => {
                const count = categoryCountById.get(category.id);
                return (
                  <CategoryTab
                    key={category.id}
                    active={selectedCategoryId === category.id}
                    label={category.name}
                    count={
                      statsLoading
                        ? "-"
                        : count != null
                          ? count.toLocaleString("en-US")
                          : null
                    }
                    onClick={() => setSelectedCategoryId(category.id)}
                  />
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex h-10 min-w-[220px] flex-1 items-center gap-2 rounded-lg border border-[#E4E6EB] bg-white px-3">
              <Search className="size-4 shrink-0 text-[#98A2B3]" />
              <Input
                className="h-9 border-0 p-0 shadow-none placeholder:text-[#98A2B3] focus-visible:ring-0"
                placeholder="Search name, brand or SKU"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <div className="relative">
              <select
                value={sellerFilter}
                onChange={(event) => setSellerFilter(event.target.value)}
                className="h-10 appearance-none rounded-lg border border-[#E4E6EB] bg-white pl-3 pr-9 text-[13px] font-medium text-[#344054] outline-none"
              >
                <option value="all">All sellers</option>
                <option value="Plenti">Plenti</option>
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-[#667085]" />
            </div>
            <div className="flex items-center rounded-xl bg-[#F2F4F7] p-1">
              <FilterChip
                active={listingFilter === "all"}
                onClick={() => setListingFilter("all")}
              >
                All
              </FilterChip>
              <FilterChip
                active={listingFilter === "published"}
                onClick={() => toggleListingFilter("published")}
              >
                Published
              </FilterChip>
              <FilterChip
                active={listingFilter === "unpublished"}
                onClick={() => toggleListingFilter("unpublished")}
              >
                Unpublished
              </FilterChip>
              <FilterChip
                active={listingFilter === "out_of_stock"}
                onClick={() => toggleListingFilter("out_of_stock")}
              >
                Out of stock
              </FilterChip>
            </div>
            <div className="flex items-center rounded-xl bg-[#F2F4F7] p-1">
              <button
                type="button"
                aria-label="Grid view"
                className={cn(
                  "flex size-8 items-center justify-center rounded-lg",
                  viewMode === "grid"
                    ? "bg-white text-[#101828] shadow-sm"
                    : "text-[#667085]",
                )}
                onClick={() => setViewMode("grid")}
              >
                <LayoutGrid className="size-4" />
              </button>
              <button
                type="button"
                aria-label="List view"
                className={cn(
                  "flex size-8 items-center justify-center rounded-lg",
                  viewMode === "list"
                    ? "bg-white text-[#101828] shadow-sm"
                    : "text-[#667085]",
                )}
                onClick={() => setViewMode("list")}
              >
                <List className="size-4" />
              </button>
            </div>
          </div>

          {loadingProducts ? (
            viewMode === "grid" ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {Array.from({ length: 8 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="overflow-hidden rounded-xl border border-[#EAECF0] bg-white"
                  >
                    <Skeleton className="h-44 w-full" />
                    <div className="space-y-2 p-3">
                      <Skeleton className="h-3 w-24" />
                      <Skeleton className="h-4 w-3/4" />
                      <Skeleton className="h-4 w-20" />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="overflow-hidden rounded-xl border border-[#EAECF0] bg-white">
                {Array.from({ length: pageSize }).map((_, rowIdx) => (
                  <div
                    key={rowIdx}
                    className="grid grid-cols-8 gap-4 border-b border-[#EAECF0] px-4 py-4"
                  >
                    {Array.from({ length: 8 }).map((_, cellIdx) => (
                      <Skeleton key={cellIdx} className="h-4 w-full" />
                    ))}
                  </div>
                ))}
              </div>
            )
          ) : null}

          {!loadingProducts && viewMode === "grid" ? (
            <ProductGrid
              products={visibleProducts}
              total={totalItems}
              loadedCount={visibleProducts.length}
              loadingMore={loadingMore}
              canLoadMore={currentPage < lastPage}
              canEditProducts={canEditProducts}
              canDeleteProducts={canDeleteProducts}
              canPublishProducts={canPublishProducts}
              selectedIds={selectedIds}
              onSelectedChange={handleSelectedChange}
              onLoadMore={loadMore}
              formatCurrency={formatCurrency}
            />
          ) : !loadingProducts ? (
            <ProductTable
              products={visibleProducts}
              total={totalItems}
              loadedCount={visibleProducts.length}
              loadingMore={loadingMore}
              canLoadMore={currentPage < lastPage}
              canEditProducts={canEditProducts}
              canDeleteProducts={canDeleteProducts}
              canPublishProducts={canPublishProducts}
              selectedIds={selectedIds}
              onSelectedChange={handleSelectedChange}
              onToggleSelectAll={handleToggleSelectAll}
              onLoadMore={loadMore}
              formatCurrency={formatCurrency}
            />
          ) : null}

          <CreateProductModal
            isOpen={isCreateModalOpen && canCreateProducts}
            onClose={() => setIsCreateModalOpen(false)}
          />
          <ProductBulkUploadModal
            open={isBulkUploadOpen && canCreateProducts}
            onClose={() => setIsBulkUploadOpen(false)}
          />
          <ProductExportModal
            open={isExportModalOpen && canViewProducts}
            onClose={() => setIsExportModalOpen(false)}
            filters={(() => {
              const listing = listingFilterToQuery(listingFilter);
              return {
                category_id: selectedCategoryId,
                search: debouncedSearch,
                ...(listing.isActive !== undefined
                  ? { is_active: listing.isActive }
                  : {}),
                ...(listing.includeInactive !== undefined
                  ? { include_inactive: listing.includeInactive }
                  : {}),
                ...(listing.maxStock !== undefined
                  ? { max_stock: listing.maxStock }
                  : {}),
              };
            })()}
            totalItems={totalItems}
          />
          <BulkDeleteProductModal
            isOpen={isBulkDeleteOpen && canDeleteProducts}
            productIds={Array.from(selectedIds)}
            onClose={() => setIsBulkDeleteOpen(false)}
            onDeleted={() => setSelectedIds(new Set())}
          />
          <EditProductModal
            isOpen={Boolean(deepLinkedProduct) && canEditProducts}
            product={deepLinkedProduct}
            onClose={() => {
              setDeepLinkedProduct(null);
              if (searchParams.get("productId")) {
                router.replace("/product");
              }
            }}
          />
        </>
      )}
    </div>
  );
}

function CategoryTab({
  active,
  label,
  count,
  onClick,
}: {
  active: boolean;
  label: string;
  count: string | null;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "relative -mb-px inline-flex items-center gap-1.5 whitespace-nowrap border-b-2 pb-3 text-[13px] transition-colors",
        active
          ? "border-primary font-semibold text-[#101828]"
          : "border-transparent font-medium text-[#475467] hover:text-[#101828]",
      )}
    >
      {label}
      {count != null ? (
        <span className="text-[12px] font-normal text-[#98A2B3]">{count}</span>
      ) : null}
    </button>
  );
}

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "h-8 whitespace-nowrap rounded-lg px-3.5 text-[13px] font-medium transition-colors",
        active
          ? "bg-white font-semibold text-[#101828] shadow-sm"
          : "text-[#475467] hover:text-[#101828]",
      )}
    >
      {children}
    </button>
  );
}
