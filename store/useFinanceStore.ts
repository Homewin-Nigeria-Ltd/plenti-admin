import api from "@/lib/api";
import {
  FINANCE_API,
  financePayLaterPlanChangePath,
  financePayLaterResolveInvoicePath,
  financeRefundApprovePath,
  financeRefundOrderPath,
  financeRefundPath,
  financeRefundProcessPath,
  financeRefundRejectPath,
  financeRefundStatusPath,
  financeSettlementApprovePath,
  financeSettlementProcessPath,
  financeSettlementReconcilePath,
  financeSettlementRejectPath,
  financeSettlementRetryPath,
  financeVendorPath,
  financeVendorValidatePath,
} from "@/data/finance";
import type {
  FinanceBank,
  FinanceState,
  FinanceOverview,
  FinanceTransaction,
  FinanceTransactionPagination,
  FinanceVendor,
  PayLaterAgreement,
  PaymentDistribution,
  Refund,
  RefundDetail,
  RefundFilter,
  RefundMetrics,
  RefundOrderDetail,
  RefundOrderHit,
  RefundPagination,
  RevenueTrend,
  VendorSettlement,
} from "@/types/FinanceTypes";
import { toast } from "sonner";
import { create } from "zustand";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function getApiErrorMessage(err: unknown): string | null {
  if (!isRecord(err)) return null;
  const response = (err as { response?: unknown }).response;
  if (!isRecord(response)) return null;
  const data = (response as { data?: unknown }).data;
  if (!isRecord(data)) return null;
  const message = data.message;
  return typeof message === "string" ? message : null;
}

function toNumber(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

function mapRevenueTrend(raw: unknown): RevenueTrend[] {
  if (Array.isArray(raw)) {
    return raw
      .map((item) => {
        if (!isRecord(item)) return null;
        const label = typeof item.label === "string" ? item.label : "";
        if (!label) return null;
        return { label, value: toNumber(item.value) };
      })
      .filter((item): item is RevenueTrend => item !== null);
  }

  if (isRecord(raw) && Array.isArray(raw.labels) && Array.isArray(raw.values)) {
    const labels = raw.labels;
    const values = raw.values;
    return labels.map((label, index) => ({
      label: String(label ?? ""),
      value: toNumber(values[index]),
    }));
  }

  return [];
}

function mapPaymentDistribution(raw: unknown): PaymentDistribution[] {
  if (!Array.isArray(raw)) return [];
  const items: PaymentDistribution[] = [];
  for (const item of raw) {
    if (!isRecord(item)) continue;
    const method =
      typeof item.method === "string"
        ? item.method
        : typeof item.payment_method === "string"
          ? item.payment_method
          : "";
    if (!method) continue;
    const mapped: PaymentDistribution = {
      method,
      amount: toNumber(item.amount ?? item.total),
    };
    if (typeof item.percentage === "number" && Number.isFinite(item.percentage)) {
      mapped.percentage = item.percentage;
    }
    items.push(mapped);
  }
  return items;
}

function mapRefund(raw: unknown): Refund | null {
  if (!isRecord(raw)) return null;
  if (raw.id == null) return null;
  const displayId = raw.refundId ?? raw.refund_id ?? raw.id;
  const orderKey =
    raw.order_key != null
      ? String(raw.order_key)
      : raw.orderId != null
        ? String(raw.orderId)
        : raw.order_number != null
          ? String(raw.order_number)
          : raw.order_id != null
            ? String(raw.order_id)
            : "";
  return {
    id: raw.id as number | string,
    refundId: displayId as number | string,
    orderId: orderKey || undefined,
    order_key: orderKey || undefined,
    customerName:
      typeof raw.customerName === "string"
        ? raw.customerName
        : typeof raw.customer_name === "string"
          ? raw.customer_name
          : "",
    customerEmail:
      typeof raw.customerEmail === "string"
        ? raw.customerEmail
        : typeof raw.customer_email === "string"
          ? raw.customer_email
          : "",
    amount: Number(raw.amount) || 0,
    status:
      typeof raw.backend_status === "string"
        ? raw.backend_status
        : typeof raw.status === "string"
          ? raw.status
          : "",
    reason:
      typeof raw.reason === "string"
        ? raw.reason
        : typeof raw.orderStatus === "string"
          ? raw.orderStatus
          : undefined,
    requestedAt:
      typeof raw.requestedAt === "string"
        ? raw.requestedAt
        : typeof raw.refundDate === "string"
          ? raw.refundDate
          : typeof raw.created_at === "string"
            ? raw.created_at
            : undefined,
    requested_by: str(raw.requested_by || raw.requestedBy || raw.created_by_name) || undefined,
    refund_method: str(raw.refund_method || raw.channel) || undefined,
    agreement_id:
      raw.agreement_id == null && raw.pay_later_agreement_id == null
        ? undefined
        : num(raw.agreement_id ?? raw.pay_later_agreement_id),
  };
}

function mapSettlement(raw: unknown): VendorSettlement | null {
  if (!isRecord(raw) || raw.id == null) return null;
  const amount = num(raw.amount ?? raw.net ?? raw.net_amount);
  return {
    id: num(raw.id),
    vendor_id: num(raw.vendor_id),
    vendor_name: str(raw.vendor_name ?? raw.name, "-"),
    amount,
    status: str(raw.status),
    sales: raw.sales == null ? undefined : num(raw.sales),
    commission: raw.commission == null ? undefined : num(raw.commission),
    refunds: raw.refunds == null ? undefined : num(raw.refunds),
    net: raw.net == null && raw.net_amount == null ? amount : num(raw.net ?? raw.net_amount),
    reference: str(raw.reference) || undefined,
    reconciled: str(raw.reconciled ?? raw.reconciled_at) || undefined,
    bank_name: str(raw.bank_name) || undefined,
    account_number: str(raw.account_number) || undefined,
  };
}

function mapVendor(raw: unknown): FinanceVendor | null {
  if (!isRecord(raw) || raw.id == null) return null;
  return {
    id: num(raw.id),
    name: str(raw.name),
    bank_name: str(raw.bank_name),
    bank_code: str(raw.bank_code) || undefined,
    account_number: str(raw.account_number),
    account_name: str(raw.account_name) || undefined,
    account_verified: Boolean(raw.account_verified),
  };
}

function mapAgreement(raw: unknown): PayLaterAgreement | null {
  if (!isRecord(raw) || raw.id == null) return null;
  return {
    id: num(raw.id),
    agreement_code: str(raw.agreement_code, `BNPL-${raw.id}`),
    customer_name: str(raw.customer_name, "-"),
    total_amount: num(raw.total_amount ?? raw.amount),
    installment_count: num(raw.installment_count),
    status: str(raw.status),
    order_key: str(raw.order_key ?? raw.order_id) || undefined,
    seller_name: str(raw.seller_name ?? raw.vendor_name) || undefined,
    commission: raw.commission == null ? undefined : num(raw.commission),
    to_seller: raw.to_seller == null ? undefined : num(raw.to_seller),
    delivered_at: str(raw.delivered_at ?? raw.delivered_on) || undefined,
  };
}

function asString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() !== "" ? value : undefined;
}

function mapOrderItems(raw: unknown): RefundOrderDetail["items"] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(isRecord).map((item, index) => ({
    id: item.id == null ? -(index + 1) : num(item.id, index + 1),
    name: str(item.name ?? item.product_name, item.type === "delivery_fee" ? "Delivery fee" : "Item"),
    amount: num(item.amount ?? item.unit_price ?? item.price),
    kind: str(item.type ?? item.kind) || undefined,
    quantity: item.quantity == null ? undefined : num(item.quantity, 1),
  }));
}

function mapRefundOrder(raw: unknown): RefundOrderDetail | null {
  const order = isRecord(raw)
    ? isRecord(raw.order)
      ? raw.order
      : Array.isArray(raw.orders) && isRecord(raw.orders[0])
        ? raw.orders[0]
        : raw
    : null;
  if (!order || (order.id == null && order.order_id == null)) return null;
  const customer = isRecord(order.customer) ? order.customer : null;
  const orderId = num(order.order_id ?? order.id);
  const orderKey = str(
    order.order_number ?? order.order_key ?? order.order_id ?? order.id,
    String(order.id ?? ""),
  );
  const ticket = str(order.ticket ?? order.ticket_number ?? order.ticket_id);
  return {
    order_id: orderId,
    order_key: orderKey,
    refundable_amount: num(
      order.refundable_amount ?? order.paid_amount ?? order.total ?? order.amount,
    ),
    customer_name: str(customer?.name ?? order.customer_name) || undefined,
    status: str(order.order_status ?? order.status) || undefined,
    payment_method: str(order.payment_method) || undefined,
    payment_reference: str(order.payment_reference) || undefined,
    card_last4: str(order.card_last4 ?? order.last4) || undefined,
    paid_at: str(order.paid_at) || undefined,
    ticket: ticket || `TCK-${String(orderId).padStart(4, "0")}`,
    existing_refunds: Array.isArray(order.existing_refunds) ? order.existing_refunds : [],
    items: mapOrderItems(order.items),
  };
}

function isOk(data: { success?: boolean; status?: string } | undefined): boolean {
  if (!data) return false;
  if (data.success === true) return true;
  if (data.status === "success") return true;
  return false;
}

function asList(raw: unknown): unknown[] {
  if (Array.isArray(raw)) return raw;
  if (isRecord(raw) && Array.isArray(raw.data)) return raw.data;
  if (isRecord(raw) && Array.isArray(raw.items)) return raw.items;
  if (isRecord(raw) && Array.isArray(raw.refunds)) return raw.refunds;
  if (isRecord(raw) && Array.isArray(raw.settlements)) return raw.settlements;
  if (isRecord(raw) && Array.isArray(raw.agreements)) return raw.agreements;
  if (isRecord(raw) && Array.isArray(raw.vendors)) return raw.vendors;
  if (isRecord(raw) && Array.isArray(raw.orders)) return raw.orders;
  return [];
}

function unwrapPayload(data: unknown): unknown {
  if (!isRecord(data)) return data;
  return data.data ?? data;
}

function num(value: unknown, fallback = 0): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function str(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function refundStatusParam(filter?: RefundFilter): string | undefined {
  if (!filter || filter === "all") return undefined;
  if (filter === "waiting" || filter === "awaiting-approval") return "pending_approval";
  if (filter === "awaiting-processing") return "approved";
  if (filter === "approved") return "approved";
  if (filter === "paid") return "processed";
  if (filter === "rejected") return "rejected";
  return filter;
}

async function openDownload(url: string, filename: string) {
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

function mapRefundDetail(raw: unknown): RefundDetail | null {
  if (!isRecord(raw)) return null;

  const refund = isRecord(raw.refund) ? raw.refund : raw;
  const customer = isRecord(raw.customer_info) ? raw.customer_info : null;
  const orderDetails = isRecord(raw.order_details) ? raw.order_details : null;
  const user = isRecord(refund.user) ? refund.user : null;
  const order = isRecord(refund.order) ? refund.order : null;

  if (refund.id == null) return null;

  return {
    id: refund.id as number | string,
    refund_id: asString(refund.refund_id) ?? asString(refund.refundId),
    order_id:
      typeof refund.order_id === "number" || typeof refund.order_id === "string"
        ? refund.order_id
        : typeof order?.id === "number" || typeof order?.id === "string"
          ? order.id
          : undefined,
    order_number:
      asString(orderDetails?.order_id) ?? asString(order?.order_number),
    customer_name: asString(customer?.name) ?? asString(user?.name),
    customer_email: asString(customer?.email) ?? asString(user?.email),
    customer_phone: asString(customer?.phone) ?? asString(user?.phone),
    amount: toNumber(
      orderDetails?.refund_amount ?? refund.amount ?? orderDetails?.amount
    ),
    status: asString(refund.status) ?? "",
    reason: asString(refund.reason),
    description: asString(refund.description),
    payment_method: asString(orderDetails?.payment_method),
    gateway: asString(orderDetails?.gateway),
    created_at:
      asString(refund.requested_at) ?? asString(refund.created_at),
  };
}

export const useFinanceStore = create<FinanceState>((set, get) => ({
  refunds: [],
  refundPagination: null,
  loadingRefunds: false,
  refundsError: null,
  refundMetrics: null,
  loadingRefundMetrics: false,
  selectedRefundDetail: null,
  loadingRefundDetail: false,
  refundActionLoading: false,

  overview: null,
  loadingOverview: false,
  overviewError: null,

  financeTransactions: [],
  financeTransactionPagination: null,
  loadingTransactions: false,
  transactionsError: null,
  exportingTransactions: false,

  refundOrders: [],
  refundOrderDetail: null,
  creatingRefund: false,
  exportingRefunds: false,

  settlements: [],
  settlementMetrics: null,
  settlementPagination: null,
  loadingSettlements: false,
  settlementActing: false,

  vendors: [],
  banks: [],
  loadingVendors: false,

  payLaterAgreements: [],
  payLaterOverview: null,
  payLaterPagination: null,
  loadingPayLater: false,
  payLaterActing: false,

  fetchRefunds: async (
    page = 1,
    pageSize = 10,
    filter: RefundFilter = "all",
    search = ""
  ) => {
    set({ loadingRefunds: true, refundsError: null });
    try {
      const params: Record<string, string | number> = {
        page,
        per_page: pageSize,
      };
      if (search.trim()) params.search = search.trim();
      const status = refundStatusParam(filter);
      if (status) params.status = status;

      const { data } = await api.get<Record<string, unknown>>(FINANCE_API.refunds, {
        params,
      });

      const payload = unwrapPayload(data);
      const refunds = asList(payload)
        .map(mapRefund)
        .filter((item): item is Refund => item !== null);
      const meta = isRecord(payload) ? payload : {};
      const pagination = isRecord(meta.pagination)
        ? meta.pagination
        : isRecord(meta.meta)
          ? meta.meta
          : meta;
      const refundPagination: RefundPagination | null = {
        page: num(pagination.page ?? pagination.current_page, page),
        pageSize: num(pagination.pageSize ?? pagination.per_page, pageSize),
        totalCount: num(pagination.totalCount ?? pagination.total, refunds.length),
      };

      set({ refunds, refundPagination });
      return true;
    } catch (error: unknown) {
      const message = getApiErrorMessage(error) ?? "Failed to fetch refunds";
      console.error("Error fetching refunds =>", error);
      set({ refundsError: message, refunds: [], refundPagination: null });
      return false;
    } finally {
      set({ loadingRefunds: false });
    }
  },

  fetchRefundMetrics: async () => {
    set({ loadingRefundMetrics: true });
    try {
      const { data } = await api.get<Record<string, unknown>>(FINANCE_API.refundsMetrics, {
        params: { period: "month" },
      });
      const payload = isRecord(unwrapPayload(data))
        ? (unwrapPayload(data) as Record<string, unknown>)
        : {};
      const pending = num(payload.pending_count ?? payload.awaiting_approval);
      const approved = num(payload.approved_count ?? payload.approved);
      const rejected = num(payload.rejected_count ?? payload.rejected);
      const refundMetrics: RefundMetrics = {
        awaiting_approval: pending,
        awaiting_processing: num(payload.awaiting_processing),
        approved,
        rejected,
        total: num(payload.total, pending + approved + rejected),
        total_refunded: num(payload.total_refunded),
        pending_count: pending,
        approved_count: approved,
        rejected_count: rejected,
      };
      set({ refundMetrics });
      return true;
    } catch (error: unknown) {
      console.error("Error fetching refund metrics =>", error);
      set({ refundMetrics: null });
      return false;
    } finally {
      set({ loadingRefundMetrics: false });
    }
  },

  fetchRefundDetail: async (id) => {
    set({ loadingRefundDetail: true, selectedRefundDetail: null });
    try {
      const { data } = await api.get<{
        status?: string;
        data?: unknown;
      }>(financeRefundPath(id));
      const detail = mapRefundDetail(data?.data);
      set({ selectedRefundDetail: detail });
      return detail;
    } catch (error: unknown) {
      console.error(
        "Error fetching refund detail =>",
        getApiErrorMessage(error) ?? "Failed to fetch refund detail"
      );
      set({ selectedRefundDetail: null });
      return null;
    } finally {
      set({ loadingRefundDetail: false });
    }
  },

  approveRefund: async (id, notes) => {
    set({ refundActionLoading: true });
    try {
      const { data } = await api.post<{
        status?: string;
        success?: boolean;
        message?: string;
      }>(financeRefundApprovePath(id), { notes: notes ?? "" });
      if (!isOk(data) && data?.message) toast.error(data.message);
      else toast.success(data?.message ?? "Refund approved.");
      return isOk(data) || !data?.status;
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error) ?? "Failed to approve refund");
      return false;
    } finally {
      set({ refundActionLoading: false });
    }
  },

  rejectRefund: async (id, reason) => {
    set({ refundActionLoading: true });
    try {
      const { data } = await api.post<{
        status?: string;
        success?: boolean;
        message?: string;
      }>(financeRefundRejectPath(id), { reason });
      if (!isOk(data) && data?.message) toast.error(data.message);
      else toast.success(data?.message ?? "Refund rejected.");
      return isOk(data) || !data?.status;
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error) ?? "Failed to reject refund");
      return false;
    } finally {
      set({ refundActionLoading: false });
    }
  },

  markRefundProcessed: async (id) => {
    set({ refundActionLoading: true });
    try {
      const { data } = await api.post<{
        status?: string;
        success?: boolean;
        message?: string;
      }>(financeRefundProcessPath(id), { channel: "wallet" });
      return isOk(data) || !data?.status;
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error) ?? "Failed to process refund");
      return false;
    } finally {
      set({ refundActionLoading: false });
    }
  },

  processRefund: async (id, channel = "wallet") => {
    set({ refundActionLoading: true });
    try {
      const { data } = await api.post<{
        status?: string;
        success?: boolean;
        message?: string;
      }>(financeRefundProcessPath(id), { channel });
      if (!isOk(data) && data?.message) toast.error(data.message);
      else toast.success(data?.message ?? "Refund processed.");
      return isOk(data) || !data?.status;
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error) ?? "Failed to process refund");
      return false;
    } finally {
      set({ refundActionLoading: false });
    }
  },

  createRefund: async (payload) => {
    set({ creatingRefund: true });
    try {
      const { data } = await api.post<{
        status?: string;
        success?: boolean;
        message?: string;
      }>(FINANCE_API.refunds, payload);
      if (!isOk(data) && data?.message) {
        toast.error(data.message);
        return false;
      }
      toast.success(data?.message ?? "Refund request created.");
      await get().fetchRefunds();
      await get().fetchRefundMetrics();
      return true;
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error) ?? "Failed to create refund");
      return false;
    } finally {
      set({ creatingRefund: false });
    }
  },

  searchRefundOrders: async (q) => {
    try {
      const term = q.trim();
      const { data } = await api.get<Record<string, unknown>>(FINANCE_API.refundsOrders, {
        params: {
          search: term,
          q: term,
          order_key: term,
        },
      });
      const hits = asList(unwrapPayload(data))
        .map((item) => {
          const mapped = mapRefundOrder(item);
          if (!mapped) return null;
          const hit: RefundOrderHit = {
            id: mapped.order_id,
            order_key: mapped.order_key,
            total: mapped.refundable_amount,
            customer_name: mapped.customer_name || "-",
            payment_method: mapped.payment_method,
            payment_reference: mapped.payment_reference,
            card_last4: mapped.card_last4,
            status: mapped.status,
            paid_at: mapped.paid_at,
            ticket: mapped.ticket,
            items: mapped.items,
          };
          return hit;
        })
        .filter((item): item is RefundOrderHit => item != null);
      set({ refundOrders: hits });
      return hits;
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error) ?? "Failed to search orders");
      set({ refundOrders: [] });
      return [];
    }
  },

  fetchRefundOrder: async (orderKey) => {
    try {
      const { data } = await api.get<Record<string, unknown>>(
        financeRefundOrderPath(orderKey),
      );
      const raw = unwrapPayload(data);
      const detail = mapRefundOrder(raw);
      set({ refundOrderDetail: detail });
      return detail;
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error) ?? "Failed to load order");
      set({ refundOrderDetail: null });
      return null;
    }
  },

  exportRefunds: async (params) => {
    set({ exportingRefunds: true });
    try {
      const { data } = await api.get<Record<string, unknown>>(FINANCE_API.refundsExport, {
        params: {
          format: params?.format ?? "csv",
          ...(params?.status ? { status: params.status } : {}),
          ...(params?.from ? { from: params.from } : {}),
          ...(params?.to ? { to: params.to } : {}),
        },
      });
      const inner = isRecord(data?.data) ? data.data : {};
      const url = str(data.download_url ?? inner.download_url);
      if (url) {
        await openDownload(url, "refunds.csv");
        return true;
      }
      toast.error("Export link was not returned");
      return false;
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error) ?? "Failed to export refunds");
      return false;
    } finally {
      set({ exportingRefunds: false });
    }
  },

  updateRefundStatus: async (id, status, notes) => {
    set({ refundActionLoading: true });
    try {
      const { data } = await api.patch<{
        status?: string;
        success?: boolean;
        message?: string;
      }>(financeRefundStatusPath(id), { status, notes });
      if (!isOk(data) && data?.message) toast.error(data.message);
      else toast.success(data?.message ?? "Refund status updated.");
      return isOk(data) || !data?.status;
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error) ?? "Failed to update refund");
      return false;
    } finally {
      set({ refundActionLoading: false });
    }
  },

  fetchFinanceOverview: async (filter: "month" | "week" | "year" = "month") => {
    set({ loadingOverview: true, overviewError: null });
    try {
      const { data } = await api.get<{
        status?: string;
        data?: Record<string, unknown>;
      }>("/api/admin/revenue-stats", {
        params: { filter },
      });

      if (data?.status !== "success" || !data?.data) {
        set({ overview: null });
        return false;
      }

      const apiData = data.data;

      const overview: FinanceOverview = {
        summary: {
          total_revenue: String(toNumber(apiData.total_revenue)),
          pending_refunds: toNumber(apiData.pending_refunds),
          total_transactions: toNumber(apiData.total_transactions),
          average_order_value: toNumber(apiData.average_order_value),
          percentage_change:
            typeof apiData.percentage_change === "number"
              ? apiData.percentage_change
              : undefined,
          trend:
            apiData.trend === "up"
              ? "up"
              : apiData.trend === "down"
              ? "down"
              : undefined,
        },
        charts: {
          revenue_trend: mapRevenueTrend(apiData.chart_data),
          payment_distribution: mapPaymentDistribution(
            apiData.payment_distribution
          ),
        },
        transactions: [],
        transactionPagination: null,
      };

      set({ overview });
      return true;
    } catch (error: unknown) {
      const message =
        getApiErrorMessage(error) ?? "Failed to fetch finance overview";
      console.error("Error fetching finance overview =>", error);
      set({ overviewError: message, overview: null });
      return false;
    } finally {
      set({ loadingOverview: false });
    }
  },

  fetchTransactions: async (page = 1, pageSize = 10) => {
    set({ loadingTransactions: true, transactionsError: null });
    try {
      const { data } = await api.get<{
        status?: string;
        data?: {
          transactions?: FinanceTransaction[];
          page?: number;
          pageSize?: number;
          totalCount?: number;
        };
      }>("/api/admin/finance/transactions", {
        params: { page, size: pageSize },
      });

      const payload = data?.data;
      const financeTransactions = Array.isArray(payload?.transactions)
        ? payload.transactions
        : [];
      const financeTransactionPagination: FinanceTransactionPagination | null =
        payload != null
          ? {
              page: payload.page ?? page,
              pageSize: payload.pageSize ?? pageSize,
              totalCount: payload.totalCount ?? 0,
            }
          : null;

      set({ financeTransactions, financeTransactionPagination });
      return true;
    } catch (error: unknown) {
      const message =
        getApiErrorMessage(error) ?? "Failed to fetch transactions";
      console.error("Error fetching transactions =>", error);
      set({
        transactionsError: message,
        financeTransactions: [],
        financeTransactionPagination: null,
      });
      return false;
    } finally {
      set({ loadingTransactions: false });
    }
  },

  exportTransactions: async () => {
    set({ exportingTransactions: true });
    try {
      const response = await api.get("/api/admin/finance/transactions/export", {
        responseType: "blob",
        headers: { Accept: "text/csv, application/octet-stream, */*" },
      });

      const blob =
        response.data instanceof Blob
          ? response.data
          : new Blob([response.data], { type: "text/csv" });

      if (blob.type.includes("application/json")) {
        const text = await blob.text();
        try {
          const parsed = JSON.parse(text) as { message?: string };
          console.error("Error exporting transactions =>", parsed);
        } catch {
          console.error("Error exporting transactions =>", text);
        }
        return false;
      }

      const disposition = response.headers["content-disposition"];
      const filename = filenameFromDisposition(disposition);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      return true;
    } catch (error: unknown) {
      console.error("Error exporting transactions =>", error);
      return false;
    } finally {
      set({ exportingTransactions: false });
    }
  },

  fetchSettlements: async (extra) => {
    set({ loadingSettlements: true });
    try {
      const params: Record<string, string | number> = {
        page: extra?.page ?? 1,
        per_page: 20,
      };
      if (extra?.status) params.status = extra.status;
      if (extra?.vendor_id) params.vendor_id = extra.vendor_id;
      const { data } = await api.get<Record<string, unknown>>(
        FINANCE_API.vendorSettlements,
        { params },
      );
      const payload = unwrapPayload(data);
      const settlements = asList(payload)
        .map(mapSettlement)
        .filter((item): item is VendorSettlement => item != null);
      const meta = isRecord(payload) ? payload : {};
      const pagination = isRecord(meta.pagination) ? meta.pagination : meta;
      set({
        settlements,
        settlementPagination: {
          page: num(pagination.page ?? pagination.current_page, extra?.page ?? 1),
          per_page: num(pagination.per_page, 20),
          total: num(pagination.total, settlements.length),
        },
      });
      return true;
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error) ?? "Failed to fetch settlements");
      set({ settlements: [], settlementPagination: null });
      return false;
    } finally {
      set({ loadingSettlements: false });
    }
  },

  fetchSettlementMetrics: async () => {
    try {
      const { data } = await api.get<Record<string, unknown>>(
        FINANCE_API.vendorSettlementMetrics,
        { params: { period: "month" } },
      );
      const payload = isRecord(unwrapPayload(data))
        ? (unwrapPayload(data) as Record<string, unknown>)
        : {};
      set({
        settlementMetrics: {
          total_settled: num(payload.total_settled),
          pending_amount: num(payload.pending_amount),
          failed_count: num(payload.failed_count),
          on_hold_amount: payload.on_hold_amount == null ? undefined : num(payload.on_hold_amount),
        },
      });
      return true;
    } catch {
      set({ settlementMetrics: null });
      return false;
    }
  },

  createSettlement: async (payload) => {
    set({ settlementActing: true });
    try {
      const { data } = await api.post<{
        status?: string;
        success?: boolean;
        message?: string;
      }>(FINANCE_API.vendorSettlements, payload);
      if (!isOk(data) && data?.message) {
        toast.error(data.message);
        return false;
      }
      toast.success(data?.message ?? "Settlement requested.");
      await get().fetchSettlements();
      await get().fetchSettlementMetrics();
      return true;
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error) ?? "Failed to request settlement");
      return false;
    } finally {
      set({ settlementActing: false });
    }
  },

  approveSettlement: async (id, notes) => {
    set({ settlementActing: true });
    try {
      const { data } = await api.post<{
        status?: string;
        success?: boolean;
        message?: string;
      }>(financeSettlementApprovePath(id), { notes: notes ?? "" });
      toast.success(data?.message ?? "Settlement approved.");
      await get().fetchSettlements();
      return isOk(data) || !data?.status;
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error) ?? "Failed to approve settlement");
      return false;
    } finally {
      set({ settlementActing: false });
    }
  },

  rejectSettlement: async (id, reason) => {
    set({ settlementActing: true });
    try {
      const { data } = await api.post<{
        status?: string;
        success?: boolean;
        message?: string;
      }>(financeSettlementRejectPath(id), { reason });
      toast.success(data?.message ?? "Settlement rejected.");
      await get().fetchSettlements();
      return isOk(data) || !data?.status;
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error) ?? "Failed to reject settlement");
      return false;
    } finally {
      set({ settlementActing: false });
    }
  },

  retrySettlement: async (id, notes) => {
    set({ settlementActing: true });
    try {
      const { data } = await api.post<{
        status?: string;
        success?: boolean;
        message?: string;
      }>(financeSettlementRetryPath(id), { notes: notes ?? "" });
      toast.success(data?.message ?? "Settlement retry queued.");
      await get().fetchSettlements();
      return isOk(data) || !data?.status;
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error) ?? "Failed to retry settlement");
      return false;
    } finally {
      set({ settlementActing: false });
    }
  },

  processSettlement: async (id, gateway = "monnify") => {
    set({ settlementActing: true });
    try {
      const { data } = await api.post<{
        status?: string;
        success?: boolean;
        message?: string;
      }>(financeSettlementProcessPath(id), { gateway });
      toast.success(data?.message ?? "Settlement processing initiated.");
      await get().fetchSettlements();
      return isOk(data) || !data?.status;
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error) ?? "Failed to process settlement");
      return false;
    } finally {
      set({ settlementActing: false });
    }
  },

  reconcileSettlement: async (id, payload) => {
    set({ settlementActing: true });
    try {
      const { data } = await api.post<{
        status?: string;
        success?: boolean;
        message?: string;
      }>(financeSettlementReconcilePath(id), payload);
      toast.success(data?.message ?? "Settlement reconciled.");
      await get().fetchSettlements();
      return isOk(data) || !data?.status;
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error) ?? "Failed to reconcile settlement");
      return false;
    } finally {
      set({ settlementActing: false });
    }
  },

  fetchVendors: async (search) => {
    set({ loadingVendors: true });
    try {
      const { data } = await api.get<Record<string, unknown>>(FINANCE_API.vendors, {
        params: search?.trim() ? { search: search.trim() } : undefined,
      });
      const vendors = asList(unwrapPayload(data))
        .map(mapVendor)
        .filter((item): item is FinanceVendor => item != null);
      set({ vendors });
      return true;
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error) ?? "Failed to fetch vendors");
      set({ vendors: [] });
      return false;
    } finally {
      set({ loadingVendors: false });
    }
  },

  fetchBanks: async () => {
    try {
      const { data } = await api.get<Record<string, unknown>>(FINANCE_API.vendorBanks);
      const banks: FinanceBank[] = asList(unwrapPayload(data))
        .filter(isRecord)
        .map((item) => ({
          code: str(item.code ?? item.bank_code),
          name: str(item.name ?? item.bank_name),
        }))
        .filter((item) => item.code || item.name);
      set({ banks });
      return true;
    } catch {
      set({ banks: [] });
      return false;
    }
  },

  validateVendorAccount: async (vendorId, payload) => {
    try {
      const { data } = await api.post<Record<string, unknown>>(
        financeVendorValidatePath(vendorId),
        payload,
      );
      const inner = isRecord(unwrapPayload(data))
        ? (unwrapPayload(data) as Record<string, unknown>)
        : {};
      const valid = Boolean(inner.valid ?? inner.account_verified ?? true);
      const account_name = str(inner.account_name) || undefined;
      toast.success(str(data.message, "Account validated successfully."));
      return { valid, account_name };
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error) ?? "Failed to validate account");
      return null;
    }
  },

  updateVendor: async (vendorId, payload) => {
    try {
      const { data } = await api.patch<{
        status?: string;
        success?: boolean;
        message?: string;
      }>(financeVendorPath(vendorId), payload);
      toast.success(data?.message ?? "Vendor updated.");
      await get().fetchVendors();
      return isOk(data) || !data?.status;
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error) ?? "Failed to update vendor");
      return false;
    }
  },

  fetchPayLaterAgreements: async (extra) => {
    set({ loadingPayLater: true });
    try {
      const params: Record<string, string | number> = {
        page: extra?.page ?? 1,
        per_page: 20,
      };
      if (extra?.status) params.status = extra.status;
      if (extra?.search?.trim()) params.search = extra.search.trim();
      const { data } = await api.get<Record<string, unknown>>(
        FINANCE_API.payLaterAgreements,
        { params },
      );
      const payload = unwrapPayload(data);
      const payLaterAgreements = asList(payload)
        .map(mapAgreement)
        .filter((item): item is PayLaterAgreement => item != null);
      const meta = isRecord(payload) ? payload : {};
      const pagination = isRecord(meta.pagination) ? meta.pagination : meta;
      set({
        payLaterAgreements,
        payLaterPagination: {
          page: num(pagination.page ?? pagination.current_page, extra?.page ?? 1),
          per_page: num(pagination.per_page, 20),
          total: num(pagination.total, payLaterAgreements.length),
        },
      });
      return true;
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error) ?? "Failed to fetch pay later agreements");
      set({ payLaterAgreements: [], payLaterPagination: null });
      return false;
    } finally {
      set({ loadingPayLater: false });
    }
  },

  fetchPayLaterOverview: async () => {
    try {
      const { data } = await api.get<Record<string, unknown>>(FINANCE_API.payLaterOverview, {
        params: { period: "month" },
      });
      const payload = isRecord(unwrapPayload(data))
        ? (unwrapPayload(data) as Record<string, unknown>)
        : {};
      set({
        payLaterOverview: {
          total_agreements: num(payload.total_agreements),
          active_agreements: num(payload.active_agreements),
          default_rate: num(payload.default_rate),
          total_disbursed: num(payload.total_disbursed),
        },
      });
      return true;
    } catch {
      set({ payLaterOverview: null });
      return false;
    }
  },

  resolvePayLaterInvoice: async (id, payload) => {
    set({ payLaterActing: true });
    try {
      const { data } = await api.post<{
        status?: string;
        success?: boolean;
        message?: string;
      }>(financePayLaterResolveInvoicePath(id), payload);
      toast.success(data?.message ?? "Invoice resolved.");
      await get().fetchPayLaterAgreements();
      return isOk(data) || !data?.status;
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error) ?? "Failed to resolve invoice");
      return false;
    } finally {
      set({ payLaterActing: false });
    }
  },

  requestPayLaterPlanChange: async (id, payload) => {
    set({ payLaterActing: true });
    try {
      const { data } = await api.post<{
        status?: string;
        success?: boolean;
        message?: string;
      }>(financePayLaterPlanChangePath(id), payload);
      toast.success(data?.message ?? "Plan change request submitted.");
      return isOk(data) || !data?.status;
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error) ?? "Failed to request plan change");
      return false;
    } finally {
      set({ payLaterActing: false });
    }
  },
}));

function filenameFromDisposition(header: unknown): string {
  if (typeof header !== "string" || !header) return "transactions.csv";
  const utfMatch = header.match(/filename\*=UTF-8''([^;]+)/i);
  if (utfMatch?.[1]) {
    try {
      return decodeURIComponent(utfMatch[1].trim());
    } catch {
      return utfMatch[1].trim();
    }
  }
  const match = header.match(/filename="?([^"]+)"?/i);
  return match?.[1]?.trim() || "transactions.csv";
}
