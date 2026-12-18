import type { Product } from "@/data/products";

export type ProductListingBadge = "Published" | "Unpublished" | "Out of stock";
export type ProductListingFilter =
  | "all"
  | "published"
  | "unpublished"
  | "out_of_stock";

export const FALLBACK_SELLER = "Plenti";

export function productListingBadge(product: Product): ProductListingBadge {
  if (product.status === "Unavailable") return "Unpublished";
  if (product.status === "OutOfStock" || product.stockLevel <= 0) {
    return "Out of stock";
  }
  return "Published";
}

export function productMatchesListingFilter(
  product: Product,
  filter: ProductListingFilter,
): boolean {
  if (filter === "all") return true;
  const badge = productListingBadge(product);
  if (filter === "published") return badge === "Published";
  if (filter === "unpublished") return badge === "Unpublished";
  return badge === "Out of stock";
}

export function productShopHref(product: Product): string | null {
  const slug = product.slug?.trim() || String(product.id);
  const base = (
    process.env.NEXT_PUBLIC_SHOP_URL ||
    process.env.NEXT_PUBLIC_STORE_URL ||
    "https://plenti.ng"
  ).replace(/\/$/, "");
  if (!slug) return null;
  return `${base}/products/${encodeURIComponent(slug)}`;
}

export function listingFilterToQuery(filter: ProductListingFilter): {
  isActive?: 0 | 1;
  includeInactive?: 0 | 1;
  maxStock?: number;
} {
  if (filter === "published") return { isActive: 1 };
  if (filter === "unpublished") return { isActive: 0 };
  if (filter === "out_of_stock") return { includeInactive: 1, maxStock: 0 };
  return { includeInactive: 1 };
}

export function productStockLabel(product: Product): {
  text: string;
  tone: "ok" | "warn" | "danger";
  tooltip?: string;
} {
  if (product.stockLevel <= 0) return { text: "0 in stock", tone: "danger" };
  const tone: "ok" | "warn" = product.stockLevel < 50 ? "warn" : "ok";
  const allEntries = (product.stockByWarehouse ?? []).filter(
    (entry) => entry.name && entry.name.trim().length > 0,
  );
  const entries = allEntries.some((entry) => entry.quantity > 0)
    ? allEntries.filter((entry) => entry.quantity > 0)
    : allEntries;
  if (entries.length > 0) {
    const first = entries[0];
    const extra = entries.length - 1;
    const base = `${first.quantity} left at ${first.name}`;
    const text = extra > 0 ? `${base} +${extra} more` : base;
    const tooltip = entries
      .map((entry) => `${entry.name}: ${entry.quantity}`)
      .join("\n");
    return {
      text,
      tone,
      tooltip,
    };
  }
  const warehouse = product.warehouseName?.trim();
  if (product.stockLevel < 50) {
    const text = warehouse
      ? `${product.stockLevel} left at ${warehouse}`
      : `${product.stockLevel} left`;
    return {
      text,
      tone: "warn",
      tooltip: text,
    };
  }
  const text = `${product.stockLevel} in stock`;
  return { text, tone: "ok", tooltip: text };
}

export function productSeller(product: Product): string {
  return product.seller?.trim() || FALLBACK_SELLER;
}

export function productSku(product: Product): string {
  const sku = product.sku?.trim();
  if (sku) return sku;
  return "-";
}

export function productUpdatedLabel(product: Product): string {
  if (!product.updatedAt) return "-";
  const date = new Date(product.updatedAt);
  if (Number.isNaN(date.getTime())) return "-";
  const diffMs = Date.now() - date.getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} day${days === 1 ? "" : "s"} ago`;
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function listingBadgeClass(badge: ProductListingBadge): string {
  if (badge === "Published") return "bg-[#ECFDF3] text-[#027A48]";
  if (badge === "Unpublished") return "bg-[#F2F4F7] text-[#344054]";
  return "bg-[#FEF3F2] text-[#B42318]";
}

export function listingTextClass(badge: ProductListingBadge): string {
  if (badge === "Published") return "text-[#027A48]";
  if (badge === "Unpublished") return "text-[#667085]";
  return "text-[#B42318]";
}

export function listingDotClass(badge: ProductListingBadge): string {
  if (badge === "Published") return "bg-[#12B76A]";
  if (badge === "Unpublished") return "bg-[#98A2B3]";
  return "bg-[#F04438]";
}

export function stockToneClass(tone: "ok" | "warn" | "danger"): string {
  if (tone === "ok") return "text-[#667085]";
  if (tone === "warn") return "text-[#B54708]";
  return "text-[#B42318]";
}
