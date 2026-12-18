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
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Field } from "@/components/product/ProductFormFields";
import { categoryImageUrl, getTopLevelCategories } from "@/lib/mappers/categories";
import { uploadImage } from "@/lib/upload";
import { cn } from "@/lib/utils";
import { useCategoryStore } from "@/store/useCategoryStore";
import type { AdminCategory } from "@/types/ProductTypes";
import { ImageIcon, X } from "lucide-react";
import Image from "next/image";
import { toast } from "sonner";

const NO_PARENT = "none";

type CreateCategoryModalProps = {
  isOpen: boolean;
  onClose: () => void;
  category: AdminCategory | null;
  mode?: "parent" | "sub";
};

export function CreateCategoryModal({
  isOpen,
  onClose,
  category,
  mode = "parent",
}: CreateCategoryModalProps) {
  const isSub = mode === "sub";
  const entityLabel = isSub ? "sub-category" : "parent category";
  const {
    parentCategories,
    createCategory,
    updateCategory,
    creatingCategory,
    updatingCategory,
    fetchCategories,
  } = useCategoryStore();
  const [name, setName] = React.useState("");
  const [parentId, setParentId] = React.useState<string>(NO_PARENT);
  const [commission, setCommission] = React.useState("");
  const [imageUrl, setImageUrl] = React.useState("");
  const [selectedFile, setSelectedFile] = React.useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = React.useState<string | null>(null);
  const [isDragging, setIsDragging] = React.useState(false);
  const [uploading, setUploading] = React.useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const isEdit = Boolean(category);
  const saving = creatingCategory || updatingCategory || uploading;

  React.useEffect(() => {
    if (!isOpen || !isSub) return;
    void fetchCategories({ type: "parent" });
  }, [isOpen, isSub, fetchCategories]);

  React.useEffect(() => {
    if (!isOpen) return;
    setName(category?.name ?? "");
    setParentId(
      isSub && category?.parent_id != null
        ? String(category.parent_id)
        : NO_PARENT,
    );
    setCommission(
      category?.commission_rate == null || category.commission_rate === ""
        ? ""
        : String(category.commission_rate),
    );
    setImageUrl(category ? categoryImageUrl(category) ?? "" : "");
    setSelectedFile(null);
    setPreviewUrl(null);
  }, [isOpen, category, isSub]);

  React.useEffect(() => {
    if (!selectedFile) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(selectedFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [selectedFile]);

  const parentOptions = React.useMemo(() => {
    return getTopLevelCategories(parentCategories).filter(
      (cat) => cat.id !== category?.id,
    );
  }, [parentCategories, category?.id]);

  const resetForm = () => {
    setName("");
    setParentId(NO_PARENT);
    setCommission("");
    setImageUrl("");
    setSelectedFile(null);
    setPreviewUrl(null);
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please choose an image file");
      return;
    }
    setSelectedFile(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nameTrim = name.trim();
    if (!nameTrim) {
      toast.error(`Please enter a ${entityLabel} name`);
      return;
    }

    if (isSub && (parentId === NO_PARENT || !parentId)) {
      toast.error("Please select a parent category");
      return;
    }

    let commissionValue: number | undefined;
    if (!isSub) {
      const commissionRaw = commission.trim();
      if (commissionRaw === "") {
        toast.error("Please enter a commission percent");
        return;
      }
      commissionValue = Number(commissionRaw);
      if (
        !Number.isFinite(commissionValue) ||
        commissionValue < 0 ||
        commissionValue > 100
      ) {
        toast.error("Please enter a valid commission percent (0-100)");
        return;
      }
    }

    let image: string | null | undefined;
    if (!isSub) {
      image = imageUrl.trim() || null;
      if (selectedFile) {
        setUploading(true);
        const uploadResult = await uploadImage(selectedFile, "category");
        setUploading(false);
        if (!uploadResult.ok) {
          toast.error(uploadResult.error);
          return;
        }
        image = uploadResult.url;
      }
    }

    const parsedParent = parentId === NO_PARENT ? null : Number(parentId);
    const payload = {
      name: nameTrim,
      parent_id: isSub
        ? Number.isFinite(parsedParent)
          ? parsedParent
          : null
        : null,
      ...(isSub ? {} : { image, commission_rate: commissionValue }),
    };

    const ok =
      isEdit && category
        ? await updateCategory(category.id, payload)
        : await createCategory(payload);

    if (!ok) {
      const { createCategoryError, updateCategoryError } =
        useCategoryStore.getState();
      toast.error(
        (isEdit ? updateCategoryError : createCategoryError) ??
          (isEdit
            ? `Failed to update ${entityLabel}`
            : `Failed to create ${entityLabel}`),
      );
      return;
    }

    toast.success(
      isEdit ? `${entityLabel} updated` : `${entityLabel} created`,
    );
    resetForm();
    onClose();
  };

  const displayPreview = previewUrl || imageUrl || null;

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) handleClose();
      }}
    >
      <DialogContent
        className="flex max-h-[92vh] w-[95vw] max-w-[520px]! flex-col gap-0 p-0 sm:max-w-[520px]!"
        showCloseButton={false}
      >
        <DialogHeader className="relative border-b border-[#EAECF0] px-5 py-4 sm:px-6">
          <DialogTitle className="text-lg font-semibold text-[#101828]">
            {isEdit ? `Edit ${entityLabel}` : `Add ${entityLabel}`}
          </DialogTitle>
          <DialogDescription className="text-sm text-[#667085]">
            {isSub
              ? isEdit
                ? "Update this sub-category or change its parent"
                : "Add a sub-category under a parent category"
              : isEdit
                ? "Update this parent category"
                : "Add a top-level parent category"}
          </DialogDescription>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close dialog"
            className="absolute top-4 right-4 flex size-8 items-center justify-center rounded-full bg-[#F2F4F7]"
          >
            <X color="#344054" size={16} />
          </button>
        </DialogHeader>

        <form
          id="category-form"
          onSubmit={handleSubmit}
          className="flex-1 space-y-4 overflow-y-auto px-5 py-5 sm:px-6"
        >
          <Field label="Name" required htmlFor="category-name">
            <Input
              id="category-name"
              placeholder="e.g. Groceries"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-10 rounded-lg border-[#EAECF0]"
              required
            />
          </Field>

          {isSub ? (
            <Field label="Parent category" required htmlFor="category-parent">
              <Select
                value={parentId === NO_PARENT ? undefined : parentId}
                onValueChange={setParentId}
              >
                <SelectTrigger
                  id="category-parent"
                  className="h-10 w-full! rounded-lg border-[#D0D5DD] outline-none focus:outline-none focus-visible:border-[#98A2B3] focus-visible:ring-0"
                >
                  <SelectValue placeholder="Select parent category" />
                </SelectTrigger>
                <SelectContent>
                  {parentOptions.map((cat) => (
                    <SelectItem key={cat.id} value={String(cat.id)}>
                      {cat.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          ) : (
            <Field label="Commission (%)" required htmlFor="category-commission">
              <Input
                id="category-commission"
                type="number"
                min={0}
                max={100}
                step="0.01"
                placeholder="e.g. 10"
                value={commission}
                onChange={(e) => setCommission(e.target.value)}
                className="h-10 rounded-lg border-[#EAECF0]"
                required
              />
            </Field>
          )}

          {isSub ? null : (
            <div className="space-y-2">
              <p className="text-[13px] font-medium text-[#344054]">Image</p>
              <div
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  handleFile(e.dataTransfer.files?.[0]);
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                className={cn(
                  "rounded-xl border-2 border-dashed p-5 text-center transition-colors",
                  isDragging
                    ? "border-primary bg-primary/5"
                    : "border-[#D0D5DD] bg-[#F8FAFC]",
                )}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/jpg,image/webp"
                  className="hidden"
                  id={`category-image-upload-${mode}`}
                  onChange={(e) => {
                    handleFile(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
                <label
                  htmlFor={`category-image-upload-${mode}`}
                  className="flex cursor-pointer flex-col items-center gap-3"
                >
                  {displayPreview ? (
                    <div className="relative w-full max-w-[240px]">
                      <div className="relative h-32 w-full overflow-hidden rounded-lg border border-[#EAECF0] bg-[#F2F4F7]">
                        <Image
                          src={displayPreview}
                          alt="Category preview"
                          fill
                          sizes="240px"
                          className="object-cover"
                          unoptimized
                        />
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setSelectedFile(null);
                          setImageUrl("");
                        }}
                        className="absolute -top-2 -right-2 flex size-7 items-center justify-center rounded-full border border-[#EAECF0] bg-white shadow-sm"
                        aria-label="Remove image"
                      >
                        <X size={14} color="#344054" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <ImageIcon className="size-8 text-[#98A2B3]" />
                      <p className="text-sm font-medium text-[#344054]">
                        Drag a photo here or browse
                      </p>
                      <p className="text-xs text-[#98A2B3]">
                        JPG or PNG. Square crops work best.
                      </p>
                    </>
                  )}
                </label>
              </div>
              <Input
                id="category-image-url"
                placeholder="Or paste an image URL"
                value={selectedFile ? "" : imageUrl}
                onChange={(e) => {
                  setSelectedFile(null);
                  setImageUrl(e.target.value);
                }}
                className="h-10 rounded-lg border-[#EAECF0]"
              />
            </div>
          )}
        </form>

        <div className="flex flex-col-reverse gap-2 border-t border-[#EAECF0] px-5 py-4 sm:flex-row sm:items-center sm:justify-end sm:px-6">
          <Button
            type="button"
            variant="ghost"
            className="h-10 rounded-lg text-[#344054]"
            onClick={handleClose}
            disabled={saving}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form="category-form"
            className="h-10 rounded-lg bg-primary text-white hover:bg-primary/90"
            disabled={saving}
          >
            {saving
              ? isEdit
                ? "Saving..."
                : "Creating..."
              : isEdit
                ? "Save changes"
                : `Add ${entityLabel}`}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
