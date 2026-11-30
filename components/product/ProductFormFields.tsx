"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import type { AdminCategory } from "@/types/ProductTypes";
import { cn } from "@/lib/utils";
import { Plus, X } from "lucide-react";
import Link from "next/link";
import * as React from "react";

export type ProductVisibility = "publish" | "unpublished" | "draft";

export type ProductFormValues = {
  productName: string;
  description: string;
  categoryId: number | null;
  subCategoryId: number | null;
  brand: string;
  modelName: string;
  specs: Array<{ key: string; value: string }>;
  sellingPrice: string;
  compareAt: string;
  sku: string;
  barcode: string;
  weight: string;
  hasVariants: boolean;
  variants: string[];
  warehouseId: number | null;
  stockQty: string;
  visibility: ProductVisibility;
};

const NAMED_VARIANT_DOTS: Array<{ match: RegExp; color: string }> = [
  { match: /black|noir|obsidian|starlit/i, color: "#101828" },
  { match: /white|ivory|cream/i, color: "#E4E6EB" },
  { match: /blue|navy|palm|azure|cyan/i, color: "#60A5FA" },
  { match: /yellow|gold|sun/i, color: "#F5C518" },
  { match: /green|mint|olive/i, color: "#12B76A" },
  { match: /red|crimson|wine/i, color: "#F04438" },
  { match: /pink|rose/i, color: "#EE46BC" },
  { match: /purple|violet|lilac/i, color: "#7A5AF8" },
  { match: /orange|coral/i, color: "#FB6514" },
  { match: /grey|gray|silver/i, color: "#98A2B3" },
];

const VARIANT_DOTS = [
  "#101828",
  "#60A5FA",
  "#F5C518",
  "#12B76A",
  "#F04438",
  "#7A5AF8",
  "#0E7490",
  "#C11574",
];

function variantDot(name: string) {
  const named = NAMED_VARIANT_DOTS.find((item) => item.match.test(name));
  if (named) return named.color;
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return VARIANT_DOTS[hash % VARIANT_DOTS.length];
}

export function emptyProductFormValues(): ProductFormValues {
  return {
    productName: "",
    description: "",
    categoryId: null,
    subCategoryId: null,
    brand: "",
    modelName: "",
    specs: [{ key: "", value: "" }],
    sellingPrice: "",
    compareAt: "",
    sku: "",
    barcode: "",
    weight: "",
    hasVariants: false,
    variants: [],
    warehouseId: null,
    stockQty: "0",
    visibility: "publish",
  };
}

export function Field({
  label,
  required,
  htmlFor,
  hint,
  children,
}: {
  label: string;
  required?: boolean;
  htmlFor?: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <Label
          htmlFor={htmlFor}
          className="text-[13px] font-medium text-[#344054]"
        >
          {label}
          {required ? <span className="text-[#D92D20]"> *</span> : null}
        </Label>
        {hint ? <p className="text-[11px] text-[#98A2B3]">{hint}</p> : null}
      </div>
      {children}
    </div>
  );
}

export function VisibilityOption({
  name,
  checked,
  onChange,
  title,
  description,
}: {
  name: string;
  checked: boolean;
  onChange: () => void;
  title: string;
  description: string;
}) {
  return (
    <label
      className={cn(
        "flex cursor-pointer items-start gap-3 rounded-xl border px-3 py-3",
        checked ? "border-primary bg-primary/5" : "border-[#EAECF0] bg-white",
      )}
    >
      <input
        type="radio"
        name={name}
        checked={checked}
        onChange={onChange}
        className="mt-1 size-4 accent-primary"
      />
      <span>
        <span className="block text-sm font-medium text-[#101828]">{title}</span>
        <span className="mt-0.5 block text-xs text-[#667085]">
          {description}
        </span>
      </span>
    </label>
  );
}

function ProductVariantsField({
  enabled,
  variants,
  onEnabledChange,
  onChange,
}: {
  enabled: boolean;
  variants: string[];
  onEnabledChange: (next: boolean) => void;
  onChange: (next: string[]) => void;
}) {
  const [adding, setAdding] = React.useState(false);
  const [draft, setDraft] = React.useState("");
  const inputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (adding) inputRef.current?.focus();
  }, [adding]);

  const commitVariant = () => {
    const name = draft.trim();
    if (!name) {
      setAdding(false);
      setDraft("");
      return;
    }
    if (!variants.some((item) => item.toLowerCase() === name.toLowerCase())) {
      onChange([...variants, name]);
    }
    setDraft("");
    setAdding(false);
  };

  return (
    <section className="rounded-2xl border border-[#EAECF0] p-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[15px] font-semibold text-[#101828]">Variants</p>
        <Switch
          checked={enabled}
          onCheckedChange={(next) => {
            onEnabledChange(next);
            if (!next) {
              setAdding(false);
              setDraft("");
            }
          }}
        />
      </div>
      {enabled ? (
        <div className="mt-3 space-y-2">
          <p className="text-[13px] text-[#667085]">Colour</p>
          <div className="flex flex-wrap items-center gap-2">
            {variants.map((variant) => (
              <span
                key={variant}
                className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[#D0D5DD] bg-white py-1 pr-1.5 pl-2.5 text-[13px] text-[#344054]"
              >
                <span
                  className="size-2.5 shrink-0 rounded-full border border-black/5"
                  style={{ backgroundColor: variantDot(variant) }}
                />
                {variant}
                <button
                  type="button"
                  className="flex size-5 items-center justify-center text-[#98A2B3] hover:text-[#344054]"
                  aria-label={`Remove ${variant}`}
                  onClick={() =>
                    onChange(variants.filter((item) => item !== variant))
                  }
                >
                  <X className="size-3.5" strokeWidth={2} />
                </button>
              </span>
            ))}
            {adding ? (
              <input
                ref={inputRef}
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                onBlur={commitVariant}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    commitVariant();
                  }
                  if (event.key === "Escape") {
                    setDraft("");
                    setAdding(false);
                  }
                }}
                placeholder="Colour name"
                className="h-8 w-32 rounded-full border border-[#D0D5DD] px-3 text-[13px] text-[#344054] outline-none placeholder:text-[#98A2B3] focus:border-primary"
              />
            ) : (
              <button
                type="button"
                onClick={() => setAdding(true)}
                className="inline-flex h-8 items-center gap-1 rounded-full border border-dashed border-[#D0D5DD] px-3 text-[13px] text-[#667085] hover:border-[#98A2B3] hover:text-[#344054]"
              >
                + Add
              </button>
            )}
          </div>
        </div>
      ) : (
        <p className="mt-1 text-[13px] text-[#667085]">
          Colour, size or other options shoppers can pick.
        </p>
      )}
    </section>
  );
}

type ProductFormBodyProps = {
  formId: string;
  mode: "create" | "edit";
  values: ProductFormValues;
  onChange: (patch: Partial<ProductFormValues>) => void;
  onSubmit: (event: React.FormEvent) => void;
  categoriesTree: AdminCategory[];
  loadingCategories: boolean;
  warehouses: Array<{ id: number; name: string }>;
  photos: React.ReactNode;
  photoCount: number;
  maxPhotos?: number;
};

export function ProductFormBody({
  formId,
  mode,
  values,
  onChange,
  onSubmit,
  categoriesTree,
  loadingCategories,
  warehouses,
  photos,
  photoCount,
  maxPhotos = 8,
}: ProductFormBodyProps) {
  const selectedCategory =
    categoriesTree.find((category) => category.id === values.categoryId) ??
    null;
  const availableSubCategories = selectedCategory?.subcategories ?? [];
  const selling = Number(values.sellingPrice);
  const compare = Number(values.compareAt);
  const percentOff =
    Number.isFinite(selling) &&
    selling > 0 &&
    Number.isFinite(compare) &&
    compare > selling
      ? Math.round(((compare - selling) / compare) * 100)
      : null;

  return (
    <form
      id={formId}
      onSubmit={onSubmit}
      className="flex-1 overflow-y-auto px-5 py-5 sm:px-6"
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.15fr_0.85fr]">
        <div className="space-y-6">
          <section className="space-y-3">
            <div>
              <p className="text-sm font-semibold text-[#101828]">
                Photos <span className="text-[#D92D20]">*</span>
              </p>
              <p className="text-xs text-[#98A2B3]">
                {photoCount}/{maxPhotos} · First photo is the cover
              </p>
            </div>
            {photos}
          </section>

          <section className="space-y-3">
            <p className="text-sm font-semibold text-[#101828]">Basic details</p>
            <Field label="Product name" required htmlFor={`${formId}-name`}>
              <Input
                id={`${formId}-name`}
                placeholder="e.g. Galaxy A15 128GB"
                value={values.productName}
                onChange={(event) =>
                  onChange({ productName: event.target.value })
                }
                className="h-10 rounded-lg border-[#EAECF0]"
                required
              />
            </Field>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Category" required htmlFor={`${formId}-category`}>
                <Select
                  value={
                    values.categoryId == null ? "" : String(values.categoryId)
                  }
                  onValueChange={(value) => {
                    const parsed = Number(value);
                    onChange({
                      categoryId: Number.isFinite(parsed) ? parsed : null,
                      subCategoryId: null,
                    });
                  }}
                  disabled={loadingCategories}
                >
                  <SelectTrigger
                    id={`${formId}-category`}
                    className="h-10 w-full! rounded-lg border-[#EAECF0]"
                  >
                    <SelectValue placeholder="Pick a category" />
                  </SelectTrigger>
                  <SelectContent>
                    {categoriesTree.map((category) => (
                      <SelectItem key={category.id} value={String(category.id)}>
                        {category.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Sub-category" htmlFor={`${formId}-subCategory`}>
                <Select
                  value={
                    values.subCategoryId == null
                      ? ""
                      : String(values.subCategoryId)
                  }
                  onValueChange={(value) => {
                    const parsed = Number(value);
                    onChange({
                      subCategoryId: Number.isFinite(parsed) ? parsed : null,
                    });
                  }}
                  disabled={
                    !values.categoryId ||
                    loadingCategories ||
                    availableSubCategories.length === 0
                  }
                >
                  <SelectTrigger
                    id={`${formId}-subCategory`}
                    className="h-10 w-full! rounded-lg border-[#EAECF0]"
                  >
                    <SelectValue placeholder="Pick a sub-category too" />
                  </SelectTrigger>
                  <SelectContent>
                    {availableSubCategories.map((subCategory) => (
                      <SelectItem
                        key={subCategory.id}
                        value={String(subCategory.id)}
                      >
                        {subCategory.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            </div>
            <p className="text-xs text-[#98A2B3]">
              Missing a category? Categories and sub-categories are managed
              under{" "}
              <Link
                href="/product/categories"
                className="font-medium text-primary underline-offset-2 hover:underline"
              >
                Categories
              </Link>
              .
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Brand" htmlFor={`${formId}-brand`}>
                <Input
                  id={`${formId}-brand`}
                  placeholder="e.g. Samsung, Hisense"
                  value={values.brand}
                  onChange={(event) => onChange({ brand: event.target.value })}
                  className="h-10 rounded-lg border-[#EAECF0]"
                />
              </Field>
              <Field label="Model or size" htmlFor={`${formId}-model`}>
                <Input
                  id={`${formId}-model`}
                  placeholder="e.g. A15, 128GB, 50kg"
                  value={values.modelName}
                  onChange={(event) =>
                    onChange({ modelName: event.target.value })
                  }
                  className="h-10 rounded-lg border-[#EAECF0]"
                />
              </Field>
            </div>
            <Field label="Description" htmlFor={`${formId}-description`}>
              <textarea
                id={`${formId}-description`}
                placeholder="What is it, what is in the box, why it's worth buying"
                value={values.description}
                onChange={(event) =>
                  onChange({ description: event.target.value })
                }
                className="min-h-24 w-full resize-none rounded-lg border border-[#EAECF0] px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary/20"
              />
            </Field>
          </section>

          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-[#101828]">
                Specifications
              </p>
              <p className="text-xs text-[#98A2B3]">
                Shown in a table on the product page
              </p>
            </div>
            <div className="space-y-2">
              {values.specs.map((spec, index) => (
                <div
                  key={index}
                  className="grid grid-cols-[1fr_1fr_auto] gap-2"
                >
                  <Input
                    placeholder="e.g. Storage"
                    value={spec.key}
                    onChange={(event) =>
                      onChange({
                        specs: values.specs.map((row, rowIndex) =>
                          rowIndex === index
                            ? { ...row, key: event.target.value }
                            : row,
                        ),
                      })
                    }
                    className="h-10 rounded-lg border-[#EAECF0]"
                  />
                  <Input
                    placeholder="e.g. 128GB"
                    value={spec.value}
                    onChange={(event) =>
                      onChange({
                        specs: values.specs.map((row, rowIndex) =>
                          rowIndex === index
                            ? { ...row, value: event.target.value }
                            : row,
                        ),
                      })
                    }
                    className="h-10 rounded-lg border-[#EAECF0]"
                  />
                  <button
                    type="button"
                    className="flex size-10 items-center justify-center text-[#98A2B3]"
                    onClick={() =>
                      onChange({
                        specs:
                          values.specs.length === 1
                            ? [{ key: "", value: "" }]
                            : values.specs.filter(
                                (_, rowIndex) => rowIndex !== index,
                              ),
                      })
                    }
                    aria-label="Remove specification"
                  >
                    <X className="size-4" />
                  </button>
                </div>
              ))}
            </div>
            <button
              type="button"
              className="inline-flex items-center gap-1 text-sm font-medium text-primary"
              onClick={() =>
                onChange({
                  specs: [...values.specs, { key: "", value: "" }],
                })
              }
            >
              <Plus className="size-4" />
              Add specification
            </button>
          </section>
        </div>

        <div className="space-y-6">
          <section className="space-y-3">
            <p className="text-sm font-semibold text-[#101828]">Pricing</p>
            <Field label="Selling price" required htmlFor={`${formId}-selling`}>
              <div className="relative">
                <span className="absolute top-1/2 left-3 -translate-y-1/2 text-sm text-[#667085]">
                  ₦
                </span>
                <Input
                  id={`${formId}-selling`}
                  type="number"
                  placeholder="215,000"
                  value={values.sellingPrice}
                  onChange={(event) =>
                    onChange({ sellingPrice: event.target.value })
                  }
                  className="h-10 rounded-lg border-[#EAECF0] pl-7"
                  required
                />
              </div>
            </Field>
            <Field
              label="Compare-at price"
              htmlFor={`${formId}-compare`}
              hint={
                percentOff != null ? `Customers see ${percentOff}% off` : undefined
              }
            >
              <div className="relative">
                <span className="absolute top-1/2 left-3 -translate-y-1/2 text-sm text-[#667085]">
                  ₦
                </span>
                <Input
                  id={`${formId}-compare`}
                  type="number"
                  placeholder="Optional"
                  value={values.compareAt}
                  onChange={(event) =>
                    onChange({ compareAt: event.target.value })
                  }
                  className="h-10 rounded-lg border-[#EAECF0] pl-7"
                />
              </div>
            </Field>
          </section>

          <section className="space-y-3">
            <p className="text-sm font-semibold text-[#101828]">
              Identification
            </p>
            <Field
              label="SKU"
              htmlFor={`${formId}-sku`}
              hint={mode === "edit" ? "Auto. You can edit" : undefined}
            >
              <Input
                id={`${formId}-sku`}
                placeholder="Auto-generated from name and brand"
                value={values.sku}
                onChange={(event) => onChange({ sku: event.target.value })}
                className="h-10 rounded-lg border-[#EAECF0]"
              />
            </Field>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Barcode" htmlFor={`${formId}-barcode`}>
                <Input
                  id={`${formId}-barcode`}
                  placeholder="If it has one"
                  value={values.barcode}
                  onChange={(event) =>
                    onChange({ barcode: event.target.value })
                  }
                  className="h-10 rounded-lg border-[#EAECF0]"
                />
              </Field>
              <Field label="Weight" htmlFor={`${formId}-weight`}>
                <div className="relative">
                  <Input
                    id={`${formId}-weight`}
                    type="number"
                    min={0}
                    step="0.01"
                    placeholder="kg"
                    value={values.weight}
                    onChange={(event) =>
                      onChange({ weight: event.target.value })
                    }
                    className="h-10 rounded-lg border-[#EAECF0] pr-10"
                  />
                  <span className="absolute top-1/2 right-3 -translate-y-1/2 text-sm text-[#98A2B3]">
                    kg
                  </span>
                </div>
              </Field>
            </div>
            <p className="text-xs text-[#98A2B3]">
              Weight decides which riders can take it
            </p>
          </section>

          <ProductVariantsField
            enabled={values.hasVariants}
            variants={values.variants}
            onEnabledChange={(hasVariants) => onChange({ hasVariants })}
            onChange={(variants) => onChange({ variants, hasVariants: true })}
          />

          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-[#101828]">Stock</p>
              {mode === "edit" ? (
                <p className="text-xs text-[#98A2B3]">
                  {values.stockQty || "0"} units
                </p>
              ) : null}
            </div>
            {warehouses.length > 0 ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto]">
                <Field label="Warehouse" htmlFor={`${formId}-warehouse`}>
                  <Select
                    value={
                      values.warehouseId == null
                        ? ""
                        : String(values.warehouseId)
                    }
                    onValueChange={(value) => {
                      const parsed = Number(value);
                      onChange({
                        warehouseId: Number.isFinite(parsed) ? parsed : null,
                      });
                    }}
                  >
                    <SelectTrigger
                      id={`${formId}-warehouse`}
                      className="h-10 w-full! rounded-lg border-[#EAECF0]"
                    >
                      <SelectValue placeholder="Select warehouse" />
                    </SelectTrigger>
                    <SelectContent>
                      {warehouses.map((warehouse) => (
                        <SelectItem
                          key={warehouse.id}
                          value={String(warehouse.id)}
                        >
                          {warehouse.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Field label="Qty" htmlFor={`${formId}-stock`}>
                  <Input
                    id={`${formId}-stock`}
                    type="number"
                    min={0}
                    value={values.stockQty}
                    onChange={(event) =>
                      onChange({ stockQty: event.target.value })
                    }
                    className="h-10 w-24 rounded-lg border-[#EAECF0]"
                  />
                </Field>
              </div>
            ) : (
              <Field label="Qty" htmlFor={`${formId}-stock`}>
                <Input
                  id={`${formId}-stock`}
                  type="number"
                  min={0}
                  value={values.stockQty}
                  onChange={(event) =>
                    onChange({ stockQty: event.target.value })
                  }
                  className="h-10 rounded-lg border-[#EAECF0]"
                />
              </Field>
            )}
            <Link
              href="/inventory"
              className="inline-flex text-xs font-medium text-primary underline-offset-2 hover:underline"
            >
              Manage stock in Inventory
            </Link>
          </section>

          <section className="space-y-3">
            <p className="text-sm font-semibold text-[#101828]">Visibility</p>
            <VisibilityOption
              name={`${formId}-visibility`}
              checked={values.visibility === "publish"}
              onChange={() => onChange({ visibility: "publish" })}
              title={mode === "edit" ? "Published" : "Publish now"}
              description="Live on the storefront as soon as you save."
            />
            <VisibilityOption
              name={`${formId}-visibility`}
              checked={values.visibility === "unpublished"}
              onChange={() => onChange({ visibility: "unpublished" })}
              title={mode === "edit" ? "Unpublished" : "Save as unpublished"}
              description="Hidden from the shop until you publish."
            />
            {mode === "create" ? (
              <VisibilityOption
                name={`${formId}-visibility`}
                checked={values.visibility === "draft"}
                onChange={() => onChange({ visibility: "draft" })}
                title="Keep as draft"
                description="Come back to this later. Drafts stay in this list."
              />
            ) : null}
          </section>
        </div>
      </div>
    </form>
  );
}
