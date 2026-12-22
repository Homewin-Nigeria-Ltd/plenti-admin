import type { Product, ProductBulkTier } from "@/data/products";

export type AdminCategory = {
  id: number;
  name: string;
  slug: string;
  image?: string | null;
  image_url?: string | null;
  parent_id: number | null;
  commission_rate?: number | string | null;
  products_count?: number;
  vendors_count?: number;
  is_visible?: boolean;
  created_at: string | null;
  updated_at: string | null;
  created_by: number | null;
  updated_by: number | null;
  subcategories: Array<Omit<AdminCategory, "subcategories">>;
};

export type PublicCategoriesResponse = {
  status: string;
  message: string;
  data: AdminCategory[];
};

export type ProductWarehouseStock = {
  warehouse_id: number;
  quantity: number;
};

export type CreateProductRequest = {
  image_urls: string[];
  name: string;
  category_id: number;
  sub_category_id?: number | null;
  brand?: string;
  pack_size?: string;
  description?: string;
  specifications?: Array<{ name: string; value: string }>;
  selling_price: number;
  compare_at_price?: number;
  discount_percent?: number;
  sku?: string;
  barcode?: string;
  weight?: number | null;
  is_active: boolean;
  is_priority?: boolean;
  stock?: number;
  warehouses?: ProductWarehouseStock[];
  bulk_tiers?: ProductBulkTier[];
};

export type CreateProductResponse = {
  status: string;
  code: number;
  message: string;
  data: {
    id: number;
    name: string;
    slug: string;
    description: string | null;
    price: number;
    stock: number;
    min_bulk_quantity: number | null;
    bulk_price: number | null;
    bulk_tiers?: ProductBulkTier[];
    category_id: number | null;
    image_url: string | null;
    images: string[];
    is_active: boolean;
    average_rating: number | null;
    category?: { id: number; name?: string | null } | null;
  };
};

export type UploadImageResponse = {
  status: string;
  code: number;
  message: string;
  data: {
    url: string;
  };
};

export type UpdateProductRequest = {
  name?: string;
  description?: string;
  price?: number;
  stock?: number;
  warehouse_id?: number;
  warehouses?: ProductWarehouseStock[];
  category_id?: number;
  sku?: string;
  barcode?: string | null;
  brand?: string | null;
  pack_size?: string | null;
  specifications?: Array<{ name: string; value: string }>;
  is_active?: boolean;
  is_priority?: boolean;
  image_urls?: string[];
  bulk_tiers?: ProductBulkTier[];
  discount_percent?: number | null;
  weight?: number | null;
};

export type ProductBulkUploadResult = {
  ok: boolean;
  dryRun: boolean;
  created: number;
  skipped: number;
  failed: number;
  message: string;
  errors: string[];
};

export type ProductExportFormat = "csv" | "excel";

export type ProductExportJob = {
  id: number;
  type?: string;
  format?: ProductExportFormat | string;
  status: string;
  filters?: unknown;
  file_path?: string | null;
  file_name?: string | null;
  download_url?: string | null;
  user_id?: number | null;
  total_records?: number | null;
  processed_records?: number | null;
  error_message?: string | null;
  progress_pct?: number;
  current_step_label?: string | null;
  created_at?: string | null;
  completed_at?: string | null;
  error?: string | null;
};

export type CreateProductExportBody = {
  format: ProductExportFormat;
  category_id?: number | null;
  search?: string;
  is_active?: boolean | 0 | 1;
  include_inactive?: boolean | 0 | 1;
  max_stock?: number;
};

export type UpdateProductResponse = {
  status: string;
  code: number;
  message: string;
  data: {
    id: number;
    name: string;
    description: string | null;
    category_id: number | null;
    price: number;
    stock: number;
    min_bulk_quantity: number | null;
    bulk_price: number | null;
    bulk_tiers?: ProductBulkTier[];
    image_url: string | null;
    images: string[] | null;
    is_active: boolean;
    category?: { id: number; name?: string | null } | null;
  };
};

export type ProductListQuery = {
  page?: number;
  perPage?: number;
  categoryId?: number | null;
  search?: string;
  isActive?: boolean | 0 | 1;
  includeInactive?: boolean | 0 | 1;
  maxStock?: number;
  append?: boolean;
};

export type ProductStatisticsCategory = {
  id: number;
  name?: string;
  count?: number;
  product_count?: number;
  products_count?: number;
  total?: number;
};

export type ProductStatistics = {
  total?: number;
  published?: number;
  unpublished?: number;
  out_of_stock?: number;
  categories?: ProductStatisticsCategory[];
};

export type ProductState = {
  products: Product[];
  loadingProducts: boolean;
  loadingCategories: boolean;
  creatingProduct: boolean;
  updatingById: Record<string, boolean>;
  togglingStatusById: Record<string, boolean>;
  deletingById: Record<string, boolean>;
  bulkDeleting: boolean;
  error: string | null;
  categoriesError: string | null;
  currentPage: number;
  lastPage: number;
  totalItems: number;
  perPage: number;
  categoryOptions: Array<{ id: number; name: string }>;
  categoriesTree: AdminCategory[];
  lastQuery: ProductListQuery;
  statistics: ProductStatistics | null;
  loadingStatistics: boolean;

  fetchCategories: () => Promise<boolean>;
  fetchProductStatistics: () => Promise<boolean>;
  createProduct: (payload: CreateProductRequest) => Promise<boolean>;
  updateProduct: (
    productId: string | number,
    patch: UpdateProductRequest
  ) => Promise<boolean>;
  fetchProducts: (params?: ProductListQuery) => Promise<boolean>;

  toggleProductStatus: (productId: string | number) => Promise<boolean>;
  deleteProduct: (productId: string | number) => Promise<boolean>;
  bulkDeleteProducts: (
    productIds: Array<string | number>,
  ) => Promise<{ ok: boolean; notFoundIds: number[] }>;
  bulkUploading: boolean;
  validateProductBulkUpload: (
    file: File,
  ) => Promise<ProductBulkUploadResult | null>;
  bulkUploadProducts: (file: File) => Promise<ProductBulkUploadResult | null>;
  downloadProductBulkTemplate: () => Promise<boolean>;
  exportHistory: ProductExportJob[];
  loadingExportHistory: boolean;
  creatingProductExport: boolean;
  exportJobs: ProductExportJob[];
  exportJobsPage: number;
  exportJobsLastPage: number;
  exportJobsTotal: number;
  loadingExportJobs: boolean;
  exportJobsError: string | null;
  fetchExportHistory: () => Promise<boolean>;
  createProductExport: (
    body: CreateProductExportBody,
  ) => Promise<ProductExportJob | null>;
  createOrdersExport: (body: {
    format: ProductExportFormat;
  }) => Promise<ProductExportJob | null>;
  fetchExportStatus: (exportId: number) => Promise<ProductExportJob | null>;
  downloadExport: (
    exportId: number,
    fileName?: string,
  ) => Promise<boolean>;
  deleteExport: (exportId: number) => Promise<boolean>;
  fetchProductExports: (page?: number) => Promise<boolean>;
  downloadProductExport: (jobId: number) => Promise<boolean>;
  deleteProductExport: (jobId: number) => Promise<boolean>;
};

export type AdminProductsResponse = {
  status: string;
  code: number;
  message: string;
  data: {
    current_page: number;
    per_page: number;
    data: Array<{
      id: number;
      name: string;
      sku?: string | null;
      brand?: string | null;
      barcode?: string | null;
      pack_size?: string | null;
      specifications?: Array<{ name?: string; value?: string }> | null;
      compare_at_price?: number | string | null;
      selling_price?: number | string | null;
      variants?: unknown;
      seller?: string | { name?: string | null } | null;
      warehouse?: { name?: string | null } | null;
      warehouse_name?: string | null;
      stock_by_warehouse?: Array<{
        warehouse_id?: number | null;
        id?: number | null;
        warehouse_name?: string | null;
        name?: string | null;
        quantity?: number | string | null;
        units?: number | string | null;
        stock?: number | string | null;
      }> | null;
      updated_at?: string | null;
      slug?: string | null;
      description: string | null;
      category_id: number | null;
      price: number | string;
      stock: number | null;
      min_bulk_quantity?: number | null;
      bulk_price?: number | string | null;
      bulk_tiers?: ProductBulkTier[];
      discount_percent?: number | string | null;
      weight?: number | string | null;
      low_stock_threshold: number | null;
      image_url: string | null;
      images?: unknown;
      image_urls?: unknown;
      is_active: boolean;
      is_priority?: boolean;
      category?: {
        id: number;
        name?: string | null;
        parent_id?: number | null;
      } | null;
    }>;
    last_page: number;
    total: number;
  };
};
