// Backend categories are dynamic, so keep this flexible.
export const ALL_PRODUCTS_CATEGORY = "All Product" as const;
export type ProductCategory = typeof ALL_PRODUCTS_CATEGORY | (string & {});

export type ProductStatus =
  | "Available"
  | "Unavailable"
  | "OutOfStock"
  | "LowStock";

export type ProductBulkTier = {
  min_qty: number;
  price: number;
};

export type ProductWarehouseStock = {
  warehouseId?: number | null;
  name: string;
  quantity: number;
};

export type Product = {
  id: string | number;
  name: string;
  description: string;
  price: number;
  bulkPrice: number;
  minBulkQuantity?: number | null;
  bulkPriceRaw?: number | null;
  bulkTiers?: ProductBulkTier[];
  discountPercent?: number | null;
  weight?: number | null;
  category: ProductCategory;
  categoryId?: number | null;
  subCategory: string;
  stockLevel: number;
  status: ProductStatus;
  imageUrl: string;
  images?: string[];
  sku?: string | null;
  slug?: string | null;
  seller?: string | null;
  brand?: string | null;
  barcode?: string | null;
  packSize?: string | null;
  specifications?: Array<{ name: string; value: string }>;
  compareAtPrice?: number | null;
  variants?: string[];
  warehouseName?: string | null;
  stockByWarehouse?: ProductWarehouseStock[];
  updatedAt?: string | null;
  updatedBy?: string | null;
  isPriority?: boolean;
};
