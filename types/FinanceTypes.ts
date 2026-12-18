/** Refund request / refund record – align with API when available */
export type RefundStatus =
  | "Approved"
  | "Processing"
  | "Rejected"
  | "pending"
  | "approved"
  | "rejected"
  | (string & {});

export type RefundFilter =
  | "all"
  | "waiting_for_approval"
  | "awaiting_processing"
  | "awaiting-approval"
  | "awaiting-processing"
  | "rejected"
  | "waiting"
  | "approved"
  | "paid";

export type RefundMetrics = {
  awaiting_approval: number;
  awaiting_processing: number;
  approved: number;
  paid: number;
  rejected: number;
  total: number;
  total_refunded: number;
  pending_count: number;
  approved_count: number;
  paid_count: number;
  rejected_count: number;
  requested_amount: number;
  requested_count: number;
  percent_of_sales: number;
  requested_sales_percentage: number;
  pending_amount: number;
  awaiting_approval_amount: number;
  paid_amount: number;
  paid_back_amount: number;
};

export type Refund = {
  id: number | string;
  refundId: number | string;
  orderId?: string;
  order_key?: string;
  customerName: string;
  customerEmail: string;
  amount: number;
  status: string;
  status_label?: string;
  reason?: string;
  requestedAt?: string;
  requested_by?: string;
  refund_method?: string;
  agreement_id?: number;
};

export type RefundDetail = {
  id: number | string;
  refund_id?: string;
  order_id?: number | string;
  order_number?: string;
  customer_name?: string;
  customer_email?: string;
  customer_phone?: string;
  amount: number;
  order_amount?: number;
  status: string;
  status_label?: string;
  reason?: string;
  description?: string;
  payment_method?: string;
  payment_reference?: string;
  gateway?: string;
  gateway_status?: string;
  gateway_refund_reference?: string;
  gateway_message?: string;
  is_processed?: boolean;
  created_at?: string;
  requested_at?: string;
  processed_at?: string;
  requested_by?: string;
};

/** Pagination for refunds list */
export type RefundPagination = {
  page: number;
  pageSize: number;
  totalCount: number;
  /** Optional: last_page for compatibility */
  last_page?: number;
};

/** Finance summary metrics */
export type FinanceSummary = {
  total_revenue: string;
  pending_refunds: number;
  total_transactions: number;
  average_order_value: number;
  percentage_change?: number;
  trend?: "up" | "down";
};

/** Revenue trend data point */
export type RevenueTrend = {
  label: string;
  value: number;
};

/** Payment method distribution */
export type PaymentDistribution = {
  method: string;
  amount: number;
  percentage?: number;
};

/** Transaction row from GET /api/admin/finance/transactions */
export type FinanceTransaction = {
  orderDate: string;
  transactionId: string;
  customerName: string;
  customerEmail: string;
  customerInitials?: string;
  amount: number;
  paymentMethod: string;
  orderStatus: string;
};

export type FinanceTransactionPagination = {
  page: number;
  pageSize: number;
  totalCount: number;
};

/** Transaction from finance overview */
export type Transaction = {
  id: number;
  transaction_id: string;
  user_id: number;
  amount: string;
  payment_method: string;
  status: string;
  reference: string;
  description: string;
  created_at: string;
  updated_at: string;
  user: {
    id: number;
    name: string;
    email: string;
    amount_spent: number;
    total_orders: number;
    avatar_url: string;
  };
};

/** Pagination link */
export type PaginationLink = {
  url: string | null;
  label: string;
  page: number | null;
  active: boolean;
};

/** Transaction pagination */
export type TransactionPagination = {
  current_page: number;
  first_page_url: string;
  from: number;
  last_page: number;
  last_page_url: string;
  links: PaginationLink[];
  next_page_url: string | null;
  path: string;
  per_page: number;
  prev_page_url: string | null;
  to: number;
  total: number;
};

/** Finance overview from API */
export type FinanceOverview = {
  summary: FinanceSummary;
  charts: {
    revenue_trend: RevenueTrend[];
    payment_distribution: PaymentDistribution[];
  };
  transactions: Transaction[];
  transactionPagination: TransactionPagination | null;
};

export type RefundDestinationCode = "original_card" | "wallet" | "manual";

export type RefundDestinationOption = {
  code: RefundDestinationCode;
  label?: string;
  description?: string;
  max_amount?: number;
  full_amount_only?: boolean;
};

export type RefundOrderItem = {
  id: number;
  name: string;
  amount: number;
  kind?: string;
  quantity?: number;
};

export type RefundOrderHit = {
  id: number;
  order_key: string;
  total: number;
  customer_name: string;
  payment_method?: string;
  payment_reference?: string;
  card_last4?: string;
  status?: string;
  payment_status?: string;
  paid_at?: string;
  ticket?: string;
  items?: RefundOrderItem[];
  refund_destinations?: RefundDestinationOption[];
  refund_note?: string;
};

export type RefundOrderDetail = {
  order_id: number;
  order_key: string;
  refundable_amount: number;
  max_amount?: number;
  customer_name?: string;
  customer_email?: string;
  customer_phone?: string;
  status?: string;
  payment_status?: string;
  payment_method?: string;
  payment_reference?: string;
  card_last4?: string;
  paid_at?: string;
  ticket?: string;
  existing_refunds: unknown[];
  items?: RefundOrderItem[];
  refund_destinations?: RefundDestinationOption[];
  refund_note?: string;
};

export type VendorSettlement = {
  id: number;
  vendor_id: number;
  vendor_name: string;
  amount: number;
  status: string;
  sales?: number;
  commission?: number;
  commission_rate?: number;
  refunds?: number;
  adjustments?: number;
  net?: number;
  reference?: string;
  reconciled?: string;
  bank_name?: string;
  account_number?: string;
  period?: string;
  transaction_at?: string;
  approved_by?: string;
  approved_role?: string;
  reconciliation?: string;
  failure_reason?: string;
  bank_response?: string;
  reversal_note?: string;
  orders_note?: string;
};

export type VendorSettlementMetrics = {
  total_settled: number;
  pending_amount: number;
  failed_count: number;
  on_hold_amount?: number;
};

export type FinanceVendor = {
  id: number;
  name: string;
  code?: string;
  bank_name: string;
  bank_code?: string;
  account_number: string;
  account_name?: string;
  account_verified: boolean;
  pending_amount?: number | null;
  validated_at?: string | null;
};

export type FinanceBank = {
  code: string;
  name: string;
};

export type PayLaterAgreement = {
  id: number;
  agreement_code: string;
  customer_name: string;
  total_amount: number;
  installment_count: number;
  status: string;
  order_key?: string;
  seller_name?: string;
  commission?: number;
  to_seller?: number;
  delivered_at?: string;
  paid_at?: string;
  invoice_amount?: number;
  status_label?: string;
  product_name?: string;
  order_amount?: number;
  invoice_commission?: number;
  invoice_to_seller?: number;
  commission_rate?: number;
  mismatch_note?: string;
  seller_message?: string;
};

export type PayLaterOverview = {
  total_agreements: number;
  active_agreements: number;
  default_rate: number;
  total_disbursed: number;
  due_amount: number;
  due_count: number;
  paid_amount: number;
  paid_seller_count: number;
  commission_kept: number;
  mismatch_count: number;
  mismatch_amount: number;
};

export type FinancePagination = {
  page: number;
  per_page: number;
  total: number;
};

export type FinanceState = {
  /** Refunds list */
  refunds: Refund[];
  refundPagination: RefundPagination | null;
  loadingRefunds: boolean;
  refundsError: string | null;
  refundMetrics: RefundMetrics | null;
  loadingRefundMetrics: boolean;
  selectedRefundDetail: RefundDetail | null;
  loadingRefundDetail: boolean;
  refundActionLoading: boolean;

  /** Finance overview data */
  overview: FinanceOverview | null;
  loadingOverview: boolean;
  overviewError: string | null;

  /** Finance transactions list */
  financeTransactions: FinanceTransaction[];
  financeTransactionPagination: FinanceTransactionPagination | null;
  loadingTransactions: boolean;
  transactionsError: string | null;
  exportingTransactions: boolean;

  refundOrders: RefundOrderHit[];
  refundOrderDetail: RefundOrderDetail | null;
  creatingRefund: boolean;
  exportingRefunds: boolean;

  settlements: VendorSettlement[];
  settlementMetrics: VendorSettlementMetrics | null;
  settlementPagination: FinancePagination | null;
  loadingSettlements: boolean;
  settlementActing: boolean;

  vendors: FinanceVendor[];
  banks: FinanceBank[];
  loadingVendors: boolean;

  payLaterAgreements: PayLaterAgreement[];
  payLaterOverview: PayLaterOverview | null;
  payLaterPagination: FinancePagination | null;
  loadingPayLater: boolean;
  payLaterActing: boolean;

  fetchRefunds: (
    page?: number,
    pageSize?: number,
    filter?: RefundFilter,
    search?: string
  ) => Promise<boolean>;
  fetchRefundMetrics: () => Promise<boolean>;
  fetchRefundDetail: (id: number | string) => Promise<RefundDetail | null>;
  approveRefund: (id: number | string, notes?: string) => Promise<boolean>;
  rejectRefund: (id: number | string, reason: string) => Promise<boolean>;
  markRefundProcessed: (id: number | string) => Promise<boolean>;
  processRefund: (id: number | string, channel?: string) => Promise<boolean>;
  createRefund: (payload: {
    order_id: number;
    amount: number;
    reason: string;
    refund_method?: string;
    refund_destination: RefundDestinationCode;
    order_item_ids?: number[];
    include_delivery_fee?: boolean;
  }) => Promise<boolean>;
  searchRefundOrders: (q: string) => Promise<RefundOrderHit[]>;
  fetchRefundOrder: (orderKey: string) => Promise<RefundOrderDetail | null>;
  exportRefunds: (params?: {
    status?: string;
    from?: string;
    to?: string;
    format?: string;
  }) => Promise<boolean>;
  updateRefundStatus: (
    id: number | string,
    status: string,
    notes?: string,
  ) => Promise<boolean>;
  fetchFinanceOverview: (
    filter?: "month" | "week" | "year"
  ) => Promise<boolean>;
  fetchTransactions: (page?: number, pageSize?: number) => Promise<boolean>;
  exportTransactions: () => Promise<boolean>;

  fetchSettlements: (extra?: {
    status?: string;
    vendor_id?: number;
    page?: number;
    search?: string;
  }) => Promise<boolean>;
  fetchSettlementMetrics: () => Promise<boolean>;
  createSettlement: (payload: {
    vendor_id: number;
    amount: number;
    notes?: string;
  }) => Promise<boolean>;
  approveSettlement: (id: number | string, notes?: string) => Promise<boolean>;
  rejectSettlement: (id: number | string, reason: string) => Promise<boolean>;
  retrySettlement: (id: number | string, notes?: string) => Promise<boolean>;
  processSettlement: (id: number | string, gateway?: string) => Promise<boolean>;
  reconcileSettlement: (
    id: number | string,
    payload: { reference: string; settled_amount: number },
  ) => Promise<boolean>;
  fetchVendors: (search?: string) => Promise<boolean>;
  fetchBanks: () => Promise<boolean>;
  validateVendorAccount: (
    vendorId: number | string,
    payload: { bank_code: string; account_number: string },
  ) => Promise<{ valid: boolean; account_name?: string } | null>;
  updateVendor: (
    vendorId: number | string,
    payload: { bank_code?: string; account_number?: string; account_name?: string },
  ) => Promise<boolean>;

  fetchPayLaterAgreements: (extra?: {
    status?: string;
    search?: string;
    page?: number;
  }) => Promise<boolean>;
  fetchPayLaterOverview: () => Promise<boolean>;
  resolvePayLaterInvoice: (
    id: number | string,
    payload: { invoice_id?: number; resolution: string; notes?: string },
  ) => Promise<boolean>;
  requestPayLaterPlanChange: (
    id: number | string,
    payload: { new_installment_count: number; reason: string },
  ) => Promise<boolean>;
};
