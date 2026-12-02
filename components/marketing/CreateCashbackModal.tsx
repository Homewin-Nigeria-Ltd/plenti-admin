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
import { Switch } from "@/components/ui/switch";
import { Check, X } from "lucide-react";
import { toast } from "sonner";
import { useMarketingStore } from "@/store/useMarketingStore";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { CashbackRule } from "@/types/MarketingTypes";

type CreateCashbackModalProps = {
  isOpen: boolean;
  onClose: () => void;
  rule?: CashbackRule | null;
};

const CITY_FALLBACK = ["Port Harcourt", "Abuja", "Kano"];
const EXPIRY_FALLBACK = [
  { value: 14, label: "14 days" },
  { value: 30, label: "30 days" },
  { value: 60, label: "60 days" },
  { value: 90, label: "90 days" },
  { value: null, label: "Never expires" },
];

function optionalNumber(value: string): number | undefined {
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : undefined;
}

function scopeKey(type: string, id?: number): string {
  return id ? `${type}:${id}` : type;
}

function parseScopeKey(key: string): { type: string; id?: number } {
  const idx = key.lastIndexOf(":");
  if (idx < 0) return { type: key };
  const type = key.slice(0, idx);
  const id = Number(key.slice(idx + 1));
  if (!type || !Number.isFinite(id)) return { type: key };
  return { type, id };
}

function chipClass(active: boolean) {
  return cn(
    "inline-flex h-8 items-center gap-1 rounded-full border px-3 text-[13px] font-medium",
    active
      ? "border-primary bg-primary/10 text-primary"
      : "border-[#EAECF0] bg-white text-[#344054]",
  );
}

export function CreateCashbackModal({
  isOpen,
  onClose,
  rule = null,
}: CreateCashbackModalProps) {
  const {
    createCashbackRule,
    updateCashbackRule,
    creatingCashback,
    updatingCashback,
    fetchCashbackOptions,
    cashbackOptions,
  } = useMarketingStore();
  const isEdit = Boolean(rule);
  const [title, setTitle] = React.useState("");
  const [rewardType, setRewardType] = React.useState("fixed");
  const [rewardValue, setRewardValue] = React.useState("");
  const [whenKey, setWhenKey] = React.useState("all");
  const [minQty, setMinQty] = React.useState("");
  const [cities, setCities] = React.useState<string[]>([]);
  const [budget, setBudget] = React.useState("");
  const [expiryDays, setExpiryDays] = React.useState("90");
  const [stopOnBudget, setStopOnBudget] = React.useState(true);

  const reset = () => {
    setTitle("");
    setRewardType("fixed");
    setRewardValue("");
    setWhenKey("all");
    setMinQty("");
    setCities([]);
    setBudget("");
    setExpiryDays("90");
    setStopOnBudget(true);
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  React.useEffect(() => {
    if (!isOpen) return;
    void fetchCashbackOptions();
    if (rule) {
      setTitle(rule.title || rule.name || "");
      setRewardType(rule.reward_type || "fixed");
      setRewardValue(
        String(rule.reward_value ?? rule.percentage ?? ""),
      );
      setWhenKey(scopeKey(rule.scope_type || "all", rule.scope_id));
      setMinQty(rule.min_quantity != null ? String(rule.min_quantity) : "");
      setCities(rule.target_cities ?? []);
      setBudget(rule.monthly_budget ? String(rule.monthly_budget) : "");
      setExpiryDays(
        rule.expiry_days == null ? "" : String(rule.expiry_days),
      );
      setStopOnBudget(rule.auto_pause_on_budget_exhausted ?? true);
      return;
    }
    reset();
  }, [isOpen, rule, fetchCashbackOptions]);

  const rewardTypes =
    cashbackOptions.reward_type_options.length > 0
      ? cashbackOptions.reward_type_options
      : [
          { value: "percentage", label: "Percentage" },
          { value: "fixed", label: "Fixed amount" },
        ];
  const scopeTypes =
    cashbackOptions.scope_types.length > 0
      ? cashbackOptions.scope_types
      : [
          { value: "all", label: "All products" },
          { value: "first_order", label: "First order" },
          { value: "rep_customers", label: "Sales rep customers" },
        ];
  const whenOptions = React.useMemo(() => {
    const items: Array<{ key: string; label: string }> = [];
    for (const item of scopeTypes) {
      if (["category", "product", "brand"].includes(item.value)) continue;
      items.push({ key: item.value, label: item.label });
    }
    for (const cat of cashbackOptions.categories) {
      items.push({
        key: scopeKey("category", cat.id),
        label: `Category: ${cat.name}`,
      });
    }
    for (const product of cashbackOptions.products) {
      items.push({
        key: scopeKey("product", product.id),
        label: `Product: ${product.name}`,
      });
    }
    for (const brand of cashbackOptions.brands) {
      items.push({
        key: scopeKey("brand", brand.id),
        label: `Brand: ${brand.name}`,
      });
    }
    if (whenKey && !items.some((item) => item.key === whenKey)) {
      items.unshift({ key: whenKey, label: whenKey.replace(/_/g, " ") });
    }
    return items;
  }, [scopeTypes, cashbackOptions.categories, cashbackOptions.products, cashbackOptions.brands, whenKey]);

  const parsedScope = parseScopeKey(whenKey);
  const needsQty = ["product", "category", "brand"].includes(parsedScope.type);
  const cityOptions =
    cashbackOptions.cities.length > 0 ? cashbackOptions.cities : CITY_FALLBACK;
  const expiryOptions =
    cashbackOptions.expiry_options.length > 0
      ? cashbackOptions.expiry_options
      : EXPIRY_FALLBACK;
  const isFixed = rewardType === "fixed";
  const budgetNum = optionalNumber(budget);
  const rewardNum = optionalNumber(rewardValue);
  const orderHint =
    isFixed && budgetNum && rewardNum
      ? `About ${Math.max(1, Math.floor(budgetNum / rewardNum)).toLocaleString("en-US")} orders`
      : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      toast.error("Enter a rule name");
      return;
    }
    const valueNum = Number(rewardValue);
    if (!Number.isFinite(valueNum) || valueNum <= 0) {
      toast.error("Enter what customers get");
      return;
    }
    if (!whenKey) {
      toast.error("Choose when they buy");
      return;
    }
    const selected = whenOptions.find((item) => item.key === whenKey);
    const payload = {
      title: trimmedTitle,
      description: selected?.label
        ? `${isFixed ? formatCurrency(valueNum) : `${valueNum}%`} back · ${selected.label}`
        : trimmedTitle,
      icon: "tag",
      reward_type: rewardType,
      reward_value: valueNum,
      min_quantity: needsQty ? optionalNumber(minQty) : undefined,
      scope_type: parsedScope.type,
      scope_id: parsedScope.id,
      target_cities: cities.length ? cities : undefined,
      monthly_budget: budgetNum,
      expiry_days: expiryDays === "" ? null : Number(expiryDays),
      auto_pause_on_budget_exhausted: stopOnBudget,
      is_active: rule?.is_active ?? true,
    };
    const ok = rule
      ? await updateCashbackRule(rule.id, payload)
      : await createCashbackRule(payload);
    if (ok) handleClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent
        showCloseButton={false}
        className="max-h-[92vh] w-[95vw] max-w-[560px] sm:max-w-[560px] overflow-y-auto p-0"
      >
        <form onSubmit={handleSubmit}>
          <DialogHeader className="relative border-b border-[#EAECF0] px-6 py-5">
            <DialogTitle className="text-[18px] font-semibold text-[#101828]">
              {isEdit ? "Edit cashback rule" : "New cashback rule"}
            </DialogTitle>
            <DialogDescription className="text-[13px] text-[#667085]">
              Customers get money back in their Plenti wallet after delivery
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
                Rule name <span className="text-[#D92D20]">*</span>
              </Label>
              <Input
                className="mt-1.5 h-11 rounded-lg"
                placeholder="Enter rule name"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <div>
              <Label className="text-[13px]">Customers get</Label>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {rewardTypes.map((type) => (
                  <button
                    key={type.value}
                    type="button"
                    onClick={() => setRewardType(type.value)}
                    className={cn(
                      "h-9 rounded-lg border px-3 text-[13px] font-medium",
                      rewardType === type.value
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-[#EAECF0] text-[#344054]",
                    )}
                  >
                    {type.label}
                  </button>
                ))}
                <div className="relative">
                  {isFixed ? (
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[13px] text-[#667085]">
                      ₦
                    </span>
                  ) : null}
                  <Input
                    className={cn("h-9 w-[120px] rounded-lg", isFixed ? "pl-7" : "pr-7")}
                    placeholder={isFixed ? "1,500" : "10"}
                    value={rewardValue}
                    onChange={(e) => setRewardValue(e.target.value)}
                  />
                  {!isFixed ? (
                    <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[13px] text-[#667085]">
                      %
                    </span>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label className="text-[13px]">
                  When they buy <span className="text-[#D92D20]">*</span>
                </Label>
                <select
                  value={whenKey}
                  onChange={(e) => setWhenKey(e.target.value)}
                  className="mt-1.5 h-11 w-full rounded-lg border border-[#D0D5DD] bg-white px-3 text-[13px]"
                >
                  {whenOptions.map((item) => (
                    <option key={item.key} value={item.key}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>
              {needsQty ? (
                <div>
                  <Label className="text-[13px]">Minimum quantity</Label>
                  <Input
                    className="mt-1.5 h-11 rounded-lg"
                    placeholder="2"
                    value={minQty}
                    onChange={(e) => setMinQty(e.target.value)}
                  />
                </div>
              ) : null}
            </div>

            <div>
              <Label className="text-[13px]">Where</Label>
              <div className="mt-2 flex flex-wrap gap-2">
                {cityOptions.map((city) => {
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
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label className="text-[13px]">Monthly budget</Label>
                <div className="relative mt-1.5">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[13px] text-[#667085]">
                    ₦
                  </span>
                  <Input
                    className="h-11 rounded-lg pl-7"
                    placeholder="300,000"
                    value={budget}
                    onChange={(e) => setBudget(e.target.value)}
                  />
                </div>
                {orderHint ? (
                  <p className="mt-1 text-[12px] text-[#98A2B3]">{orderHint}</p>
                ) : null}
              </div>
              <div>
                <Label className="text-[13px]">Cashback expires after</Label>
                <select
                  value={expiryDays}
                  onChange={(e) => setExpiryDays(e.target.value)}
                  className="mt-1.5 h-11 w-full rounded-lg border border-[#D0D5DD] bg-white px-3 text-[13px]"
                >
                  {expiryOptions.map((item) => (
                    <option
                      key={item.label}
                      value={item.value == null ? "" : String(item.value)}
                    >
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 py-1">
              <div>
                <p className="text-[14px] font-medium text-[#101828]">
                  Stop when the budget runs out
                </p>
                <p className="text-[12px] text-[#667085]">
                  It turns back on at the start of next month
                </p>
              </div>
              <Switch checked={stopOnBudget} onCheckedChange={setStopOnBudget} />
            </div>
          </div>

          <div className="flex flex-col gap-3 border-t border-[#EAECF0] px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[12px] text-[#98A2B3]">
              Starts now, runs until you turn it off
            </p>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                className="h-10 rounded-lg"
                onClick={handleClose}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="h-10 rounded-lg btn-primary"
                disabled={creatingCashback || updatingCashback}
              >
                {creatingCashback || updatingCashback
                  ? "Saving…"
                  : isEdit
                    ? "Save rule"
                    : "Turn on cashback"}
              </Button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
