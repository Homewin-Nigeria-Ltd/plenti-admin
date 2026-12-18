"use client";

import * as React from "react";
import Image from "next/image";
import type { Product } from "@/data/products";
import { Checkbox } from "@/components/ui/checkbox";
import { EditProductModal } from "./EditProductModal";
import { DeleteProductModal } from "./DeleteProductModal";
import { ProductActionsMenu } from "./ProductActionsMenu";
import { UnpublishProductModal } from "./UnpublishProductModal";
import { toast } from "sonner";
import { Pencil } from "lucide-react";
import { resolveCategoryLabels } from "@/lib/mappers/categories";
import { productDisplayImages } from "@/lib/mappers/products";
import { useProductStore } from "@/store/useProductStore";
import ProductListFooter from "./ProductListFooter";
import {
  listingDotClass,
  listingTextClass,
  productListingBadge,
  productSeller,
  productSku,
  productStockLabel,
  productUpdatedLabel,
  stockToneClass,
} from "./productManagementView";

type ProductTableProps = {
  products: Product[];
  total: number;
  loadedCount: number;
  loadingMore?: boolean;
  canLoadMore: boolean;
  canEditProducts: boolean;
  canDeleteProducts: boolean;
  canPublishProducts: boolean;
  selectedIds?: Set<number>;
  onSelectedChange?: (productId: number, checked: boolean) => void;
  onToggleSelectAll?: (checked: boolean) => void;
  onLoadMore: () => void;
  formatCurrency: (n: number) => string;
};

export default function ProductTable({
  products,
  total,
  loadedCount,
  loadingMore = false,
  canLoadMore,
  canEditProducts,
  canDeleteProducts,
  canPublishProducts,
  selectedIds,
  onSelectedChange,
  onToggleSelectAll,
  onLoadMore,
  formatCurrency,
}: ProductTableProps) {
  const { toggleProductStatus, togglingStatusById, categoriesTree } =
    useProductStore();
  const [selectedProduct, setSelectedProduct] = React.useState<Product | null>(
    null,
  );
  const [isEditModalOpen, setIsEditModalOpen] = React.useState(false);
  const [productToDelete, setProductToDelete] = React.useState<Product | null>(
    null,
  );
  const [isDeleteModalOpen, setIsDeleteModalOpen] = React.useState(false);
  const [productToUnpublish, setProductToUnpublish] =
    React.useState<Product | null>(null);

  const pageIds = products
    .map((product) => Number(product.id))
    .filter((id) => Number.isFinite(id) && id > 0);
  const selectedOnPage = pageIds.filter((id) => selectedIds?.has(id)).length;
  const allSelected = pageIds.length > 0 && selectedOnPage === pageIds.length;

  if (total === 0 || products.length === 0) {
    return (
      <div className="py-12 text-center text-sm text-[#667085]">
        No products found matching your search criteria.
      </div>
    );
  }

  return (
    <>
      <div className="overflow-x-auto rounded-2xl border border-[#E4E6EB] bg-white">
        <table className="min-w-[940px] w-full text-left">
          <thead>
            <tr className="border-b border-[#E4E6EB] text-[12px] font-medium text-[#667085]">
              <th className="w-10 px-4 py-3">
                {canDeleteProducts && onSelectedChange ? (
                  <Checkbox
                    checked={allSelected}
                    onCheckedChange={(checked) => onToggleSelectAll?.(checked)}
                    aria-label="Select all products on this page"
                  />
                ) : null}
              </th>
              <th className="px-3 py-3.5">Product</th>
              <th className="px-3 py-3.5">Category</th>
              <th className="px-3 py-3.5">Sold by</th>
              <th className="px-3 py-3.5 text-right">Price</th>
              <th className="px-3 py-3.5">Stock</th>
              <th className="px-3 py-3.5">Status</th>
              <th className="px-3 py-3.5">Updated</th>
              <th className="w-24 px-3 py-3.5" />
            </tr>
          </thead>
          <tbody>
            {products.map((product) => {
              const categoryLabels = resolveCategoryLabels(
                typeof product.categoryId === "number"
                  ? product.categoryId
                  : null,
                product.category,
                categoriesTree,
              );
              const imageUrl =
                productDisplayImages(product)[0] ?? product.imageUrl;
              const badge = productListingBadge(product);
              const stock = productStockLabel(product);

              return (
                <tr
                  key={product.id}
                  className="border-b border-[#EEF0F3] last:border-0"
                >
                  <td className="px-4 py-3 align-middle">
                    {canDeleteProducts && onSelectedChange ? (
                      <span onClick={(event) => event.stopPropagation()}>
                        <Checkbox
                          checked={selectedIds?.has(Number(product.id)) ?? false}
                          onCheckedChange={(checked) =>
                            onSelectedChange(Number(product.id), checked)
                          }
                          aria-label={`Select ${product.name}`}
                        />
                      </span>
                    ) : null}
                  </td>
                  <td className="px-3 py-3.5">
                    <div className="flex items-center gap-3">
                      <div className="relative size-11 shrink-0 overflow-hidden rounded-xl bg-[#EEF1F5]">
                        {imageUrl ? (
                          <Image
                            src={imageUrl}
                            alt={product.name}
                            fill
                            className="rounded-xl object-contain p-1.5"
                            unoptimized
                          />
                        ) : null}
                      </div>
                      <div className="min-w-0 max-w-[220px]">
                        <p className="line-clamp-2 text-[14px] font-semibold leading-5 text-[#101828]">
                          {product.name}
                        </p>
                        <p className="truncate text-[12px] text-[#98A2B3]">
                          {[
                            productSku(product) !== "-"
                              ? productSku(product)
                              : null,
                            product.brand?.trim() || null,
                          ]
                            .filter(Boolean)
                            .join(" · ") || "-"}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-3.5 text-[13px] text-[#344054]">
                    {categoryLabels.category}
                  </td>
                  <td className="px-3 py-3.5">
                    <p className="text-[13px] font-semibold text-[#101828]">
                      {productSeller(product)}
                    </p>
                    <p className="text-[12px] text-[#98A2B3]">
                      {productSeller(product)} stock
                    </p>
                  </td>
                  <td className="px-3 py-3.5 text-right text-[13px] font-semibold text-[#101828]">
                    {formatCurrency(product.price)}
                  </td>
                  <td
                    title={stock.tooltip ?? stock.text}
                    className={`max-w-[220px] px-3 py-3.5 text-[12px] font-medium ${stockToneClass(stock.tone)}`}
                  >
                    {stock.text}
                  </td>
                  <td className="px-3 py-3.5">
                    <span
                      className={`inline-flex items-center gap-1.5 text-[12px] font-medium ${listingTextClass(badge)}`}
                    >
                      <span
                        className={`size-1.5 rounded-full ${listingDotClass(badge)}`}
                      />
                      {badge}
                    </span>
                  </td>
                  <td className="px-3 py-3.5 text-[13px] text-[#667085]">
                    {productUpdatedLabel(product)}
                  </td>
                  <td className="px-3 py-3.5">
                    <div className="flex items-center justify-end gap-1">
                      {canEditProducts ? (
                        <button
                          type="button"
                          aria-label={`Edit ${product.name}`}
                          className="inline-flex size-8 items-center justify-center rounded-lg text-[#667085] hover:bg-[#F2F4F7]"
                          onClick={() => {
                            setSelectedProduct(product);
                            setIsEditModalOpen(true);
                          }}
                        >
                          <Pencil className="size-4" />
                        </button>
                      ) : null}
                      <ProductActionsMenu
                        product={product}
                        canEditProducts={canEditProducts}
                        canDeleteProducts={canDeleteProducts}
                        canPublishProducts={canPublishProducts}
                        isPublishing={!!togglingStatusById[String(product.id)]}
                        triggerClassName="bg-transparent shadow-none text-[#667085] hover:bg-[#F2F4F7]"
                        onEdit={() => {
                          setSelectedProduct(product);
                          setIsEditModalOpen(true);
                        }}
                        onUnpublish={() => setProductToUnpublish(product)}
                        onPublish={async () => {
                          const ok = await toggleProductStatus(product.id);
                          if (ok) toast.success("Product published");
                          else toast.error("Failed to update product status");
                        }}
                        onDelete={() => {
                          setProductToDelete(product);
                          setIsDeleteModalOpen(true);
                        }}
                      />
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <ProductListFooter
        loadedCount={loadedCount}
        total={total}
        canLoadMore={canLoadMore}
        loadingMore={loadingMore}
        onLoadMore={onLoadMore}
      />
      <EditProductModal
        isOpen={isEditModalOpen && canEditProducts}
        onClose={() => {
          setIsEditModalOpen(false);
          setSelectedProduct(null);
        }}
        product={selectedProduct}
        onRequestDelete={
          canDeleteProducts
            ? () => {
                if (selectedProduct) setProductToDelete(selectedProduct);
                setIsEditModalOpen(false);
                setIsDeleteModalOpen(true);
              }
            : undefined
        }
      />
      <DeleteProductModal
        isOpen={isDeleteModalOpen && canDeleteProducts}
        onClose={() => {
          setIsDeleteModalOpen(false);
          setProductToDelete(null);
        }}
        product={productToDelete}
      />
      <UnpublishProductModal
        isOpen={!!productToUnpublish && canPublishProducts}
        onClose={() => setProductToUnpublish(null)}
        product={productToUnpublish}
      />
    </>
  );
}
