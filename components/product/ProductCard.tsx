"use client";

import { Checkbox } from "@/components/ui/checkbox";
import type { Product } from "@/data/products";
import { resolveCategoryLabels } from "@/lib/mappers/categories";
import { productDisplayImages } from "@/lib/mappers/products";
import { useProductStore } from "@/store/useProductStore";
import Image from "next/image";
import * as React from "react";
import { toast } from "sonner";
import { DeleteProductModal } from "./DeleteProductModal";
import { EditProductModal } from "./EditProductModal";
import { ProductActionsMenu } from "./ProductActionsMenu";
import { UnpublishProductModal } from "./UnpublishProductModal";
import {
  listingBadgeClass,
  productListingBadge,
  productSeller,
  productStockLabel,
  stockToneClass,
} from "./productManagementView";

type ProductCardProps = {
  product: Product;
  formatCurrency: (n: number) => string;
  canEditProducts: boolean;
  canDeleteProducts: boolean;
  canPublishProducts: boolean;
  selected?: boolean;
  onSelectedChange?: (checked: boolean) => void;
};

export default function ProductCard({
  product,
  formatCurrency,
  canEditProducts,
  canDeleteProducts,
  canPublishProducts,
  selected = false,
  onSelectedChange,
}: ProductCardProps) {
  const { toggleProductStatus, togglingStatusById, categoriesTree } =
    useProductStore();
  const categoryLabels = resolveCategoryLabels(
    typeof product.categoryId === "number" ? product.categoryId : null,
    product.category,
    categoriesTree,
  );
  const [isEditModalOpen, setIsEditModalOpen] = React.useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = React.useState(false);
  const [isUnpublishModalOpen, setIsUnpublishModalOpen] = React.useState(false);
  const isToggling = !!togglingStatusById[String(product.id)];
  const badge = productListingBadge(product);
  const stock = productStockLabel(product);
  const imageUrl = productDisplayImages(product)[0] ?? product.imageUrl;

  return (
    <div className="relative overflow-hidden rounded-xl border border-[#E4E6EB] bg-white">
      <div className="absolute left-3 top-3 z-10 flex items-center gap-2">
        {canDeleteProducts && onSelectedChange ? (
          <span
            className="inline-flex rounded-sm bg-white/95 p-0.5 shadow-sm"
            onClick={(event) => event.stopPropagation()}
          >
            <Checkbox
              checked={selected}
              onCheckedChange={onSelectedChange}
              className="h-4 w-4 border-[#D0D5DD]"
              aria-label={`Select ${product.name}`}
            />
          </span>
        ) : null}
        <span
          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${listingBadgeClass(badge)}`}
        >
          {badge}
        </span>
      </div>

      <div className="absolute right-3 top-3 z-10">
        <ProductActionsMenu
          product={product}
          canEditProducts={canEditProducts}
          canDeleteProducts={canDeleteProducts}
          canPublishProducts={canPublishProducts}
          isPublishing={isToggling}
          onEdit={() => setIsEditModalOpen(true)}
          onUnpublish={() => setIsUnpublishModalOpen(true)}
          onPublish={async () => {
            const ok = await toggleProductStatus(product.id);
            if (ok) toast.success("Product published");
            else toast.error("Failed to update product status");
          }}
          onDelete={() => setIsDeleteModalOpen(true)}
        />
      </div>

      <div className="p-2 pb-0">
        <div className="relative h-44 w-full overflow-hidden rounded-xl bg-[#F2F4F7]">
          {imageUrl ? (
            <Image
              src={imageUrl}
              alt={product.name}
              fill
              className="rounded-xl object-cover"
              unoptimized
            />
          ) : null}
        </div>
      </div>

      <div className="space-y-1 p-3.5">
        <p className="text-[12px] text-[#98A2B3]">
          {categoryLabels.category || product.category} · {productSeller(product)}
        </p>
        <h3 className="line-clamp-2 text-[14px] font-semibold leading-5 text-[#101828]">
          {product.name}
        </h3>
        <div className="flex items-end justify-between gap-2 pt-1">
          <p className="shrink-0 text-[15px] font-semibold text-[#101828]">
            {formatCurrency(product.price)}
          </p>
          <p
            title={stock.tooltip ?? stock.text}
            className={`min-w-0 truncate text-right text-[12px] font-medium ${stockToneClass(stock.tone)}`}
          >
            {stock.text}
          </p>
        </div>
      </div>

      <EditProductModal
        isOpen={isEditModalOpen && canEditProducts}
        onClose={() => setIsEditModalOpen(false)}
        product={product}
        onRequestDelete={
          canDeleteProducts
            ? () => {
                setIsEditModalOpen(false);
                setIsDeleteModalOpen(true);
              }
            : undefined
        }
      />

      <DeleteProductModal
        isOpen={isDeleteModalOpen && canDeleteProducts}
        onClose={() => setIsDeleteModalOpen(false)}
        product={product}
      />
      <UnpublishProductModal
        isOpen={isUnpublishModalOpen && canPublishProducts}
        onClose={() => setIsUnpublishModalOpen(false)}
        product={product}
      />
    </div>
  );
}
