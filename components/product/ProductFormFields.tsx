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
import {
  BulkTiersFields,
  emptyBulkTierRow,
  type BulkTierRow,
} from "@/components/product/BulkTiersFields";

export type ProductVisibility = "publish" | "unpublished" | "draft";

export type ProductWarehouseStockRow = {
  warehouseId: number | null;
  quantity: string;
};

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
  discountPercent: string;
  bulkTiers: BulkTierRow[];
  sku: string;
  barcode: string;
  weight: string;
  hasVariants: boolean;
  variants: string[];
  warehouseStocks: ProductWarehouseStockRow[];
  visibility: ProductVisibility;
  isPriority: boolean;
};

/** Inputs in the product modals: flat, no focus ring or shadow. */
export const productControlClass =
  "h-10 rounded-lg border-[#E4E6EB] bg-white text-[13px] shadow-none placeholder:text-[#98A2B3] focus-visible:border-[#98A2B3] focus-visible:ring-0";

const productSelectClass =
  "h-10 w-full! rounded-lg border-[#D0D5DD] bg-white text-[13px] shadow-none outline-none focus:outline-none focus-visible:border-[#98A2B3] focus-visible:ring-0 data-[placeholder]:text-[#98A2B3]";

const cardClass = "rounded-xl border border-[#E4E6EB] bg-white p-4";

const DESCRIPTION_MAX = 1000;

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
    discountPercent: "",
    bulkTiers: [emptyBulkTierRow()],
    sku: "",
    barcode: "",
    weight: "",
    hasVariants: false,
    variants: [],
    warehouseStocks: [],
    visibility: "publish",
    isPriority: false,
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
          className="text-[12px] font-medium text-[#344054]"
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
    <label className="flex cursor-pointer items-start gap-2.5">
      <input
        type="radio"
        name={name}
        checked={checked}
        onChange={onChange}
        className="mt-0.5 size-4 accent-primary"
      />
      <span>
        <span className="block text-[13px] font-medium text-[#101828]">
          {title}
        </span>
        <span className="mt-0.5 block text-[12px] text-[#667085]">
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
    <section className={cardClass}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[13px] font-semibold text-[#101828]">Variants</p>
          <p className="mt-1 text-[12px] leading-5 text-[#667085]">
            Turn on if it comes in colours or sizes. Each option gets its own
            stock.
          </p>
        </div>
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
          <p className="text-[12px] text-[#667085]">Colour</p>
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
                className="h-8 w-32 rounded-full border border-[#D0D5DD] px-3 text-[13px] text-[#344054] outline-none placeholder:text-[#98A2B3] focus:border-[#98A2B3]"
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
      ) : null}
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
  maxPhotos = 6,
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
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-6">
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <p className="text-[13px] font-semibold text-[#101828]">
                Photos <span className="text-[#D92D20]">*</span>
              </p>
              <p className="text-[12px] text-[#98A2B3]">
                {photoCount} of {maxPhotos} · first photo is the cover
              </p>
            </div>
            {photos}
          </section>

          <section className="space-y-3">
            <p className="text-[13px] font-semibold text-[#101828]">
              Basic details
            </p>
            <Field label="Product name" required htmlFor={`${formId}-name`}>
              <Input
                id={`${formId}-name`}
                placeholder="e.g. Infinix Hot 40i 128GB"
                value={values.productName}
                onChange={(event) =>
                  onChange({ productName: event.target.value })
                }
                className={productControlClass}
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
                    className={productSelectClass}
                  >
                    <SelectValue placeholder="Choose a category" />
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
              <Field
                label="Sub-category"
                required
                htmlFor={`${formId}-subCategory`}
              >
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
                    className={cn(
                      productSelectClass,
                      "disabled:bg-[#F2F4F7] disabled:opacity-100",
                    )}
                  >
                    <SelectValue
                      placeholder={
                        values.categoryId
                          ? "Pick a sub-category"
                          : "Pick a category first"
                      }
                    />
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
            <p className="text-[12px] text-[#98A2B3]">
              Missing a category? Categories and sub-categories are managed in{" "}
              <Link
                href="/configuration/categories"
                className="font-medium text-primary underline-offset-2 hover:underline"
              >
                System Config
              </Link>
              .
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Brand" required htmlFor={`${formId}-brand`}>
                <Input
                  id={`${formId}-brand`}
                  placeholder="e.g. Infinix"
                  value={values.brand}
                  onChange={(event) => onChange({ brand: event.target.value })}
                  className={productControlClass}
                />
              </Field>
              <Field label="Model or size" htmlFor={`${formId}-model`}>
                <Input
                  id={`${formId}-model`}
                  placeholder="e.g. X6528 · 128GB"
                  value={values.modelName}
                  onChange={(event) =>
                    onChange({ modelName: event.target.value })
                  }
                  className={productControlClass}
                />
              </Field>
            </div>
            <Field label="Description" htmlFor={`${formId}-description`}>
              <textarea
                id={`${formId}-description`}
                placeholder="What it is, what is in the box, what makes it worth buying"
                value={values.description}
                maxLength={DESCRIPTION_MAX}
                onChange={(event) =>
                  onChange({ description: event.target.value })
                }
                className="min-h-24 w-full resize-none rounded-lg border border-[#E4E6EB] bg-white px-3 py-2 text-[13px] shadow-none outline-none placeholder:text-[#98A2B3] focus:border-[#98A2B3]"
              />
              <p className="text-[11px] text-[#98A2B3]">
                {values.description.length.toLocaleString("en-US")} /{" "}
                {DESCRIPTION_MAX.toLocaleString("en-US")}
              </p>
            </Field>
          </section>

          <section className="overflow-hidden rounded-xl border border-[#E4E6EB] bg-white">
            <div className="flex items-center justify-between gap-3 px-4 py-3">
              <p className="text-[13px] font-semibold text-[#101828]">
                Specifications
              </p>
              <p className="text-[12px] text-[#98A2B3]">
                Shown in a table on the product page
              </p>
            </div>
            <div>
              {values.specs.map((spec, index) => (
                <div
                  key={index}
                  className="grid grid-cols-[1fr_1fr_auto] items-center border-t border-[#E4E6EB]"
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
                    className="h-11 rounded-none border-0 bg-[#F9FAFB] px-4 text-[13px] shadow-none placeholder:text-[#98A2B3] focus-visible:ring-0"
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
                    className="h-11 rounded-none border-0 border-l border-[#E4E6EB] px-4 text-[13px] shadow-none placeholder:text-[#98A2B3] focus-visible:ring-0"
                  />
                  <button
                    type="button"
                    className="flex size-11 items-center justify-center text-[#98A2B3] hover:text-[#344054]"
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
              className="flex w-full items-center gap-1 border-t border-[#E4E6EB] px-4 py-3 text-[13px] font-medium text-primary"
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

        <div className="min-w-0 space-y-4">
          <section className={cn(cardClass, "space-y-3")}>
            <p className="text-[13px] font-semibold text-[#101828]">Pricing</p>
            <Field label="Selling price" required htmlFor={`${formId}-selling`}>
              <div className="relative">
                <span className="absolute top-1/2 left-3 -translate-y-1/2 text-[13px] text-[#98A2B3]">
                  ₦
                </span>
                <Input
                  id={`${formId}-selling`}
                  type="number"
                  placeholder="0"
                  value={values.sellingPrice}
                  onChange={(event) =>
                    onChange({ sellingPrice: event.target.value })
                  }
                  className={cn(productControlClass, "pl-7")}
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
                <span className="absolute top-1/2 left-3 -translate-y-1/2 text-[13px] text-[#98A2B3]">
                  ₦
                </span>
                <Input
                  id={`${formId}-compare`}
                  type="number"
                  placeholder="0"
                  value={values.compareAt}
                  onChange={(event) =>
                    onChange({ compareAt: event.target.value })
                  }
                  className={cn(productControlClass, "pl-7")}
                />
              </div>
            </Field>
            <Field
              label="Discount %"
              htmlFor={`${formId}-discount`}
              hint={
                Number(values.discountPercent) > 0
                  ? `Customers see ${Number(values.discountPercent)}% off`
                  : undefined
              }
            >
              <div className="relative">
                <Input
                  id={`${formId}-discount`}
                  type="number"
                  min={0}
                  max={100}
                  step="0.01"
                  placeholder="0"
                  value={values.discountPercent}
                  onChange={(event) =>
                    onChange({ discountPercent: event.target.value })
                  }
                  className={cn(productControlClass, "pr-8")}
                />
                <span className="absolute top-1/2 right-3 -translate-y-1/2 text-[13px] text-[#98A2B3]">
                  %
                </span>
              </div>
              <p className="text-[11px] text-[#98A2B3]">
                Permanent product discount. Timed promotions belong on Flash
                Sales.
              </p>
            </Field>
            <div className="border-t border-[#E4E6EB] pt-3">
              <BulkTiersFields
                idPrefix={`${formId}-bulk`}
                value={values.bulkTiers}
                onChange={(bulkTiers) => onChange({ bulkTiers })}
              />
            </div>
          </section>

          <section className={cn(cardClass, "space-y-3")}>
            <p className="text-[13px] font-semibold text-[#101828]">
              Identification
            </p>
            <Field
              label="SKU"
              htmlFor={`${formId}-sku`}
              hint="Auto, you can edit it"
            >
              <Input
                id={`${formId}-sku`}
                placeholder="Generated from name and brand"
                value={values.sku}
                onChange={(event) => onChange({ sku: event.target.value })}
                className={cn(productControlClass, "bg-[#F9FAFB]")}
              />
            </Field>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Barcode" htmlFor={`${formId}-barcode`}>
                <Input
                  id={`${formId}-barcode`}
                  placeholder="Optional"
                  value={values.barcode}
                  onChange={(event) =>
                    onChange({ barcode: event.target.value })
                  }
                  className={productControlClass}
                />
              </Field>
              <Field label="Weight" htmlFor={`${formId}-weight`}>
                <div className="relative">
                  <Input
                    id={`${formId}-weight`}
                    type="number"
                    min={0}
                    step="0.01"
                    placeholder="0.0"
                    value={values.weight}
                    onChange={(event) =>
                      onChange({ weight: event.target.value })
                    }
                    className={cn(productControlClass, "pr-9")}
                  />
                  <span className="absolute top-1/2 right-3 -translate-y-1/2 text-[13px] text-[#98A2B3]">
                    kg
                  </span>
                </div>
              </Field>
            </div>
            <p className="text-[12px] text-[#98A2B3]">
              Weight decides which riders can carry it.
            </p>
          </section>

          <ProductVariantsField
            enabled={values.hasVariants}
            variants={values.variants}
            onEnabledChange={(hasVariants) => onChange({ hasVariants })}
            onChange={(variants) => onChange({ variants, hasVariants: true })}
          />

          <section className={cn(cardClass, "space-y-3")}>
            <div className="flex items-center justify-between gap-2">
              <p className="text-[13px] font-semibold text-[#101828]">
                Stock by warehouse
              </p>
              <p className="text-[12px] text-[#98A2B3]">
                {values.warehouseStocks
                  .reduce((sum, row) => {
                    const qty = Number(row.quantity);
                    return sum + (Number.isFinite(qty) && qty > 0 ? qty : 0);
                  }, 0)
                  .toLocaleString("en-US")}{" "}
                units
              </p>
            </div>
            {values.warehouseStocks.length === 0 ? (
              <p className="text-[12px] text-[#667085]">
                No warehouse stock assigned yet. Add a warehouse to set initial
                or updated stock quantities.
              </p>
            ) : (
              <div className="space-y-2.5">
                {values.warehouseStocks.map((row, index) => {
                  const selectedOtherIds = new Set(
                    values.warehouseStocks
                      .filter((_, i) => i !== index)
                      .map((r) => r.warehouseId)
                      .filter((id): id is number => id != null),
                  );
                  return (
                    <div
                      key={index}
                      className="grid grid-cols-[minmax(0,1fr)_88px_auto] items-end gap-2"
                    >
                      <Field
                        label={index === 0 ? "Warehouse" : ""}
                        htmlFor={`${formId}-warehouse-${index}`}
                      >
                        <Select
                          value={
                            row.warehouseId == null
                              ? ""
                              : String(row.warehouseId)
                          }
                          onValueChange={(value) => {
                            const parsed = Number(value);
                            const nextId = Number.isFinite(parsed)
                              ? parsed
                              : null;
                            onChange({
                              warehouseStocks: values.warehouseStocks.map(
                                (item, i) =>
                                  i === index
                                    ? { ...item, warehouseId: nextId }
                                    : item,
                              ),
                            });
                          }}
                        >
                          <SelectTrigger
                            id={`${formId}-warehouse-${index}`}
                            className={productSelectClass}
                          >
                            <SelectValue placeholder="Select warehouse" />
                          </SelectTrigger>
                          <SelectContent>
                            {warehouses.map((warehouse) => (
                              <SelectItem
                                key={warehouse.id}
                                value={String(warehouse.id)}
                                disabled={selectedOtherIds.has(warehouse.id)}
                              >
                                {warehouse.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </Field>
                      <Field
                        label={index === 0 ? "Qty" : ""}
                        htmlFor={`${formId}-stock-${index}`}
                      >
                        <Input
                          id={`${formId}-stock-${index}`}
                          type="number"
                          min={0}
                          placeholder="0"
                          value={row.quantity}
                          onChange={(event) =>
                            onChange({
                              warehouseStocks: values.warehouseStocks.map(
                                (item, i) =>
                                  i === index
                                    ? { ...item, quantity: event.target.value }
                                    : item,
                              ),
                            })
                          }
                          className={productControlClass}
                        />
                      </Field>
                      <button
                        type="button"
                        aria-label="Remove warehouse stock"
                        onClick={() =>
                          onChange({
                            warehouseStocks: values.warehouseStocks.filter(
                              (_, i) => i !== index,
                            ),
                          })
                        }
                        className="flex h-10 w-8 items-center justify-center rounded-lg text-[#98A2B3] hover:bg-[#F2F4F7] hover:text-[#344054]"
                      >
                        <X className="size-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  const usedIds = new Set(
                    values.warehouseStocks
                      .map((r) => r.warehouseId)
                      .filter((id): id is number => id != null),
                  );
                  const nextWarehouse =
                    warehouses.find((w) => !usedIds.has(w.id)) ?? null;
                  onChange({
                    warehouseStocks: [
                      ...values.warehouseStocks,
                      {
                        warehouseId: nextWarehouse?.id ?? null,
                        quantity: "0",
                      },
                    ],
                  });
                }}
                disabled={
                  warehouses.length > 0 &&
                  values.warehouseStocks.length >= warehouses.length
                }
                className="inline-flex items-center gap-1 text-[12px] font-medium text-primary hover:underline disabled:opacity-40 disabled:no-underline cursor-pointer"
              >
                <Plus className="size-3.5" />
                Add warehouse
              </button>
              {mode === "edit" ? (
                <Link
                  href="/inventory"
                  className="inline-flex text-[12px] font-medium text-primary underline-offset-2 hover:underline"
                >
                  Manage stock in Inventory
                </Link>
              ) : null}
            </div>
          </section>

          <section className={cn(cardClass, "space-y-3")}>
            <p className="text-[13px] font-semibold text-[#101828]">
              Visibility
            </p>
            <VisibilityOption
              name={`${formId}-visibility`}
              checked={values.visibility === "publish"}
              onChange={() => onChange({ visibility: "publish" })}
              title={mode === "edit" ? "Published" : "Publish now"}
              description="Customers can find and buy it"
            />
            <VisibilityOption
              name={`${formId}-visibility`}
              checked={values.visibility === "unpublished"}
              onChange={() => onChange({ visibility: "unpublished" })}
              title={mode === "edit" ? "Unpublished" : "Save as unpublished"}
              description="Hidden from the shop until you publish"
            />
          </section>

          <section className={cn(cardClass, "space-y-3")}>
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <p className="text-[13px] font-semibold text-[#101828]">
                  Priority product
                </p>
                <p className="text-[12px] text-[#667085]">
                  Surface this product higher in shop rankings and featured
                  lists.
                </p>
              </div>
              <Switch
                checked={values.isPriority}
                onCheckedChange={(checked) =>
                  onChange({ isPriority: checked })
                }
                aria-label="Priority product"
              />
            </div>
          </section>
        </div>
      </div>
    </form>
  );
}
