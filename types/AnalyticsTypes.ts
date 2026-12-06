/** Shared period presets for tab + single-export endpoints */
export type AnalyticsPeriod =
  | "past_7_days"
  | "past_30_days"
  | "past_month"
  | "this_month"
  | "last_quarter"
  | "this_year"
  | "custom";

/** Period presets for multi-report export estimate/create (docs differ from tab routes) */
export type AnalyticsExportPeriod =
  | "today"
  | "past_7_days"
  | "past_month"
  | "past_year"
  | "custom";

export type AnalyticsReportKey =
  | "sales"
  | "products"
  | "customers"
  | "delivery"
  | "vendors";

export type AnalyticsExportFormat = "csv" | "excel" | "pdf";

export type AnalyticsCommonFilters = {
  period?: AnalyticsPeriod;
  start_date?: string;
  end_date?: string;
  warehouse_id?: number | null;
};

export type AnalyticsWarehouseOption = {
  id: number;
  name: string;
};

export type AnalyticsNamedOption = {
  id: number;
  name: string;
};

export type AnalyticsFiltersMeta = {
  period?: string;
  start_date?: string;
  end_date?: string;
  period_label?: string;
  comparison_label?: string;
  vs_label?: string;
  header_subtitle?: string;
  warehouse_id?: number | null;
  warehouse_name?: string | null;
  warehouses?: AnalyticsWarehouseOption[];
  /** Vendor filter options from GET /admin/analytics/vendors */
  vendors?: AnalyticsNamedOption[];
  /** Category filter options from GET /admin/analytics/vendors */
  categories?: AnalyticsNamedOption[];
  sort_by?: string;
  slow_mover_days?: number;
  vendor_id?: number | null;
  category_id?: number | null;
};

export type AnalyticsCountKpi = {
  count: number;
  previous_count?: number;
  change_pct?: number;
  change_label?: string;
  subtitle?: string;
};

export type AnalyticsAmountKpi = {
  amount: number;
  formatted: string;
  previous_amount?: number;
  change_pct?: number;
  change_label?: string;
  subtitle?: string;
};

export type AnalyticsRateKpi = {
  rate_pct: number;
  formatted: string;
  previous_rate_pct?: number;
  delta_pts?: number;
  change_label?: string;
  subtitle?: string;
  target_pct?: number;
  refunded_orders_count?: number;
  count?: number;
};

export type AnalyticsMinutesKpi = {
  minutes: number;
  formatted: string;
  previous_minutes?: number;
  delta_minutes?: number;
  change_label?: string;
  subtitle?: string;
};

export type AnalyticsSecondsKpi = {
  seconds: number;
  formatted: string;
  subtitle?: string;
};

export type AnalyticsRatingKpi = {
  rating: number | null;
  reviews_count?: number;
  subtitle?: string;
};

/** GET /admin/analytics/sales */
export type SalesAnalyticsData = {
  filters: AnalyticsFiltersMeta;
  kpis: {
    revenue: AnalyticsAmountKpi;
    orders: AnalyticsCountKpi;
    average_order: AnalyticsAmountKpi;
    refund_rate: AnalyticsRateKpi;
  };
  revenue_by_day: {
    current_label?: string;
    previous_label?: string;
    series: Array<{
      day_index?: number;
      date: string;
      label: string;
      tooltip_date?: string;
      current_revenue: number;
      current_revenue_formatted?: string;
      current_orders?: number;
      previous_date?: string;
      previous_revenue?: number;
      previous_orders?: number;
    }>;
  };
  by_warehouse: Array<{
    warehouse_id: number;
    warehouse_name: string;
    revenue: number;
    revenue_formatted: string;
    orders_count: number;
    previous_revenue?: number;
    change_pct?: number;
    share_pct?: number;
  }>;
  order_sources: Array<{
    key: string;
    label: string;
    orders_count: number;
    share_pct: number;
  }>;
  revenue_by_category: Array<{
    category_id: number;
    category_name: string;
    orders_count: number;
    revenue: number;
    revenue_formatted: string;
    previous_revenue?: number;
    change_pct?: number;
    share_pct: number;
  }>;
};

/** GET /admin/analytics/products */
export type ProductsAnalyticsData = {
  filters: AnalyticsFiltersMeta;
  kpis: {
    units_sold: AnalyticsCountKpi;
    products_with_sale: {
      count: number;
      catalogue_total?: number;
      catalogue_pct?: number;
      label?: string;
      subtitle?: string;
    };
    out_of_stock_days: AnalyticsCountKpi & {
      out_of_stock_products_count?: number;
    };
    sell_through: AnalyticsRateKpi;
  };
  best_sellers: Array<{
    rank: number;
    product_id: number;
    name: string;
    category_name?: string | null;
    image_url?: string | null;
    units_sold: number;
    revenue: number;
    revenue_formatted: string;
    stock_on_hand?: number;
    stock_lasts_days?: number | null;
    stock_lasts_label?: string | null;
    stock_status?: string | null;
  }>;
  slow_movers: {
    window_days: number;
    subtitle?: string;
    items: Array<{
      product_id: number;
      name: string;
      image_url?: string | null;
      is_published?: boolean;
      stock_on_hand?: number;
      last_sold_at?: string | null;
      days_since_last_sale?: number | null;
      subtitle?: string;
    }>;
  };
};

/** GET /admin/analytics/customers */
export type CustomersAnalyticsData = {
  filters: AnalyticsFiltersMeta;
  kpis: {
    active_customers: AnalyticsCountKpi;
    new_customers: AnalyticsCountKpi;
    repeat_rate: AnalyticsRateKpi;
    visit_to_order: AnalyticsRateKpi;
  };
  new_and_returning: Array<{
    week_start: string;
    label: string;
    returning_count: number;
    new_count: number;
    total_count: number;
  }>;
  by_city: Array<{
    city: string;
    customers_count: number;
    share_pct?: number;
  }>;
  top_customers: Array<{
    customer_id: number;
    name: string;
    avatar?: string | null;
    city?: string | null;
    orders_count: number;
    spent: number;
    spent_formatted: string;
    last_order_at?: string | null;
    last_order_label?: string | null;
  }>;
};

/** GET /admin/analytics/delivery */
export type DeliveryAnalyticsData = {
  filters: AnalyticsFiltersMeta;
  kpis: {
    average_delivery: AnalyticsMinutesKpi;
    on_time: AnalyticsRateKpi;
    rider_accepts_in: AnalyticsSecondsKpi;
    failed_deliveries: AnalyticsRateKpi;
  };
  delivery_time_by_warehouse: Array<{
    warehouse_id: number;
    warehouse_name: string;
    deliveries_count?: number;
    total_minutes: number;
    total_label?: string;
    accept_minutes: number;
    pickup_minutes: number;
    ride_minutes: number;
    breakdown_label?: string;
  }>;
  riders: Array<{
    rider_id: number;
    name: string;
    avatar?: string | null;
    warehouse_name?: string | null;
    trips_count: number;
    on_time_pct: number;
    rating: number;
  }>;
};

/** GET /admin/analytics/vendors */
export type VendorsAnalyticsData = {
  filters: AnalyticsFiltersMeta;
  platform_targets: {
    fulfilment_pct: number;
    cancelled_pct: number;
    avg_time_minutes: number;
    returns_pct: number;
    in_stock_pct: number;
    legend?: string;
  };
  kpis: {
    vendor_sales: AnalyticsAmountKpi;
    fulfilment_rate: AnalyticsRateKpi;
    average_fulfilment_time: AnalyticsMinutesKpi;
    average_rating: AnalyticsRatingKpi;
  };
  vendors: Array<{
    vendor_id: number;
    name: string;
    category_name?: string | null;
    is_active?: boolean;
    status_label?: string | null;
    sales: number;
    sales_formatted: string;
    completed_count: number;
    fulfilled_pct: number;
    cancelled_pct: number;
    avg_time_minutes: number;
    avg_time_label?: string;
    rating: number | null;
    reviews_count?: number;
    returns_pct: number;
    complaints_count: number;
    in_stock_pct: number;
    below_target?: {
      fulfilled?: boolean;
      cancelled?: boolean;
      avg_time?: boolean;
      returns?: boolean;
      in_stock?: boolean;
    };
  }>;
};

export type AnalyticsExportEstimate = {
  reports: AnalyticsReportKey[];
  period: string;
  start_date?: string;
  end_date?: string;
  date_range_label?: string;
  estimated_rows?: number;
  estimated_rows_label?: string;
};

export type AnalyticsExportJob = {
  export_id: number;
  reports: AnalyticsReportKey[];
  period: string;
  start_date?: string;
  end_date?: string;
  warehouse_id?: number | null;
  format: AnalyticsExportFormat | string;
  status: string;
  progress_pct?: number;
  current_step_label?: string;
  estimated_rows?: number;
  file_name?: string;
  download_url?: string | null;
  email_recipients?: string[];
  emailed_at?: string | null;
  completed_at?: string | null;
  subtitle?: string;
  schedule?: {
    id: number;
    day_of_week?: string;
    send_time?: string;
    email_recipients?: string[];
    is_active?: boolean;
  } | null;
};

export type CreateAnalyticsExportBody = {
  reports: AnalyticsReportKey[];
  period: AnalyticsExportPeriod;
  start_date?: string;
  end_date?: string;
  warehouse_id?: number;
  format: AnalyticsExportFormat;
  schedule_weekly?: boolean;
  email_recipients?: string[];
};

export type AnalyticsTabId =
  | "sales"
  | "products"
  | "customers"
  | "delivery"
  | "vendors"
  | "pay_later";

export type AnalyticsState = {
  period: AnalyticsPeriod;
  startDate: string;
  endDate: string;
  warehouseId: number | null;

  sales: SalesAnalyticsData | null;
  products: ProductsAnalyticsData | null;
  customers: CustomersAnalyticsData | null;
  delivery: DeliveryAnalyticsData | null;
  vendors: VendorsAnalyticsData | null;

  loadingSales: boolean;
  loadingProducts: boolean;
  loadingCustomers: boolean;
  loadingDelivery: boolean;
  loadingVendors: boolean;

  salesError: string | null;
  productsError: string | null;
  customersError: string | null;
  deliveryError: string | null;
  vendorsError: string | null;

  productsSortBy: "revenue" | "units";
  slowMoverDays: number;
  vendorId: number | null;
  categoryId: number | null;

  exportEstimate: AnalyticsExportEstimate | null;
  loadingExportEstimate: boolean;
  creatingExport: boolean;
  exportJob: AnalyticsExportJob | null;
  loadingExportJob: boolean;
  exportingCsv: boolean;

  setPeriod: (period: AnalyticsPeriod) => void;
  setCustomRange: (start: string, end: string) => void;
  setWarehouseId: (id: number | null) => void;
  setProductsSortBy: (sort: "revenue" | "units") => void;
  setSlowMoverDays: (days: number) => void;
  setVendorFilters: (filters: {
    vendor_id?: number | null;
    category_id?: number | null;
  }) => void;

  fetchSales: () => Promise<boolean>;
  fetchProducts: () => Promise<boolean>;
  fetchCustomers: (limit?: number) => Promise<boolean>;
  fetchDelivery: (limit?: number) => Promise<boolean>;
  fetchVendors: () => Promise<boolean>;

  exportTabCsv: (
    report: AnalyticsReportKey,
    extra?: Record<string, string | number>,
  ) => Promise<boolean>;

  fetchExportEstimate: (params: {
    reports: AnalyticsReportKey[];
    period: AnalyticsExportPeriod;
    start_date?: string;
    end_date?: string;
    warehouse_id?: number | null;
  }) => Promise<boolean>;

  createExport: (
    body: CreateAnalyticsExportBody,
  ) => Promise<AnalyticsExportJob | null>;

  fetchExportStatus: (exportId: number) => Promise<AnalyticsExportJob | null>;

  downloadExport: (exportId: number, fileName?: string) => Promise<boolean>;
};
