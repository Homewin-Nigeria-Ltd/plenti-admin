export type InventoryStatus =
  | "High Stock"
  | "Medium Stock"
  | "Low Stock"
  | "In Stock";

export type Warehouse = {
  id: string;
  name: string;
  units: number;
  fillPercentage: number;
  manager: string;
  product_count?: number;
  stock_value?: string;
};

export type InventoryItem = {
  id: string;
  productId: string;
  productName: string;
  productImage: string;
  quantity: number;
  status: InventoryStatus;
  category: string;
  inventoryValue: string;
  warehouse?: string;
  warehouseId?: string;
  expiryDate?: string | null;
  batch?: string;
  supplier?: string;
};

export type RecentStock = {
  id: string;
  productName: string;
  productImage: string;
  purchasedBy: string;
  quantity: number;
  category: string;
  price: number;
};

export type StockLevel = {
  activeInStock: number;
  highStock: number;
  mediumStock: number;
  lowStock: number;
  highStockItems: number;
  mediumStockItems: number;
  lowStockItems: number;
};

export type InventoryItemWarehouse = {
  id: number;
  name: string;
  quantity: number;
};

export type InventoryItemApi = {
  id: number;
  name: string;
  sku: string | null;
  slug: string;
  image_url: string | null;
  stock: number;
  stock_status: string;
  inventory_value: string;
  price?: number | string | null;
  brand?: string | null;
  category?: { id: number; name: string; slug: string } | null;
  warehouses_list?: InventoryItemWarehouse[];
};

export type StockByWarehouseStatus = "in_stock" | "low_stock" | "out_of_stock";

export type StockByWarehouseFilter = "all" | "low_stock" | "out_of_stock" | "elsewhere";

export type StockByWarehouseColumn = {
  id: number;
  name: string;
};

export type StockByWarehouseCell = {
  warehouse_id: number;
  units: number;
  stock_status: StockByWarehouseStatus;
};

export type StockByWarehouseItem = {
  id: number;
  name: string;
  sku: string | null;
  brand: string | null;
  image_url: string | null;
  category: { id: number; name: string } | null;
  warehouses: StockByWarehouseCell[];
  total_units: number;
};

export type StockByWarehouseCounts = {
  all: number;
  low_stock: number;
  out_of_stock: number;
};

export type InventorySearchHit = {
  id: number;
  name: string;
  sku: string | null;
  brand: string | null;
  image_url: string | null;
  category: { id: number; name: string } | null;
  price?: number | string | null;
  warehouses: StockByWarehouseCell[];
  total_units: number;
};

export type InventoryListResponse = {
  status?: string;
  code?: number;
  message?: string;
  data: {
    current_page: number;
    data: InventoryItemApi[];
    last_page: number;
    per_page: number;
    total: number;
  };
};

export type InventoryState = {
  items: InventoryItemApi[];
  loading: boolean;
  error: string | null;
  currentPage: number;
  lastPage: number;
  perPage: number;
  totalItems: number;
  lastQuery: { page: number; search: string };

  fetchInventory: (params?: {
    page?: number;
    search?: string;
    warehouse_id?: number | string;
  }) => Promise<boolean>;
  clearError: () => void;
};

export type InventoryStockLevelBreakdown = {
  in_stock: { count: number; percentage: number };
  low_stock: { count: number; percentage: number };
  out_of_stock: { count: number; percentage: number };
};

export type InventoryStatisticsRecentStock = {
  id: number;
  name: string;
  sku: string | null;
  stock: number;
  price: number;
  category: string;
  stock_status: string;
  inventory_value: number;
  last_updated: string;
};

export type InventoryStatisticsLowStockAlert = {
  id: number;
  name: string;
  sku: string | null;
  stock: number;
  price: number;
  category: string;
  stock_status: string;
  reorder_priority: string;
};

export type InventoryStatisticsWarehouse = {
  warehouse_name: string;
  total_stock: string;
  product_count: number;
  stock_value: string;
};

export type InventoryStatisticsTopStock = {
  id: number;
  name: string;
  sku: string | null;
  stock: number;
  price: number;
  category: string;
  stock_value: string;
};

export type InventoryStatistics = {
  total_products: number;
  active_products: number;
  inactive_products: number;
  in_stock_products: number;
  low_stock_products: number;
  out_of_stock_products: number;
  total_stock_quantity: string;
  total_inventory_value: string;
  average_stock_per_product: string;
  categories_count: number;
  units_sold_last_30_days: string;
  stock_level_breakdown: InventoryStockLevelBreakdown;
  recent_stocks: InventoryStatisticsRecentStock[];
  low_stock_alerts: InventoryStatisticsLowStockAlert[];
  warehouse_breakdown: InventoryStatisticsWarehouse[];
  top_stock_by_value: InventoryStatisticsTopStock[];
};

export type WarehouseApi = {
  id: number;
  name: string;
  manager: string | null;
  manager_user_id?: number | null;
  manager_user?: {
    id: number;
    name: string;
    email?: string;
  } | null;
  address?: string | null;
  /** Legacy field; may mirror `address` from API */
  location?: string | null;
  description?: string | null;
  lat?: number | null;
  lng?: number | null;
  has_coordinates?: boolean;
  is_primary?: boolean;
  is_active: boolean;
  total_products: number;
  total_units: number | string;
  total_worth: number | string;
  low_stock_products?: number;
  out_of_stock_products?: number;
  created_at: string;
  updated_at: string;
};

export type WarehousesResponse = {
  status: string;
  code: number;
  message: string;
  data:
    | WarehouseApi[]
    | {
        items?: WarehouseApi[];
        warehouses?: WarehouseApi[];
        pagination?: {
          current_page?: number;
          per_page?: number;
          last_page?: number;
          total?: number;
        };
      };
  timestamp: string;
};

export type CreateWarehouseRequest = {
  name: string;
  manager_user_id?: number;
  address: string;
  /** Same as `address` when sent for API backward compatibility */
  location: string;
  description: string;
  lat?: number;
  lng?: number;
  is_primary?: boolean;
};

export type AuditLogUser = {
  id: number;
  name: string;
  amount_spent?: number | string;
  total_orders?: number;
  role?: { id?: number; name?: string; slug?: string };
};

export type AuditLogProduct = {
  id: number;
  name: string;
  sku: string | null;
  average_rating?: number;
};

export type AuditLogWarehouse = {
  id: number;
  name: string;
};

export type AuditLogEntry = {
  id: number;
  user_id?: number | null;
  /** Legacy field; prefer `movement`. */
  action_type?: string;
  movement?: string | null;
  product_id?: number | null;
  warehouse_id?: number | null;
  quantity_change?: number | null;
  previous_quantity?: number | null;
  new_quantity?: number | null;
  batch_number?: string | null;
  details?: Record<string, unknown> | null;
  description: string;
  created_at: string;
  updated_at?: string;
  user?: AuditLogUser | null;
  product?: AuditLogProduct | null;
  warehouse?: AuditLogWarehouse | null;
};

export type AuditLogSummary = {
  stock_in: {
    units: number;
    deliveries: number;
  };
  stock_out: {
    units: number;
    orders: number;
  };
  transfers: {
    count: number;
  };
  adjustments: {
    count: number;
  };
};

export type AuditLogSummaryResponse = {
  status?: string;
  code?: number;
  message?: string;
  data: AuditLogSummary;
};

export type AuditLogResponse = {
  status?: string;
  code?: number;
  message?: string;
  data: {
    current_page: number;
    data: AuditLogEntry[];
    first_page_url: string;
    from: number;
    last_page: number;
    last_page_url: string;
    links: { url: string | null; label: string; page: number | null; active: boolean }[];
    next_page_url: string | null;
    path: string;
    per_page: number;
    prev_page_url: string | null;
    to: number;
    total: number;
  };
  timestamp?: string;
};

export type LowStockAlertProduct = {
  id: number;
  name: string;
  sku: string | null;
  slug: string;
  description: string | null;
  category_id: number | null;
  brand_id: number | null;
  price: number;
  cost_price: number | null;
  stock: number;
  min_bulk_quantity: number | null;
  bulk_price: number | null;
  low_stock_threshold: number;
  weight: number | null;
  image_url: string | null;
  images: unknown;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  created_by: number | null;
  updated_by: number | null;
  stock_status: string;
  reorder_priority: string;
  average_rating: number;
  category: { id: number; name: string; slug: string } | null;
};

export type LowStockAlertsResponse = {
  status?: string;
  code?: number;
  message?: string;
  data: {
    products: LowStockAlertProduct[];
    count: number;
    threshold: number;
  };
  timestamp?: string;
};

/** Product row from GET /admin/inventory/out-of-stock */
export type OutOfStockProduct = {
  id: number;
  name: string;
  sku?: string | null;
  barcode?: string | null;
  slug?: string | null;
  description?: string | null;
  category_id?: number | null;
  brand_id?: number | null;
  price?: number | string | null;
  cost_price?: number | string | null;
  stock: number;
  low_stock_threshold?: number | null;
  image_url?: string | null;
  image_urls?: string[] | null;
  is_active?: boolean;
  is_priority?: boolean;
  average_rating?: number | null;
  created_at?: string | null;
  updated_at?: string | null;
  category?: {
    id: number;
    name?: string | null;
    slug?: string | null;
    parent_id?: number | null;
    image_url?: string | null;
  } | null;
};

export type OutOfStockResponse = {
  status?: string;
  code?: number;
  message?: string;
  data: {
    products: OutOfStockProduct[];
    count: number;
  };
  timestamp?: string;
};

export type TransferHistoryUser = {
  id: number;
  name: string;
  amount_spent?: number;
  total_orders?: number;
};

export type TransferHistoryItem = {
  transfer_id?: number;
  quantity?: number;
  qty?: number;
  received_quantity?: number | null;
  damaged_quantity?: number | null;
  short_quantity?: number | null;
  product?: {
    id?: number;
    name?: string;
    sku?: string | null;
    image_url?: string | null;
  };
};

export type TransferHistoryEntry = {
  id: number;
  product_id?: number;
  from_warehouse_id?: number;
  to_warehouse_id?: number;
  source_warehouse_id?: number;
  destination_warehouse_id?: number;
  quantity: number;
  status: string;
  status_changed_at?: string | null;
  transferred_by?: TransferHistoryUser;
  requested_by?: TransferHistoryUser;
  created_by?: TransferHistoryUser;
  approved_by?: TransferHistoryUser | null;
  received_by?: TransferHistoryUser | null;
  rejected_by?: TransferHistoryUser | null;
  notes?: string | null;
  note?: string | null;
  reason?: string | null;
  rejection_reason?: string | null;
  receive_note?: string | null;
  vehicle?: string | null;
  created_at: string;
  updated_at: string;
  approved_at?: string | null;
  dispatched_at?: string | null;
  sent_at?: string | null;
  received_at?: string | null;
  product?: AuditLogProduct & { image_url?: string | null };
  from_warehouse?: AuditLogWarehouse;
  to_warehouse?: AuditLogWarehouse;
  source_warehouse?: AuditLogWarehouse;
  destination_warehouse?: AuditLogWarehouse;
  reference?: string | null;
  products_count?: number;
  total_units?: number;
  short_quantity?: number;
  received_short?: number;
  short_or_damaged?: boolean;
  items?: TransferHistoryItem[];
};

export type StockTransferDetailResponse = {
  status?: string;
  code?: number;
  message?: string;
  data: TransferHistoryEntry;
};

export type TransferStatusCounts = {
  all?: number;
  waiting_for_approval?: number;
  on_the_road?: number;
  received?: number;
  rejected?: number;
  [key: string]: number | undefined;
};

export type TransfersResponse = {
  status?: string;
  code?: number;
  message?: string;
  data: {
    current_page?: number;
    data?: TransferHistoryEntry[];
    items?: TransferHistoryEntry[];
    first_page_url?: string;
    from?: number;
    last_page?: number;
    last_page_url?: string;
    links?: { url: string | null; label: string; page: number | null; active: boolean }[];
    next_page_url?: string | null;
    path?: string;
    per_page?: number;
    prev_page_url?: string | null;
    to?: number;
    total?: number;
    pagination?: {
      current_page?: number;
      per_page?: number;
      last_page?: number;
      total?: number;
    };
    counts?: TransferStatusCounts;
  };
  timestamp?: string;
};

export type TransferRequestApiEntry = {
  id: number;
  status?: string;
  ui_status?: string;
  note?: string | null;
  notes?: string | null;
  created_at?: string;
  reference?: string | null;
  request_number?: string | null;
  source_warehouse?: { id?: number; name?: string };
  destination_warehouse?: { id?: number; name?: string };
  from_warehouse?: { id?: number; name?: string };
  to_warehouse?: { id?: number; name?: string };
  items?: Array<{
    quantity?: number;
    qty?: number;
    product?: { name?: string };
    product_id?: number;
  }>;
  product?: { name?: string };
  quantity?: number;
};

export type TransferRequestsPaginatedMeta = {
  current_page?: number;
  data?: TransferRequestApiEntry[];
  last_page?: number;
  per_page?: number;
  total?: number;
};

export type TransferRequestsResponse = {
  status?: string;
  code?: number;
  message?: string;
  data?: TransferRequestsPaginatedMeta | TransferRequestApiEntry[];
  timestamp?: string;
};

export function parseTransferRequestsResponse(res: TransferRequestsResponse): {
  rows: TransferRequestApiEntry[];
  lastPage: number;
  total: number;
} {
  const d = res.data;
  if (!d) return { rows: [], lastPage: 1, total: 0 };
  if (Array.isArray(d)) {
    return { rows: d, lastPage: 1, total: d.length };
  }
  const rows = d.data ?? [];
  return {
    rows,
    lastPage: d.last_page ?? 1,
    total: d.total ?? rows.length,
  };
}

export type StockAlertStatus =
  | "out_of_stock"
  | "low_stock"
  | "too_much_stock";

export type StockAlertItem = {
  product_id: number;
  product_name: string;
  sku: string | null;
  image_url: string | null;
  warehouse: { id: number; name: string };
  current_stock: number;
  alert_level: number;
  status: StockAlertStatus | string;
  lasts_days: number | null;
  days_without_sale: number | null;
  avg_daily_sales: number | null;
  transfer_from: {
    warehouse: { id: number; name: string };
    quantity: number;
    spare: number;
  } | null;
  pending_transfer: {
    id: number;
    request_ref: string | null;
    quantity: number;
    direction: "in" | "out" | string;
    other_warehouse: { id: number; name: string } | null;
  } | null;
};

export type StockAlertsResponse = {
  status?: string;
  code?: number;
  message?: string;
  data: {
    items: StockAlertItem[];
    pagination: {
      current_page: number;
      per_page: number;
      last_page: number;
      total: number;
    };
    counts: {
      all: number;
      out_of_stock: number;
      low_stock: number;
      too_much_stock: number;
    };
  };
};

export type InventoryAlertChannels = {
  dashboard: boolean;
  email: boolean;
  sms: boolean;
};

export type InventoryAlertCategoryLevel = {
  category_id: number;
  name: string;
  level: number | null;
};

export type InventoryAlertOverride = {
  id?: number;
  product: {
    id: number;
    name: string;
    sku?: string | null;
    image_url?: string | null;
  };
  warehouse: { id: number; name: string } | null;
  level: number;
};

export type InventoryAlertRecipientRole = {
  id: number;
  name: string;
};

export type InventoryAlertRecipientPerson = {
  id: number;
  name: string;
  email?: string | null;
};

export type InventoryAlertDailySummary = {
  enabled: boolean;
  time: string;
};

export type InventoryAlertSettings = {
  category_levels: InventoryAlertCategoryLevel[];
  default_level: number;
  overrides: InventoryAlertOverride[];
  channels: InventoryAlertChannels;
  recipient_roles?: InventoryAlertRecipientRole[];
  recipient_people?: InventoryAlertRecipientPerson[];
  recipients?: {
    roles?: InventoryAlertRecipientRole[];
    people?: InventoryAlertRecipientPerson[];
    users?: InventoryAlertRecipientPerson[];
    role_ids?: number[];
    user_ids?: number[];
  };
  daily_summary?: InventoryAlertDailySummary;
};

export type InventoryAlertSettingsResponse = {
  status?: string;
  code?: number;
  message?: string;
  data: InventoryAlertSettings;
};

export type UpdateInventoryAlertSettingsBody = {
  category_levels?: Array<{ category_id: number; level: number | null }>;
  overrides?: Array<{
    product_id: number;
    warehouse_id?: number | null;
    level: number;
  }>;
  channels?: Partial<InventoryAlertChannels>;
  recipients?: {
    role_ids: number[];
    user_ids: number[];
  };
  daily_summary?: InventoryAlertDailySummary;
};

/** Normalized recommendation row used by Stock Alerts / reorder UI. */
export type RestockRecommendationItem = {
  type: string;
  product_id: number;
  product_name: string;
  sku?: string | null;
  category: string;
  supplier: string;
  current_stock: number;
  daily_velocity: number;
  units_sold_30days: string;
  days_until_stockout: number;
  predicted_stockout_date: string;
  recommended_restock_quantity: number;
  already_requested?: number;
  priority: string;
  potential_revenue_loss: number;
  estimated_cost?: number | null;
  reason: string;
  status?: string | null;
  urgency?: string | null;
  reorder_point?: number | null;
  warehouse_id?: number | null;
  warehouse_name?: string | null;
  supplier_id?: number | null;
  unit_price?: number | null;
  supplier_contact?: string | null;
  supplier_phone?: string | null;
  supplier_lead_days?: number | null;
  image_url?: string | null;
};

export type ReorderRecommendationApiItem = {
  product_id: number;
  product_name: string;
  sku?: string | null;
  category?: string | null;
  image_url?: string | null;
  warehouse?: { id: number; name: string } | null;
  current_stock?: number;
  units_sold_30_days?: number;
  avg_daily_sales?: number;
  runs_out_in_days?: number;
  already_requested?: number;
  recommended_quantity?: number;
  supplier?: {
    id?: number;
    name?: string;
    contact_name?: string | null;
    phone?: string | null;
    delivery_days?: number | null;
  } | null;
  unit_cost?: number | null;
  estimated_cost?: number | null;
  status?: string | null;
  urgency?: string | null;
  reason?: string | null;
  reorder_point?: number | null;
};

export type ReorderRecommendationsResponse = {
  status?: string;
  code?: number;
  message?: string;
  data: {
    items: ReorderRecommendationApiItem[];
    pagination: {
      current_page: number;
      per_page: number;
      last_page: number;
      total: number;
    };
  };
};

/** @deprecated Legacy envelope; prefer ReorderRecommendationsResponse. */
export type RestockRecommendationsResponse = {
  status?: string;
  code?: number;
  message?: string;
  data: {
    items?: ReorderRecommendationApiItem[];
    recommendations?: RestockRecommendationItem[];
    alerts?: unknown[];
    summary?: unknown;
    pagination?: {
      current_page: number;
      per_page: number;
      last_page: number;
      total: number;
    };
  };
  timestamp?: string;
};

export type ReorderRequestParty = {
  id: number;
  name: string;
  contact_name?: string | null;
  phone?: string | null;
  delivery_days?: number | null;
};

export type ReorderRequestStatus = "open" | "received" | "cancelled" | string;

export type ReorderRequestListItem = {
  id: number;
  reference: string;
  status: ReorderRequestStatus;
  supplier: ReorderRequestParty | null;
  warehouse: { id: number; name: string } | null;
  needed_by?: string | null;
  expected_on?: string | null;
  note?: string | null;
  items_count?: number;
  total_units?: number;
  estimated_total?: number;
  created_by?: { id?: number; name?: string } | null;
  created_at?: string;
  closed_by?: { id?: number; name?: string } | null;
  closed_at?: string | null;
};

export type ReorderRequestLineItem = {
  id: number;
  product: {
    id: number;
    name: string;
    sku?: string | null;
    image_url?: string | null;
  };
  warehouse?: { id: number; name: string } | null;
  quantity: number;
  unit_cost?: number | null;
  line_total?: number | null;
};

export type ReorderRequestDetail = ReorderRequestListItem & {
  items: ReorderRequestLineItem[];
};

export type ReorderRequestsListResponse = {
  status?: string;
  code?: number;
  message?: string;
  data: {
    items: ReorderRequestListItem[];
    pagination: {
      current_page: number;
      per_page: number;
      last_page: number;
      total: number;
    };
  };
};

export type ReorderRequestDetailResponse = {
  status?: string;
  code?: number;
  message?: string;
  data: ReorderRequestDetail;
};

export type CreateReorderRequestBody = {
  items: Array<{
    product_id: number;
    warehouse_id: number;
    supplier_id: number;
    quantity: number;
  }>;
  needed_by?: string;
  note?: string;
};

export type CreateReorderRequestResponse = {
  status?: string;
  code?: number;
  message?: string;
  data: {
    requests: ReorderRequestDetail[];
    total_estimated?: number;
  };
};

export type UpdateReorderRequestStatusBody = {
  status: "received" | "cancelled";
};
