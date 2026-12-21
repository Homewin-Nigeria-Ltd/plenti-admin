"use client";

import * as React from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { X } from "lucide-react";
import { toast } from "sonner";
import api from "@/lib/api";
import type { Product } from "@/data/products";
import { useProductStore } from "@/store/useProductStore";
import { useInventoryStore } from "@/store/useInventoryStore";
import { useFilesPreview } from "@/lib/useFilePreview";
import { useImageCropQueue } from "@/lib/useImageCropQueue";
import { uploadImages } from "@/lib/upload";
import { ImageCropDialog } from "@/components/common/ImageCropDialog";
import { ProductImagesField } from "@/components/product/ProductImagesField";
import {
  ProductFormBody,
  emptyProductFormValues,
  type ProductFormValues,
  type ProductWarehouseStockRow,
} from "@/components/product/ProductFormFields";
import {
  bulkTiersEqual,
  parseBulkTierRows,
  productToBulkTierRows,
} from "@/components/product/BulkTiersFields";
import type {
  ProductWarehouseStock,
  UpdateProductRequest,
} from "@/types/ProductTypes";
import { productSku, productUpdatedLabel } from "./productManagementView";

const MAX_PHOTOS = 6;
function productImageUrls(product: Product): string[] {
  const fromImages = (product.images ?? []).filter(
    (url): url is string =>
      typeof url === "string" &&
      url.length > 0 &&
      !url.includes("picsum.photos"),
  );
  if (fromImages.length > 0) return Array.from(new Set(fromImages));
  if (product.imageUrl && !product.imageUrl.includes("picsum.photos")) {
    return [product.imageUrl];
  }
  return [];
}

function resolveCategorySelection(
  rawCategoryId: number | null,
  categoriesTree: Array<{
    id: number;
    subcategories?: Array<{ id: number }>;
  }>,
): { categoryId: number | null; subCategoryId: number | null } {
  if (!rawCategoryId) return { categoryId: null, subCategoryId: null };

  const parentMatch = categoriesTree.find((c) => c.id === rawCategoryId);
  if (parentMatch) return { categoryId: parentMatch.id, subCategoryId: null };

  const parentOfSub = categoriesTree.find((c) =>
    c.subcategories?.some((s) => s.id === rawCategoryId),
  );
  if (parentOfSub)
    return { categoryId: parentOfSub.id, subCategoryId: rawCategoryId };

  return { categoryId: rawCategoryId, subCategoryId: null };
}

function compareAtFromProduct(product: Product): string {
  if (
    typeof product.compareAtPrice === "number" &&
    product.compareAtPrice > 0
  ) {
    return String(product.compareAtPrice);
  }
  const discount = product.discountPercent;
  if (typeof discount === "number" && discount > 0 && discount < 100) {
    return String(Math.round(product.price / (1 - discount / 100)));
  }
  return "";
}

type RawStockByWarehouseItem = {
  warehouse_id?: number | null;
  id?: number | null;
  warehouse_name?: string | null;
  name?: string | null;
  quantity?: number | string | null;
  units?: number | string | null;
  stock?: number | string | null;
};

function parseWarehouseStockRows(
  rawList: RawStockByWarehouseItem[] | null | undefined,
  warehouses: Array<{ id: number; name: string }>,
): ProductWarehouseStockRow[] {
  if (!Array.isArray(rawList) || rawList.length === 0) return [];
  const rows: ProductWarehouseStockRow[] = [];
  const seen = new Set<number>();
  for (const item of rawList) {
    if (!item || typeof item !== "object") continue;
    let warehouseId: number | null = null;
    const rawId = Number(item.warehouse_id ?? item.id);
    if (Number.isFinite(rawId) && rawId > 0) {
      warehouseId = rawId;
    } else {
      const name = String(item.name ?? item.warehouse_name ?? "")
        .trim()
        .toLowerCase();
      if (name) {
        const match = warehouses.find(
          (w) => w.name.trim().toLowerCase() === name,
        );
        if (match) warehouseId = Number(match.id);
      }
    }
    if (warehouseId == null || seen.has(warehouseId)) continue;
    seen.add(warehouseId);
    const qty = Number(item.units ?? item.quantity ?? item.stock ?? 0);
    rows.push({
      warehouseId,
      quantity: String(Number.isFinite(qty) && qty >= 0 ? qty : 0),
    });
  }
  return rows;
}

function warehouseRowsToPayload(
  rows: ProductWarehouseStockRow[],
): ProductWarehouseStock[] {
  const out: ProductWarehouseStock[] = [];
  const seen = new Set<number>();
  for (const row of rows) {
    if (row.warehouseId == null || seen.has(row.warehouseId)) continue;
    const qty = Number(row.quantity);
    if (!Number.isFinite(qty) || qty < 0) continue;
    seen.add(row.warehouseId);
    out.push({
      warehouse_id: row.warehouseId,
      quantity: Math.floor(qty),
    });
  }
  return out;
}

function valuesFromProduct(
  product: Product,
  categoriesTree: Array<{ id: number; subcategories?: Array<{ id: number }> }>,
  warehouseStocks: ProductWarehouseStockRow[],
): ProductFormValues {
  const resolved = resolveCategorySelection(
    typeof product.categoryId === "number" ? product.categoryId : null,
    categoriesTree,
  );
  const specs = (product.specifications ?? []).map((row) => ({
    key: row.name,
    value: row.value,
  }));
  const variants = product.variants ?? [];
  return {
    ...emptyProductFormValues(),
    productName: product.name,
    description: product.description ?? "",
    categoryId: resolved.categoryId,
    subCategoryId: resolved.subCategoryId,
    brand: product.brand ?? "",
    modelName: product.packSize ?? "",
    specs: specs.length ? specs : [{ key: "", value: "" }],
    sellingPrice: String(product.price ?? ""),
    compareAt: compareAtFromProduct(product),
    discountPercent:
      typeof product.discountPercent === "number" && product.discountPercent > 0
        ? String(product.discountPercent)
        : "",
    bulkTiers: productToBulkTierRows(product),
    sku: productSku(product),
    barcode: product.barcode ?? "",
    weight: product.weight == null ? "" : String(product.weight),
    hasVariants: variants.length > 0,
    variants,
    warehouseStocks,
    visibility: product.status === "Unavailable" ? "unpublished" : "publish",
    isPriority: !!product.isPriority,
  };
}

type EditProductModalProps = {
  isOpen: boolean;
  onClose: () => void;
  product: Product | null;
  onRequestDelete?: () => void;
};

export function EditProductModal({
  isOpen,
  onClose,
  product,
  onRequestDelete,
}: EditProductModalProps) {
  const {
    categoriesTree,
    loadingCategories,
    fetchCategories,
    updateProduct,
    updatingById,
  } = useProductStore();
  const { warehouses, fetchWarehouses } = useInventoryStore();

  const [values, setValues] = React.useState<ProductFormValues>(
    emptyProductFormValues(),
  );
  const [baseline, setBaseline] = React.useState("");
  const [originalWarehouses, setOriginalWarehouses] = React.useState<
    ProductWarehouseStock[]
  >([]);
  const [selectedFiles, setSelectedFiles] = React.useState<File[]>([]);
  const [existingImageUrls, setExistingImageUrls] = React.useState<string[]>(
    [],
  );
  const [originalImageUrls, setOriginalImageUrls] = React.useState<string[]>(
    [],
  );
  const [uploadingImage, setUploadingImage] = React.useState(false);
  const selectedPreviews = useFilesPreview(selectedFiles);
  const {
    cropImageSrc,
    isCropOpen,
    fileInputRef,
    enqueue,
    handleApply: handleCropApply,
    resetQueue,
  } = useImageCropQueue((file) => {
    setSelectedFiles((prev) => {
      if (prev.length >= MAX_PHOTOS) return prev;
      return [...prev, file].slice(0, MAX_PHOTOS);
    });
  });
  const wasOpenRef = React.useRef(false);
  const initializedForProductRef = React.useRef<string | number | null>(null);

  const patchValues = (patch: Partial<ProductFormValues>) => {
    setValues((prev) => ({ ...prev, ...patch }));
  };

  const snapshot = (next: ProductFormValues, images: string[]) =>
    JSON.stringify({ values: next, images });

  React.useEffect(() => {
    if (!isOpen) {
      wasOpenRef.current = false;
      initializedForProductRef.current = null;
      resetQueue();
      return;
    }

    if (!wasOpenRef.current) {
      wasOpenRef.current = true;
      fetchCategories();
      fetchWarehouses({ per_page: 100 });
    }

    if (!product) return;
    const productKey = product.id;
    if (initializedForProductRef.current === productKey) return;
    initializedForProductRef.current = productKey;

    const urls = productImageUrls(product);
    const initialRows: ProductWarehouseStockRow[] = (
      product.stockByWarehouse ?? []
    )
      .filter((entry) => entry.warehouseId != null)
      .map((entry) => ({
        warehouseId: Number(entry.warehouseId),
        quantity: String(entry.quantity ?? 0),
      }));
    const nextValues = valuesFromProduct(product, categoriesTree, initialRows);
    setValues(nextValues);
    setOriginalWarehouses(warehouseRowsToPayload(initialRows));
    setExistingImageUrls(urls);
    setOriginalImageUrls(urls);
    setSelectedFiles([]);
    setBaseline(snapshot(nextValues, urls));
    resetQueue();
  }, [
    isOpen,
    product,
    categoriesTree,
    warehouses,
    fetchCategories,
    fetchWarehouses,
    resetQueue,
  ]);

  React.useEffect(() => {
    if (!isOpen || !product?.id) return;
    let cancelled = false;
    api
      .get<{
        data?: {
          stock_by_warehouse?: RawStockByWarehouseItem[] | null;
        };
      }>(`/api/admin/products/${product.id}`)
      .then(({ data }) => {
        if (cancelled) return;
        const rows = parseWarehouseStockRows(
          data?.data?.stock_by_warehouse,
          warehouses,
        );
        const normalized = warehouseRowsToPayload(rows);
        setOriginalWarehouses(normalized);
        const urls = productImageUrls(product);
        setValues((prev) => {
          const next = { ...prev, warehouseStocks: rows };
          setBaseline(snapshot(next, urls));
          return next;
        });
      })
      .catch(() => {
        // Keep initial warehouse stock rows if detail fetch fails
      });
    return () => {
      cancelled = true;
    };
    // Only re-fetch when the modal opens for a product
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, product?.id]);

  React.useEffect(() => {
    if (!isOpen || !product) return;
    if (values.categoryId != null) return;
    if (categoriesTree.length === 0) return;
    const resolved = resolveCategorySelection(
      typeof product.categoryId === "number" ? product.categoryId : null,
      categoriesTree,
    );
    patchValues({
      categoryId: resolved.categoryId,
      subCategoryId: resolved.subCategoryId,
    });
  }, [isOpen, product, categoriesTree, values.categoryId]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!product) return;

    const patch: UpdateProductRequest = {};
    const nameTrim = values.productName.trim();
    if (nameTrim && nameTrim !== product.name) patch.name = nameTrim;

    const descTrim = values.description.trim();
    if (descTrim !== (product.description ?? "").trim()) {
      patch.description = descTrim;
    }

    const price = Number(values.sellingPrice);
    if (!Number.isFinite(price) || price <= 0) {
      toast.error("Please enter a valid selling price");
      return;
    }
    if (price !== product.price) patch.price = price;

    const parsedTiers = parseBulkTierRows(values.bulkTiers);
    if (!parsedTiers.ok) {
      toast.error(parsedTiers.message);
      return;
    }
    const originalTiers = productToBulkTierRows(product);
    const originalParsed = parseBulkTierRows(originalTiers);
    const originalBulkTiers = originalParsed.ok ? originalParsed.tiers : [];
    if (!bulkTiersEqual(parsedTiers.tiers, originalBulkTiers)) {
      patch.bulk_tiers = parsedTiers.tiers;
    }

    const nextWarehouses: ProductWarehouseStock[] = [];
    const seenWarehouseIds = new Set<number>();
    for (const row of values.warehouseStocks) {
      if (row.warehouseId == null) continue;
      const qty = Number(row.quantity);
      if (!Number.isFinite(qty) || qty < 0) {
        toast.error("Please enter a valid stock quantity");
        return;
      }
      if (seenWarehouseIds.has(row.warehouseId)) continue;
      seenWarehouseIds.add(row.warehouseId);
      nextWarehouses.push({
        warehouse_id: row.warehouseId,
        quantity: Math.floor(qty),
      });
    }
    if (JSON.stringify(nextWarehouses) !== JSON.stringify(originalWarehouses)) {
      patch.warehouses = nextWarehouses;
    }

    const skuTrim = values.sku.trim();
    const originalSku = productSku(product);
    if (skuTrim && skuTrim !== "-" && skuTrim !== originalSku) {
      patch.sku = skuTrim;
    }

    const barcodeTrim = values.barcode.trim();
    if (barcodeTrim !== (product.barcode ?? "").trim()) {
      patch.barcode = barcodeTrim || null;
    }

    const brandTrim = values.brand.trim();
    if (brandTrim !== (product.brand ?? "").trim()) {
      patch.brand = brandTrim || null;
    }

    const packSizeTrim = values.modelName.trim();
    if (packSizeTrim !== (product.packSize ?? "").trim()) {
      patch.pack_size = packSizeTrim || null;
    }

    const nextSpecs = values.specs
      .map((row) => ({ name: row.key.trim(), value: row.value.trim() }))
      .filter((row) => row.name && row.value);
    const originalSpecs = (product.specifications ?? []).map((row) => ({
      name: row.name.trim(),
      value: row.value.trim(),
    }));
    if (JSON.stringify(nextSpecs) !== JSON.stringify(originalSpecs)) {
      patch.specifications = nextSpecs;
    }

    const weightRaw = values.weight.trim();
    const originalWeight =
      typeof product.weight === "number" ? product.weight : null;
    if (weightRaw === "") {
      if (originalWeight !== null) patch.weight = null;
    } else {
      const weightValue = Number(weightRaw);
      if (!Number.isFinite(weightValue) || weightValue <= 0) {
        toast.error("Please enter a valid weight in kg");
        return;
      }
      if (weightValue !== originalWeight) patch.weight = weightValue;
    }

    const resolvedCategoryId = values.subCategoryId ?? values.categoryId;
    const originalCategoryId =
      typeof product.categoryId === "number" ? product.categoryId : null;
    if (resolvedCategoryId && resolvedCategoryId !== originalCategoryId) {
      patch.category_id = resolvedCategoryId;
    }

    const compareRaw = values.compareAt.trim();
    if (compareRaw !== "") {
      const compareAtValue = Number(compareRaw);
      if (!Number.isFinite(compareAtValue) || compareAtValue <= 0) {
        toast.error("Please enter a valid compare-at price");
        return;
      }
    }

    const discountRaw = values.discountPercent.trim();
    const originalDiscount =
      typeof product.discountPercent === "number"
        ? product.discountPercent
        : null;
    if (discountRaw === "") {
      if (originalDiscount !== null && originalDiscount !== 0) {
        patch.discount_percent = 0;
      }
    } else {
      const discount = Number(discountRaw);
      if (!Number.isFinite(discount) || discount < 0 || discount > 100) {
        toast.error("Please enter a valid discount percent (0–100)");
        return;
      }
      if (discount !== originalDiscount) patch.discount_percent = discount;
    }

    const isActive = values.visibility === "publish";
    const currentlyActive = product.status !== "Unavailable";
    if (isActive !== currentlyActive) patch.is_active = isActive;

    const currentlyPriority = !!product.isPriority;
    if (values.isPriority !== currentlyPriority) {
      patch.is_priority = values.isPriority;
    }

    const imagesChanged =
      selectedFiles.length > 0 ||
      existingImageUrls.join("|") !== originalImageUrls.join("|");

    if (imagesChanged) {
      if (existingImageUrls.length + selectedFiles.length === 0) {
        toast.error("Please keep at least one product image");
        return;
      }

      let uploadedUrls: string[] = [];
      if (selectedFiles.length > 0) {
        setUploadingImage(true);
        const uploadResult = await uploadImages(selectedFiles, "product");
        setUploadingImage(false);
        if (!uploadResult.ok) {
          toast.error(uploadResult.error);
          return;
        }
        uploadedUrls = uploadResult.urls;
      }

      patch.image_urls = [...existingImageUrls, ...uploadedUrls];
    }

    if (Object.keys(patch).length === 0) {
      toast.message("No changes to update");
      return;
    }

    const ok = await updateProduct(product.id, patch);
    if (!ok) return;

    toast.success("Product updated successfully");
    onClose();
  };

  if (!product) return null;

  const isUpdating = !!updatingById[String(product.id)];
  const isSaving = uploadingImage || isUpdating;
  const photoCount = existingImageUrls.length + selectedFiles.length;
  const currentSnapshot = snapshot(values, existingImageUrls);
  const unsaved = currentSnapshot !== baseline || selectedFiles.length > 0;
  const editor = product.updatedBy?.trim() || "-";

  return (
    <>
      <Dialog open={isOpen} onOpenChange={onClose}>
        <DialogContent
          className="flex max-h-[92vh] w-[95vw] max-w-[980px]! flex-col gap-0 p-0 sm:max-w-[980px]!"
          showCloseButton={false}
        >
          <DialogHeader className="relative border-b border-[#E4E6EB] px-5 py-4 sm:px-6">
            <div className="flex items-start justify-between gap-3 pr-10">
              <div>
                <DialogTitle className="text-[16px] font-semibold text-[#101828]">
                  Edit Product
                </DialogTitle>
                <DialogDescription className="text-[12px] text-[#667085]">
                  {productSku(product)} · last edited {productUpdatedLabel(product)}{" "}
                  by {editor}
                </DialogDescription>
              </div>
              {unsaved ? (
                <span className="shrink-0 rounded-full bg-[#FEF0C7] px-2.5 py-1 text-[11px] font-medium text-[#B54708]">
                  1 unsaved change
                </span>
              ) : null}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close dialog"
              className="absolute top-4 right-4 flex size-8 items-center justify-center rounded-lg text-[#667085] hover:bg-[#F2F4F7]"
            >
              <X size={16} />
            </button>
          </DialogHeader>

          <ProductFormBody
            formId="edit-product-form"
            mode="edit"
            values={values}
            onChange={patchValues}
            onSubmit={handleSubmit}
            categoriesTree={categoriesTree}
            loadingCategories={loadingCategories}
            warehouses={warehouses}
            photoCount={photoCount}
            maxPhotos={MAX_PHOTOS}
            photos={
              <ProductImagesField
                existingUrls={existingImageUrls}
                selectedPreviews={selectedPreviews}
                onFilesChosen={(files) => {
                  const remaining =
                    MAX_PHOTOS - existingImageUrls.length - selectedFiles.length;
                  if (remaining <= 0) {
                    toast.error(`You can upload up to ${MAX_PHOTOS} photos`);
                    return;
                  }
                  enqueue(
                    Array.from(files as FileList | File[]).slice(0, remaining),
                  );
                }}
                onRemoveExisting={(url) => {
                  setExistingImageUrls((prev) =>
                    prev.filter((item) => item !== url),
                  );
                }}
                onRemoveSelected={(index) => {
                  setSelectedFiles((prev) =>
                    prev.filter((_, i) => i !== index),
                  );
                }}
                inputId="edit-file-upload"
                fileInputRef={fileInputRef}
                variant="cover"
              />
            }
          />

          <div className="flex flex-col-reverse gap-2 border-t border-[#E4E6EB] px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            {onRequestDelete ? (
              <Button
                type="button"
                variant="ghost"
                className="h-10 rounded-lg text-[#D92D20] hover:bg-[#FEF3F2] hover:text-[#D92D20]"
                onClick={onRequestDelete}
                disabled={isSaving}
              >
                Delete product
              </Button>
            ) : (
              <span />
            )}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
              <Button
                type="button"
                variant="outline"
                className="h-10 rounded-lg border-[#E4E6EB] text-[13px] text-[#344054]"
                onClick={onClose}
                disabled={isSaving}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                form="edit-product-form"
                className="h-10 rounded-lg bg-primary text-white hover:bg-primary/90"
                disabled={isSaving}
              >
                {uploadingImage
                  ? selectedFiles.length > 1
                    ? "Uploading images..."
                    : "Uploading image..."
                  : isUpdating
                    ? "Saving..."
                    : "Save changes"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <ImageCropDialog
        isOpen={isCropOpen}
        imageSrc={cropImageSrc}
        onClose={resetQueue}
        onApply={handleCropApply}
        aspect={1}
        title="Crop Product Image"
      />
    </>
  );
}
