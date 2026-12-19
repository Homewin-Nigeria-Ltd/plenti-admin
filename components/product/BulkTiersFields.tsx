"use client";

import { Input } from "@/components/ui/input";
import type { ProductBulkTier } from "@/data/products";
import { Plus, X } from "lucide-react";

export type BulkTierRow = {
  min_qty: string;
  price: string;
};

export function emptyBulkTierRow(): BulkTierRow {
  return { min_qty: "", price: "" };
}

export function parseBulkTierRows(
  rows: BulkTierRow[],
): { ok: true; tiers: ProductBulkTier[] } | { ok: false; message: string } {
  const tiers: ProductBulkTier[] = [];
  const seen = new Set<number>();

  for (const row of rows) {
    const qtyRaw = row.min_qty.trim();
    const priceRaw = row.price.trim();
    if (qtyRaw === "" && priceRaw === "") continue;

    const min_qty = Number(qtyRaw);
    const price = Number(priceRaw);

    if (!Number.isFinite(min_qty) || min_qty <= 0) {
      return {
        ok: false,
        message: "Please enter a valid min quantity for each bulk tier",
      };
    }
    if (!Number.isFinite(price) || price <= 0) {
      return {
        ok: false,
        message: "Please enter a valid price for each bulk tier",
      };
    }
    if (seen.has(min_qty)) {
      return {
        ok: false,
        message: "Bulk tiers must have unique min quantities",
      };
    }
    seen.add(min_qty);
    tiers.push({ min_qty, price });
  }

  tiers.sort((a, b) => a.min_qty - b.min_qty);
  return { ok: true, tiers };
}

export function bulkTiersEqual(
  a: ProductBulkTier[],
  b: ProductBulkTier[],
): boolean {
  if (a.length !== b.length) return false;
  return a.every(
    (tier, i) => tier.min_qty === b[i].min_qty && tier.price === b[i].price,
  );
}

export function productToBulkTierRows(product: {
  bulkTiers?: ProductBulkTier[] | null;
  minBulkQuantity?: number | null;
  bulkPriceRaw?: number | null;
}): BulkTierRow[] {
  if (product.bulkTiers && product.bulkTiers.length > 0) {
    return product.bulkTiers.map((tier) => ({
      min_qty: String(tier.min_qty),
      price: String(tier.price),
    }));
  }

  if (
    typeof product.minBulkQuantity === "number" ||
    typeof product.bulkPriceRaw === "number"
  ) {
    return [
      {
        min_qty:
          typeof product.minBulkQuantity === "number"
            ? String(product.minBulkQuantity)
            : "",
        price:
          typeof product.bulkPriceRaw === "number"
            ? String(product.bulkPriceRaw)
            : "",
      },
    ];
  }

  return [emptyBulkTierRow()];
}

const tierControlClass =
  "h-10 rounded-lg border-[#E4E6EB] bg-white text-[13px] shadow-none placeholder:text-[#98A2B3] focus-visible:border-[#98A2B3] focus-visible:ring-0";

type BulkTiersFieldsProps = {
  idPrefix: string;
  value: BulkTierRow[];
  onChange: (next: BulkTierRow[]) => void;
};

export function BulkTiersFields({
  idPrefix,
  value,
  onChange,
}: BulkTiersFieldsProps) {
  const updateRow = (
    index: number,
    field: keyof BulkTierRow,
    fieldValue: string,
  ) => {
    onChange(
      value.map((row, i) =>
        i === index ? { ...row, [field]: fieldValue } : row,
      ),
    );
  };

  const addRow = () => onChange([...value, emptyBulkTierRow()]);

  const removeRow = (index: number) => {
    if (value.length <= 1) {
      onChange([emptyBulkTierRow()]);
      return;
    }
    onChange(value.filter((_, i) => i !== index));
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-[12px] font-medium text-[#344054]">Bulk tiers</p>
          <p className="mt-0.5 text-[11px] text-[#98A2B3]">
            Quantity breaks and the price at each break
          </p>
        </div>
      </div>

      {value.map((row, index) => (
        <div
          key={`${idPrefix}-${index}`}
          className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-end gap-2"
        >
          <div className="space-y-1.5">
            {index === 0 ? (
              <p className="text-[12px] font-medium text-[#344054]">
                Min qty <span className="text-[#D92D20]">*</span>
              </p>
            ) : null}
            <Input
              id={`${idPrefix}-minQty-${index}`}
              type="number"
              min={1}
              placeholder="e.g. 100"
              value={row.min_qty}
              onChange={(event) =>
                updateRow(index, "min_qty", event.target.value)
              }
              className={tierControlClass}
            />
          </div>
          <div className="space-y-1.5">
            {index === 0 ? (
              <p className="text-[12px] font-medium text-[#344054]">
                Price <span className="text-[#D92D20]">*</span>
              </p>
            ) : null}
            <div className="relative">
              <span className="absolute top-1/2 left-3 -translate-y-1/2 text-[13px] text-[#98A2B3]">
                ₦
              </span>
              <Input
                id={`${idPrefix}-price-${index}`}
                type="number"
                min={0}
                placeholder="e.g. 9090"
                value={row.price}
                onChange={(event) =>
                  updateRow(index, "price", event.target.value)
                }
                className={`${tierControlClass} pl-7`}
              />
            </div>
          </div>
          <button
            type="button"
            aria-label="Remove bulk tier"
            onClick={() => removeRow(index)}
            className="flex h-10 w-8 items-center justify-center rounded-lg text-[#98A2B3] hover:bg-[#F2F4F7] hover:text-[#344054]"
          >
            <X className="size-4" />
          </button>
        </div>
      ))}

      <button
        type="button"
        onClick={addRow}
        className="inline-flex items-center gap-1 text-[12px] font-medium text-primary hover:underline cursor-pointer"
      >
        <Plus className="size-3.5" />
        Add tier
      </button>
    </div>
  );
}
