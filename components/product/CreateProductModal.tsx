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
} from "@/components/product/ProductFormFields";
import { parseBulkTierRows } from "@/components/product/BulkTiersFields";

type CreateProductModalProps = {
  isOpen: boolean;
  onClose: () => void;
};

const MAX_PHOTOS = 6;

export function CreateProductModal({
  isOpen,
  onClose,
}: CreateProductModalProps) {
  const {
    categoriesTree,
    loadingCategories,
    fetchCategories,
    createProduct,
    creatingProduct,
  } = useProductStore();
  const { warehouses, fetchWarehouses } = useInventoryStore();

  const [values, setValues] = React.useState<ProductFormValues>(
    emptyProductFormValues(),
  );
  const [selectedFiles, setSelectedFiles] = React.useState<File[]>([]);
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

  const patchValues = (patch: Partial<ProductFormValues>) => {
    setValues((prev) => ({ ...prev, ...patch }));
  };

  React.useEffect(() => {
    if (!isOpen) return;
    fetchCategories();
    fetchWarehouses({ per_page: 100 });
  }, [isOpen, fetchCategories, fetchWarehouses]);

  const resetForm = () => {
    setValues(emptyProductFormValues());
    setSelectedFiles([]);
    resetQueue();
  };

  const subCategoryRequired =
    (categoriesTree.find((category) => category.id === values.categoryId)
      ?.subcategories?.length ?? 0) > 0;
  const sellingPriceValue = Number(values.sellingPrice);
  const canPublish =
    selectedFiles.length > 0 &&
    values.productName.trim() !== "" &&
    values.categoryId != null &&
    (!subCategoryRequired || values.subCategoryId != null) &&
    values.brand.trim() !== "" &&
    Number.isFinite(sellingPriceValue) &&
    sellingPriceValue > 0;

  const submitProduct = async (mode: "draft" | "publish") => {
    if (!values.categoryId) {
      toast.error("Please select a category");
      return;
    }
    if (!values.productName.trim()) {
      toast.error("Please enter a product name");
      return;
    }
    if (
      mode === "publish" &&
      subCategoryRequired &&
      values.subCategoryId == null
    ) {
      toast.error("Please select a sub-category");
      return;
    }
    if (mode === "publish" && !values.brand.trim()) {
      toast.error("Please enter a brand");
      return;
    }
    if (selectedFiles.length === 0) {
      toast.error("Please upload at least one product image");
      return;
    }

    const price = Number(values.sellingPrice);
    if (!Number.isFinite(price) || price <= 0) {
      toast.error("Please enter a valid selling price");
      return;
    }

    const weightRaw = values.weight.trim();
    let weightValue: number | undefined;
    if (weightRaw !== "") {
      weightValue = Number(weightRaw);
      if (!Number.isFinite(weightValue) || weightValue <= 0) {
        toast.error("Please enter a valid weight in kg");
        return;
      }
    }

    const compareAtValue = Number(values.compareAt);
    if (values.compareAt.trim() !== "") {
      if (!Number.isFinite(compareAtValue) || compareAtValue <= 0) {
        toast.error("Please enter a valid compare-at price");
        return;
      }
    }

    const discountRaw = values.discountPercent.trim();
    let discount = 0;
    if (discountRaw !== "") {
      discount = Number(discountRaw);
      if (!Number.isFinite(discount) || discount < 0 || discount > 100) {
        toast.error("Please enter a valid discount percent (0–100)");
        return;
      }
    }

    const parsedTiers = parseBulkTierRows(values.bulkTiers);
    if (!parsedTiers.ok) {
      toast.error(parsedTiers.message);
      return;
    }

    const warehousesPayload: Array<{ warehouse_id: number; quantity: number }> =
      [];
    const seenWarehouseIds = new Set<number>();
    for (const row of values.warehouseStocks) {
      if (row.warehouseId == null) continue;
      const qty = Number(row.quantity);
      if (!Number.isFinite(qty) || qty < 0) {
        toast.error("Please enter a valid warehouse stock quantity");
        return;
      }
      if (seenWarehouseIds.has(row.warehouseId)) continue;
      seenWarehouseIds.add(row.warehouseId);
      warehousesPayload.push({
        warehouse_id: row.warehouseId,
        quantity: Math.floor(qty),
      });
    }
    const totalStock = warehousesPayload.reduce(
      (sum, row) => sum + row.quantity,
      0,
    );

    const visibility = mode === "draft" ? "draft" : values.visibility;
    const isActive = visibility === "publish";
    const specifications = values.specs
      .map((row) => ({
        name: row.key.trim(),
        value: row.value.trim(),
      }))
      .filter((row) => row.name && row.value);

    setUploadingImage(true);
    const uploadResult = await uploadImages(selectedFiles, "product");
    setUploadingImage(false);

    if (!uploadResult.ok) {
      toast.error(uploadResult.error);
      return;
    }

    const ok = await createProduct({
      image_urls: uploadResult.urls,
      name: values.productName.trim(),
      category_id: values.categoryId,
      ...(values.subCategoryId != null
        ? { sub_category_id: values.subCategoryId }
        : {}),
      ...(values.brand.trim() ? { brand: values.brand.trim() } : {}),
      ...(values.modelName.trim() ? { pack_size: values.modelName.trim() } : {}),
      ...(values.description.trim()
        ? { description: values.description.trim() }
        : {}),
      ...(specifications.length ? { specifications } : {}),
      selling_price: price,
      ...(values.compareAt.trim() !== "" && Number.isFinite(compareAtValue)
        ? { compare_at_price: compareAtValue }
        : {}),
      ...(discount > 0 ? { discount_percent: discount } : {}),
      ...(parsedTiers.tiers.length > 0
        ? { bulk_tiers: parsedTiers.tiers }
        : {}),
      ...(values.sku.trim() ? { sku: values.sku.trim() } : {}),
      ...(values.barcode.trim() ? { barcode: values.barcode.trim() } : {}),
      ...(weightValue != null ? { weight: weightValue } : {}),
      is_active: isActive,
      is_priority: values.isPriority,
      stock: totalStock,
      ...(warehousesPayload.length > 0
        ? { warehouses: warehousesPayload }
        : {}),
    });

    if (!ok) return;

    toast.success(
      mode === "draft" ? "Draft saved" : "Product created successfully",
    );
    resetForm();
    onClose();
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    await submitProduct(values.visibility === "draft" ? "draft" : "publish");
  };

  const busy = creatingProduct || uploadingImage;
  const photoCount = selectedFiles.length;

  return (
    <>
      <Dialog open={isOpen} onOpenChange={onClose}>
        <DialogContent
          className="flex max-h-[92vh] w-[95vw] max-w-[980px]! flex-col gap-0 p-0 sm:max-w-[980px]!"
          showCloseButton={false}
        >
          <DialogHeader className="relative border-b border-[#E4E6EB] px-5 py-4 sm:px-6">
            <DialogTitle className="text-[16px] font-semibold text-[#101828]">
              Create New Product
            </DialogTitle>
            <DialogDescription className="text-[12px] text-[#667085]">
              Fields marked * are required
            </DialogDescription>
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
            formId="create-product-form"
            mode="create"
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
                selectedPreviews={selectedPreviews}
                onFilesChosen={(files) => {
                  const remaining = MAX_PHOTOS - selectedFiles.length;
                  if (remaining <= 0) {
                    toast.error(`You can upload up to ${MAX_PHOTOS} photos`);
                    return;
                  }
                  enqueue(
                    Array.from(files as FileList | File[]).slice(0, remaining),
                  );
                }}
                onRemoveSelected={(index) => {
                  setSelectedFiles((prev) => prev.filter((_, i) => i !== index));
                }}
                inputId="file-upload"
                fileInputRef={fileInputRef}
                variant="cover"
              />
            }
          />

          <div className="flex flex-col gap-3 border-t border-[#E4E6EB] px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <p className="text-[12px] text-[#98A2B3]">
              {canPublish ? "" : "Fill in the starred fields to publish"}
            </p>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
            <Button
              type="button"
              variant="outline"
              className="h-10 rounded-lg border-[#E4E6EB] text-[13px] text-[#344054]"
              onClick={onClose}
              disabled={busy}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-10 rounded-lg border-[#E4E6EB] text-[13px] text-[#344054]"
              disabled={busy}
              onClick={() => submitProduct("draft")}
            >
              Save as draft
            </Button>
            <Button
              type="submit"
              form="create-product-form"
              className="h-10 rounded-lg bg-primary text-[13px] text-white hover:bg-primary/90 disabled:opacity-100 disabled:bg-primary/40"
              disabled={busy || !canPublish}
            >
              {uploadingImage
                ? selectedFiles.length > 1
                  ? "Uploading images..."
                  : "Uploading image..."
                : creatingProduct
                  ? "Creating product..."
                  : "Publish product"}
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
