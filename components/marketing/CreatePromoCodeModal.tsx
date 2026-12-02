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
import { Label } from "@/components/ui/label";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar as CalendarIcon, Check, Info, RefreshCw, X } from "lucide-react";
import { toast } from "sonner";
import { useMarketingStore } from "@/store/useMarketingStore";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { PromoCode, PromoScopeOption } from "@/types/MarketingTypes";

type CreatePromoCodeModalProps = {
  isOpen: boolean;
  onClose: () => void;
  promoCode?: PromoCode | null;
};

const FALLBACK_DISCOUNT_TYPES = [
  { value: "percentage", label: "Percentage" },
  { value: "fixed", label: "Fixed amount" },
  { value: "free_delivery", label: "Free delivery" },
];

const FALLBACK_APPLIES_TO = [
  { value: "all", label: "Everything" },
  { value: "categories", label: "Category" },
  { value: "products", label: "Product" },
];

const FALLBACK_AUDIENCES = [
  { value: "all", label: "All customers" },
  { value: "first_order", label: "First order only" },
  { value: "sales_rep_customers", label: "Sales rep customers" },
  { value: "city", label: "Specific city" },
];

function startOfDay(date: Date): Date {
  const next = new Date(date);
  next.setHours(0, 0, 0, 0);
  return next;
}

function parseDate(iso?: string | null): Date | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return startOfDay(date);
}

function toStartIso(date: Date | null): string | null {
  if (!date) return null;
  const next = startOfDay(date);
  return next.toISOString();
}

function toEndIso(date: Date | null): string | null {
  if (!date) return null;
  const next = new Date(date);
  next.setHours(23, 59, 59, 0);
  return next.toISOString();
}

function formatDateLabel(date: Date | null): string {
  if (!date) return "";
  const now = new Date();
  const dayMonth = date.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  if (date.toDateString() === now.toDateString()) return `Today, ${dayMonth}`;
  if (date.getFullYear() !== now.getFullYear()) {
    return date.toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  }
  return dayMonth;
}

function formatUntil(date: Date | null): string {
  if (!date) return "";
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "long" });
}

function chipClass(active: boolean) {
  return cn(
    "inline-flex h-8 items-center gap-1 rounded-full border px-3 text-[13px] font-medium",
    active
      ? "border-primary bg-primary/10 text-primary"
      : "border-[#EAECF0] bg-white text-[#344054]",
  );
}

function DateField({
  value,
  onChange,
}: {
  value: Date | null;
  onChange: (date: Date | null) => void;
}) {
  const [open, setOpen] = React.useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="mt-1.5 flex h-11 w-full items-center gap-2 rounded-lg border border-[#D0D5DD] bg-white px-3 text-left text-[13px] text-[#101828]"
        >
          <CalendarIcon className="size-4 text-[#98A2B3]" />
          <span className={value ? "" : "text-[#98A2B3]"}>
            {value ? formatDateLabel(value) : "Pick a date"}
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          selected={value ?? undefined}
          onSelect={(date) => {
            onChange(date ? startOfDay(date) : null);
            setOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}

function ScopePicker({
  label,
  items,
  selectedIds,
  onToggle,
}: {
  label: string;
  items: PromoScopeOption[];
  selectedIds: number[];
  onToggle: (id: number) => void;
}) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const filtered = items.filter((item) =>
    item.name.toLowerCase().includes(query.trim().toLowerCase()),
  );

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" className={chipClass(false)}>
          + {label}
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-2" align="start">
        <Input
          className="h-9 rounded-lg"
          placeholder={`Search ${label.toLowerCase()}`}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div className="mt-2 max-h-56 overflow-y-auto">
          {filtered.length === 0 ? (
            <p className="px-2 py-3 text-[12px] text-[#98A2B3]">No matches</p>
          ) : (
            filtered.map((item) => {
              const selected = selectedIds.includes(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onToggle(item.id)}
                  className={cn(
                    "flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-[13px]",
                    selected
                      ? "bg-primary/10 text-primary"
                      : "text-[#344054] hover:bg-[#F9FAFB]",
                  )}
                >
                  {item.name}
                  {selected ? <Check className="size-3.5" /> : null}
                </button>
              );
            })
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

function PrefixInput({
  prefix,
  suffix,
  value,
  onChange,
  placeholder,
  disabled,
}: {
  prefix?: string;
  suffix?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
}) {
  return (
    <div className="relative mt-1.5">
      {prefix ? (
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[13px] text-[#667085]">
          {prefix}
        </span>
      ) : null}
      <Input
        className={cn(
          "h-11 rounded-lg",
          prefix && "pl-8",
          suffix && "pr-8",
        )}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
      />
      {suffix ? (
        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[13px] text-[#667085]">
          {suffix}
        </span>
      ) : null}
    </div>
  );
}

export function CreatePromoCodeModal({
  isOpen,
  onClose,
  promoCode = null,
}: CreatePromoCodeModalProps) {
  const {
    createPromoCode,
    updatePromoCode,
    creatingPromoCode,
    updatingPromoCode,
    fetchPromoOptions,
    promoOptions,
  } = useMarketingStore();
  const isEdit = Boolean(promoCode);
  const [code, setCode] = React.useState("");
  const [discountType, setDiscountType] = React.useState("percentage");
  const [discountValue, setDiscountValue] = React.useState("");
  const [maxDiscount, setMaxDiscount] = React.useState("");
  const [minOrder, setMinOrder] = React.useState("");
  const [appliesTo, setAppliesTo] = React.useState("all");
  const [categoryIds, setCategoryIds] = React.useState<number[]>([]);
  const [productIds, setProductIds] = React.useState<number[]>([]);
  const [usageLimit, setUsageLimit] = React.useState("");
  const [perUser, setPerUser] = React.useState("");
  const [audience, setAudience] = React.useState("all");
  const [cities, setCities] = React.useState<string[]>([]);
  const [startsAt, setStartsAt] = React.useState<Date | null>(null);
  const [expiresAt, setExpiresAt] = React.useState<Date | null>(null);
  const [combineCashback, setCombineCashback] = React.useState(false);

  const reset = () => {
    setCode("");
    setDiscountType("percentage");
    setDiscountValue("");
    setMaxDiscount("");
    setMinOrder("");
    setAppliesTo("all");
    setCategoryIds([]);
    setProductIds([]);
    setUsageLimit("");
    setPerUser("");
    setAudience("all");
    setCities([]);
    setStartsAt(startOfDay(new Date()));
    setExpiresAt(null);
    setCombineCashback(false);
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  React.useEffect(() => {
    if (!isOpen) return;
    void fetchPromoOptions();
    if (promoCode) {
      setCode(promoCode.code ?? "");
      const type = String(promoCode.discount_type || promoCode.type || "percentage");
      setDiscountType(type === "fixed_amount" ? "fixed" : type);
      setDiscountValue(String(promoCode.discount_value ?? promoCode.value ?? ""));
      setMaxDiscount(
        promoCode.max_discount_amount != null ? String(promoCode.max_discount_amount) : "",
      );
      setMinOrder(
        promoCode.min_order_amount != null ? String(promoCode.min_order_amount) : "",
      );
      setAppliesTo(promoCode.applies_to || "all");
      setCategoryIds(promoCode.category_ids ?? []);
      setProductIds(promoCode.product_ids ?? []);
      setUsageLimit(promoCode.usage_limit ? String(promoCode.usage_limit) : "");
      setPerUser(promoCode.per_user_limit != null ? String(promoCode.per_user_limit) : "");
      setAudience(promoCode.audience || "all");
      setCities(promoCode.cities ?? []);
      setStartsAt(parseDate(promoCode.starts_at));
      setExpiresAt(parseDate(promoCode.expires_at || promoCode.expiry_date));
      setCombineCashback(Boolean(promoCode.can_combine_with_cashback));
      return;
    }
    reset();
  }, [isOpen, promoCode, fetchPromoOptions]);

  React.useEffect(() => {
    if (appliesTo === "categories" && categoryIds.length === 0) setAppliesTo("all");
    if (appliesTo === "products" && productIds.length === 0) setAppliesTo("all");
  }, [appliesTo, categoryIds.length, productIds.length]);

  const discountTypes =
    promoOptions.discount_types.length > 0
      ? promoOptions.discount_types
      : FALLBACK_DISCOUNT_TYPES;
  const appliesOptions =
    promoOptions.applies_to_options.length > 0
      ? promoOptions.applies_to_options
      : FALLBACK_APPLIES_TO;
  const audienceOptions =
    promoOptions.audiences.length > 0 || promoOptions.customer_segments.length > 0
      ? promoOptions.audiences.length > 0
        ? promoOptions.audiences
        : promoOptions.customer_segments
      : FALLBACK_AUDIENCES;
  const everything = appliesOptions.find((item) => item.value === "all");
  const categoryOption = appliesOptions.find((item) => item.value === "categories");
  const productOption = appliesOptions.find((item) => item.value === "products");
  const selectedCategories = promoOptions.categories.filter((item) =>
    categoryIds.includes(item.id),
  );
  const selectedProducts = promoOptions.products.filter((item) =>
    productIds.includes(item.id),
  );

  const toggleCategory = (id: number) => {
    setAppliesTo("categories");
    setProductIds([]);
    setCategoryIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const toggleProduct = (id: number) => {
    setAppliesTo("products");
    setCategoryIds([]);
    setProductIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleGenerate = async () => {
    await fetchPromoOptions();
    const next = useMarketingStore.getState().promoOptions.suggested_code;
    setCode(next || "PLENTI8X4K");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = code.trim().toUpperCase();
    if (!trimmed) {
      toast.error("Enter a code");
      return;
    }
    const valueNum = discountType === "free_delivery" ? 0 : Number(discountValue);
    if (discountType !== "free_delivery" && (!Number.isFinite(valueNum) || valueNum < 0)) {
      toast.error("Enter a discount");
      return;
    }
    if (appliesTo === "categories" && categoryIds.length === 0) {
      toast.error("Choose a category");
      return;
    }
    if (appliesTo === "products" && productIds.length === 0) {
      toast.error("Choose a product");
      return;
    }
    if (audience === "city" && cities.length === 0) {
      toast.error("Choose a city");
      return;
    }
    const payload = {
      code: trimmed,
      discount_type: discountType,
      discount_value: valueNum,
      max_discount_amount: maxDiscount ? Number(maxDiscount) : null,
      min_order_amount: Number(minOrder) || 0,
      usage_limit: Number(usageLimit) || 1,
      per_user_limit: perUser ? Number(perUser) : 1,
      starts_at: toStartIso(startsAt),
      expires_at: toEndIso(expiresAt),
      is_active: promoCode?.is_active ?? true,
      applies_to: appliesTo,
      category_ids: appliesTo === "categories" ? categoryIds : [],
      product_ids: appliesTo === "products" ? productIds : [],
      audience,
      cities: audience === "city" ? cities : [],
      can_combine_with_cashback: combineCashback,
    };
    const ok = promoCode
      ? await updatePromoCode(promoCode.id, payload)
      : await createPromoCode(payload);
    if (!ok) {
      toast.error(promoCode ? "Failed to update promo code" : "Failed to create promo code");
      return;
    }
    toast.success(promoCode ? "Promo code updated" : "Promo code created");
    handleClose();
  };

  const scopeLabel =
    appliesTo === "all"
      ? "everything"
      : selectedCategories.length
        ? selectedCategories.map((item) => item.name.toLowerCase()).join(", ")
        : selectedProducts.length
          ? selectedProducts.map((item) => item.name.toLowerCase()).join(", ")
          : "selected items";
  const valueNum = Number(discountValue);
  const minNum = Number(minOrder);
  const maxNum = Number(maxDiscount);
  const usesNum = Number(usageLimit);
  const perNum = Number(perUser);
  const discountCopy =
    discountType === "free_delivery"
      ? `Free delivery on ${scopeLabel}`
      : discountType === "fixed"
        ? `${Number.isFinite(valueNum) ? formatCurrency(valueNum) : "₦0"} off ${scopeLabel}`
        : `${Number.isFinite(valueNum) ? valueNum : 0}% off ${scopeLabel}`;
  const minCopy =
    Number.isFinite(minNum) && minNum > 0 ? ` on orders over ${formatCurrency(minNum)}` : "";
  const capCopy =
    discountType === "percentage" && Number.isFinite(maxNum) && maxNum > 0
      ? `, up to ${formatCurrency(maxNum)}`
      : "";
  const usesCopy = Number.isFinite(usesNum) && usesNum > 0
    ? `${usesNum.toLocaleString("en-US")} uses`
    : "";
  const perCopy =
    Number.isFinite(perNum) && perNum > 0
      ? perNum === 1
        ? "one per customer"
        : `${perNum} per customer`
      : "";
  const untilCopy = expiresAt ? `until ${formatUntil(expiresAt)}` : "";
  const summaryTail = [usesCopy, perCopy, untilCopy].filter(Boolean).join(", ");
  const summary = `${discountCopy}${minCopy}${capCopy}.${summaryTail ? ` ${summaryTail}.` : ""}`;

  const isFreeDelivery = discountType === "free_delivery";

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent
        showCloseButton={false}
        className="max-h-[92vh] w-[95vw] max-w-[560px] sm:max-w-[560px] overflow-y-auto p-0"
      >
        <form onSubmit={handleSubmit}>
          <DialogHeader className="relative border-b border-[#EAECF0] px-6 py-5">
            <DialogTitle className="text-[18px] font-semibold text-[#101828]">
              {isEdit ? "Edit promo code" : "New promo code"}
            </DialogTitle>
            <DialogDescription className="text-[13px] text-[#667085]">
              Customers type the code at checkout
            </DialogDescription>
            <button
              type="button"
              onClick={handleClose}
              className="absolute top-5 right-5 size-8 rounded-full bg-primary/10 flex items-center justify-center"
              aria-label="Close"
            >
              <X className="size-4 text-primary" />
            </button>
          </DialogHeader>

          <div className="space-y-4 px-6 py-5">
            <div>
              <Label className="text-[13px]">
                Code <span className="text-[#D92D20]">*</span>
              </Label>
              <div className="mt-1.5 flex gap-2">
                <Input
                  className="h-11 rounded-lg uppercase"
                  placeholder="Enter code"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                />
                <Button
                  type="button"
                  variant="outline"
                  className="h-11 rounded-lg"
                  onClick={() => void handleGenerate()}
                >
                  <RefreshCw className="size-4" />
                  Generate
                </Button>
              </div>
              <p className="mt-1 text-[12px] text-[#98A2B3]">
                Letters and numbers only. Not case sensitive.
              </p>
            </div>

            <div>
              <Label className="text-[13px]">Discount type</Label>
              <div className="mt-2 flex flex-wrap gap-2">
                {discountTypes.map((type) => (
                  <button
                    key={type.value}
                    type="button"
                    onClick={() => setDiscountType(type.value)}
                    className={cn(
                      "h-9 rounded-lg border px-3 text-[13px] font-medium",
                      discountType === type.value
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-[#EAECF0] text-[#344054]",
                    )}
                  >
                    {type.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <Label className="text-[13px]">
                  Discount <span className="text-[#D92D20]">*</span>
                </Label>
                <PrefixInput
                  suffix={isFreeDelivery || discountType === "fixed" ? undefined : "%"}
                  prefix={discountType === "fixed" ? "₦" : undefined}
                  placeholder="10"
                  value={discountValue}
                  onChange={setDiscountValue}
                  disabled={isFreeDelivery}
                />
              </div>
              <div>
                <Label className="text-[13px]">Up to (optional)</Label>
                <PrefixInput
                  prefix="₦"
                  placeholder="5,000"
                  value={maxDiscount}
                  onChange={setMaxDiscount}
                  disabled={isFreeDelivery}
                />
              </div>
              <div>
                <Label className="text-[13px]">Minimum order</Label>
                <PrefixInput
                  prefix="₦"
                  placeholder="30,000"
                  value={minOrder}
                  onChange={setMinOrder}
                />
              </div>
            </div>

            <div>
              <Label className="text-[13px]">Applies to</Label>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {everything ? (
                  <button
                    type="button"
                    onClick={() => {
                      setAppliesTo("all");
                      setCategoryIds([]);
                      setProductIds([]);
                    }}
                    className={chipClass(appliesTo === "all")}
                  >
                    {everything.label}
                  </button>
                ) : null}
                {selectedCategories.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => toggleCategory(item.id)}
                    className={chipClass(true)}
                  >
                    <Check className="size-3.5" />
                    {item.name}
                  </button>
                ))}
                {selectedProducts.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => toggleProduct(item.id)}
                    className={chipClass(true)}
                  >
                    <Check className="size-3.5" />
                    {item.name}
                  </button>
                ))}
                {categoryOption ? (
                  <ScopePicker
                    label={categoryOption.label}
                    items={promoOptions.categories}
                    selectedIds={categoryIds}
                    onToggle={toggleCategory}
                  />
                ) : null}
                {productOption ? (
                  <ScopePicker
                    label={productOption.label}
                    items={promoOptions.products}
                    selectedIds={productIds}
                    onToggle={toggleProduct}
                  />
                ) : null}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <Label className="text-[13px]">Total uses</Label>
                <Input
                  className="mt-1.5 h-11 rounded-lg"
                  placeholder="1,000"
                  value={usageLimit}
                  onChange={(e) => setUsageLimit(e.target.value)}
                />
              </div>
              <div>
                <Label className="text-[13px]">Per customer</Label>
                <Input
                  className="mt-1.5 h-11 rounded-lg"
                  placeholder="1"
                  value={perUser}
                  onChange={(e) => setPerUser(e.target.value)}
                />
              </div>
              <div>
                <Label className="text-[13px]">Who can use it</Label>
                <select
                  value={audience}
                  onChange={(e) => {
                    setAudience(e.target.value);
                    if (e.target.value !== "city") setCities([]);
                  }}
                  className="mt-1.5 h-11 w-full rounded-lg border border-[#D0D5DD] bg-white px-3 text-[13px]"
                >
                  {audienceOptions.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {audience === "city" ? (
              <div className="flex flex-wrap gap-2">
                {promoOptions.cities.map((city) => {
                  const selected = cities.includes(city);
                  return (
                    <button
                      key={city}
                      type="button"
                      onClick={() =>
                        setCities((prev) =>
                          prev.includes(city)
                            ? prev.filter((item) => item !== city)
                            : [...prev, city],
                        )
                      }
                      className={chipClass(selected)}
                    >
                      {selected ? <Check className="size-3.5" /> : null}
                      {city}
                    </button>
                  );
                })}
              </div>
            ) : null}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label className="text-[13px]">Starts</Label>
                <DateField value={startsAt} onChange={setStartsAt} />
              </div>
              <div>
                <Label className="text-[13px]">Ends</Label>
                <DateField value={expiresAt} onChange={setExpiresAt} />
              </div>
            </div>

            <div className="flex gap-2 rounded-lg border border-[#EAECF0] bg-[#F9FAFB] px-3 py-2.5 text-[12px] text-[#667085]">
              <Info className="mt-0.5 size-4 shrink-0 text-[#98A2B3]" />
              <p>
                <span className="font-medium text-[#344054]">Summary.</span> {summary}
              </p>
            </div>

            <label className="flex items-center gap-2 text-[13px] text-[#344054]">
              <input
                type="checkbox"
                checked={combineCashback}
                onChange={(e) => setCombineCashback(e.target.checked)}
                className="size-4 accent-primary"
              />
              Can be combined with cashback
            </label>
          </div>

          <div className="flex justify-end gap-2 border-t border-[#EAECF0] px-6 py-4">
            <Button type="button" variant="outline" className="h-10 rounded-lg" onClick={handleClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              className="h-10 rounded-lg btn-primary"
              disabled={creatingPromoCode || updatingPromoCode}
            >
              {creatingPromoCode || updatingPromoCode
                ? "Saving…"
                : isEdit
                  ? "Save code"
                  : "Create code"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
