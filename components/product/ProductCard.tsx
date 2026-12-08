"use client";

import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Switch } from "@/components/ui/switch";
import type { Product, ProductStatus } from "@/data/products";
import { resolveCategoryLabels } from "@/lib/mappers/categories";
import { useProductStore } from "@/store/useProductStore";
import { Ellipsis } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";
import { DeleteProductModal } from "./DeleteProductModal";
import { EditProductModal } from "./EditProductModal";
import { ProductImageGallery } from "./ProductImageGallery";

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
    categoriesTree
  );
  const [isEditModalOpen, setIsEditModalOpen] = React.useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = React.useState(false);
  const isToggling = !!togglingStatusById[String(product.id)];
  const isActive = product.status !== "Unavailable";
  const discountPercent =
    typeof product.discountPercent === "number" &&
    Number.isFinite(product.discountPercent) &&
    product.discountPercent > 0
      ? product.discountPercent
      : null;
  const bulkTiers = product.bulkTiers ?? [];

  const getStatusBadgeClass = (status: ProductStatus) => {
    switch (status) {
      case "Available":
        return "badge-success";
      case "Unavailable":
        return "badge-neutral";
      case "LowStock":
        return "badge-warning";
      case "OutOfStock":
        return "badge-danger";
      default:
        return "badge-neutral";
    }
  };

  return (
    <div className="bg-white rounded-xl border border-neutral-100 shadow-xs relative overflow-hidden">
      <div className="absolute top-4 left-4 z-10 flex flex-wrap items-center gap-2">
        {canDeleteProducts && onSelectedChange ? (
          <span
            className="inline-flex rounded-sm bg-white/90 p-0.5 shadow-sm"
            onClick={(event) => event.stopPropagation()}
          >
            <Checkbox
              checked={selected}
              onCheckedChange={onSelectedChange}
              className="h-5 w-5 border-[#D0D5DD]"
              aria-label={`Select ${product.name}`}
            />
          </span>
        ) : null}
        <span className={`badge ${getStatusBadgeClass(product.status)}`}>
          {product.status}
        </span>
        {product.isPriority ? (
          <span className="badge bg-[#EEF4FF] text-primary">Priority</span>
        ) : null}
        {discountPercent !== null && (
          <span className="badge badge-danger">{discountPercent}% off</span>
        )}
      </div>

      {/* Top Right Action Buttons */}
      <div className="absolute top-4 right-4 z-10">
        {canEditProducts || canDeleteProducts || canPublishProducts ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                className="size-7 bg-[#E8EEFF] backdrop-blur-[5.974740982055664px]"
                style={{
                  boxShadow:
                    "-1.57px 1.57px 1.57px 0px #FFFFFF16 inset, 1.57px -1.57px 1.57px 0px #A5A5A516 inset",
                }}
              >
                <Ellipsis className="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="border-0" align="end">
              {canEditProducts && (
                <DropdownMenuItem
                  onClick={() => setIsEditModalOpen(true)}
                  className="text-[#0B1E66]"
                >
                  Edit
                </DropdownMenuItem>
              )}
              {canPublishProducts && (
                <DropdownMenuItem
                  disabled={isToggling}
                  className={
                    product.status !== "Unavailable"
                      ? "text-[#DD900D]"
                      : "text-[#0F973D]"
                  }
                  onClick={async () => {
                    const ok = await toggleProductStatus(product.id);
                    if (ok) {
                      toast.success(
                        isActive ? "Product unpublished" : "Product published",
                      );
                    } else {
                      toast.error("Failed to update product status");
                    }
                  }}
                >
                  {isActive ? "Unpublish" : "Publish"}
                </DropdownMenuItem>
              )}
              {canDeleteProducts && (
                <DropdownMenuItem
                  className="text-red-500"
                  onClick={() => setIsDeleteModalOpen(true)}
                >
                  Delete
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}
      </div>

      <ProductImageGallery product={product} />

      <div className="p-4 sm:p-5 space-y-3">
        <div>
          <h3 className="font-semibold text-primary text-base sm:text-lg mb-1 line-clamp-2">
            {product.name}
          </h3>
          <p className="text-neutral-500 text-xs sm:text-sm line-clamp-2">
            {product.description}
          </p>
          <p className="text-neutral-500 text-xs sm:text-sm mt-1">
            Product ID: {product.id}
          </p>
        </div>

        <div className="space-y-2">
          <div className="flex justify-between items-center text-sm">
            <span className="text-neutral-500">Price:</span>
            <span className="font-semibold text-primary">
              {formatCurrency(product.price)}
            </span>
          </div>

          {discountPercent !== null && (
            <div className="flex justify-between items-center text-sm">
              <span className="text-neutral-500">Discount:</span>
              <span className="font-semibold text-[#DD900D]">
                {discountPercent}%
              </span>
            </div>
          )}

          {bulkTiers.length > 0 && (
            <div className="space-y-1.5">
              <span className="text-neutral-500 text-sm">Bulk Tiers:</span>
              {bulkTiers.map((tier) => (
                <div
                  key={`${tier.min_qty}-${tier.price}`}
                  className="flex justify-between items-center text-sm"
                >
                  <span className="text-neutral-500">{tier.min_qty}+ qty</span>
                  <span className="font-semibold text-primary">
                    {formatCurrency(tier.price)}
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="flex justify-between items-center text-sm">
            <span className="text-neutral-500">Category:</span>
            <span className="font-semibold text-primary">
              {categoryLabels.category}
            </span>
          </div>

          <div className="flex justify-between items-center text-sm">
            <span className="text-neutral-500">Sub-category:</span>
            <span className="font-semibold text-primary">
              {categoryLabels.subCategory || "-"}
            </span>
          </div>

          <div className="flex justify-between items-center text-sm">
            <span className="text-neutral-500">Stock Level:</span>
            <span
              className={`font-semibold ${
                product.stockLevel < 100 ? "text-danger-500" : "text-[#0F973D]"
              }`}
            >
              {new Intl.NumberFormat("en-US").format(product.stockLevel)}
            </span>
          </div>

          <div className="flex justify-between items-center text-sm">
            <span className="text-neutral-500">Weight:</span>
            <span className="font-semibold text-primary">
              {product.weight == null ? "—" : `${product.weight} kg`}
            </span>
          </div>
        </div>

        {/* Bottom CTA Section */}
        <div className="pt-2 border-t border-neutral-100 flex items-center justify-end gap-2">
          {/* <button className="flex items-center gap-1 sm:gap-2 text-primary font-medium text-xs sm:text-sm hover:underline shrink-0">
            <span className="hidden sm:inline">View Product</span>
            <span className="sm:hidden">View</span>
            <ArrowRight className="size-3 sm:size-4" />
          </button> */}
          <Switch
            checked={isActive}
            disabled={isToggling || !canPublishProducts}
            onCheckedChange={async () => {
              if (!canPublishProducts) return;
              const ok = await toggleProductStatus(product.id);
              if (ok) {
                toast.success("Product status updated");
              } else {
                toast.error("Failed to update product status");
              }
            }}
          />
        </div>
      </div>

      <EditProductModal
        isOpen={isEditModalOpen && canEditProducts}
        onClose={() => setIsEditModalOpen(false)}
        product={product}
      />

      <DeleteProductModal
        isOpen={isDeleteModalOpen && canDeleteProducts}
        onClose={() => setIsDeleteModalOpen(false)}
        product={product}
      />
    </div>
  );
}
