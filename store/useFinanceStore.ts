import api from "@/lib/api";
import {
  FINANCE_API,
  financeRefundApprovePath,
  financeRefundOrderPath,
  financeRefundPath,
  financeRefundProcessPath,
  financeRefundRejectPath,
  financeRefundStatusPath,
} from "@/data/finance";
import {
  DUMMY_BANKS,
  DUMMY_PAY_LATER_AGREEMENTS,
  DUMMY_PAY_LATER_OVERVIEW,
  DUMMY_SETTLEMENT_METRICS,
  DUMMY_SETTLEMENTS,
  DUMMY_VENDORS,
} from "@/data/financeDummy";
import type {
  FinanceState,
  FinanceOverview,
  FinanceTransaction,
  FinanceTransactionPagination,
  PaymentDistribution,
  Refund,
  RefundDestinationCode,
  RefundDestinationOption,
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

function requesterLabel(value: unknown): string | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return "Admin";
  if (typeof value === "string" && value.trim()) {
    return /^\d+$/.test(value.trim()) ? "Admin" : value.trim();
  }
  return undefined;
}

function paymentMethodLabel(value: unknown): string | undefined {
  const raw = asString(value);
  if (!raw) return undefined;
  if (raw === "plenti_wallet" || raw === "wallet") return "Plenti wallet";
  return raw.replace(/_/g, " ");
}

function titleCaseStatus(value: unknown): string | undefined {
  const raw = asString(value);
  if (!raw) return undefined;
  return raw.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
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
    requested_by: requesterLabel(
      raw.requested_by_name ?? raw.requestedBy ?? raw.created_by_name ?? raw.requested_by,
    ),
    refund_method: str(raw.refund_method || raw.channel) || undefined,
    agreement_id:
      raw.agreement_id == null && raw.pay_later_agreement_id == null
        ? undefined
        : num(raw.agreement_id ?? raw.pay_later_agreement_id),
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

function normalizeDestinationCode(value: unknown): RefundDestinationCode | null {
  const raw = str(value).trim().toLowerCase();
  if (raw === "original_card" || raw === "wallet" || raw === "manual") {
    return raw;
  }
  return null;
}

function mapRefundDestinations(raw: unknown): RefundDestinationOption[] {
  if (!Array.isArray(raw)) return [];
  const options: RefundDestinationOption[] = [];
  const seen = new Set<RefundDestinationCode>();
  for (const item of raw) {
    if (typeof item === "string") {
      const code = normalizeDestinationCode(item);
      if (code && !seen.has(code)) {
        seen.add(code);
        options.push({ code });
      }
      continue;
    }
    if (!isRecord(item)) continue;
    const code = normalizeDestinationCode(
      item.code ?? item.key ?? item.value ?? item.destination ?? item.type ?? item.id,
    );
    if (!code || seen.has(code)) continue;
    seen.add(code);
    const maxRaw = item.max_amount ?? item.maxAmount;
    const maxAmount =
      maxRaw != null && Number.isFinite(Number(maxRaw))
        ? Number(maxRaw)
        : undefined;
    options.push({
      code,
      label: str(item.label ?? item.title ?? item.name) || undefined,
      description: str(item.description ?? item.subtitle ?? item.hint) || undefined,
      max_amount: maxAmount,
      full_amount_only:
        typeof item.full_amount_only === "boolean"
          ? item.full_amount_only
          : undefined,
    });
  }
  return options;
}

function mapRefundOrder(raw: unknown): RefundOrderDetail | null {
  const root = isRecord(raw) ? raw : null;
  const order = root
    ? isRecord(root.order)
      ? root.order
      : Array.isArray(root.orders) && isRecord(root.orders[0])
        ? root.orders[0]
        : root
    : null;
  if (!order || (order.id == null && order.order_id == null)) return null;
  const customer = isRecord(order.customer) ? order.customer : null;
  const orderId = num(order.order_id ?? order.id);
  const orderKey = str(
    order.order_number ?? order.order_key ?? order.order_id ?? order.id,
    String(order.id ?? ""),
  );
  const ticket = str(order.ticket ?? order.ticket_number ?? order.ticket_id);
  const refundableAmount = num(
    order.refundable_amount ?? order.paid_amount ?? order.total ?? order.amount,
  );
  const maxAmountRaw =
    order.max_amount ?? root?.max_amount ?? order.refundable_amount ?? refundableAmount;
  const maxAmount = Number.isFinite(Number(maxAmountRaw))
    ? Number(maxAmountRaw)
    : refundableAmount;
  const destinations = mapRefundDestinations(
    order.refund_destinations ?? root?.refund_destinations,
  );
  const mappedItems = mapOrderItems(order.items) ?? [];
  const deliveryFeeRaw = order.delivery_fee ?? root?.delivery_fee;
  const deliveryFeeAmount =
    deliveryFeeRaw != null && Number.isFinite(Number(deliveryFeeRaw))
      ? Number(deliveryFeeRaw)
      : 0;
  const hasDeliveryFeeItem = mappedItems.some(
    (item) =>
      item.kind === "delivery_fee" ||
      item.name.toLowerCase().includes("delivery fee"),
  );
  if (deliveryFeeAmount > 0 && !hasDeliveryFeeItem) {
    mappedItems.push({
      id: -1,
      name: "Delivery fee",
      amount: deliveryFeeAmount,
      kind: "delivery_fee",
    });
  }
  return {
    order_id: orderId,
    order_key: orderKey,
    refundable_amount: refundableAmount,
    max_amount: maxAmount,
    customer_name: str(customer?.name ?? order.customer_name) || undefined,
    customer_email: str(customer?.email ?? order.customer_email) || undefined,
    customer_phone: str(customer?.phone ?? order.customer_phone) || undefined,
    status: str(order.order_status ?? order.status) || undefined,
    payment_status: str(order.payment_status) || undefined,
    payment_method: str(order.payment_method) || undefined,
    payment_reference: str(order.payment_reference) || undefined,
    card_last4: str(order.card_last4 ?? order.last4) || undefined,
    paid_at: str(order.paid_at) || undefined,
    ticket: ticket || undefined,
    existing_refunds: Array.isArray(order.existing_refunds) ? order.existing_refunds : [],
    items: mappedItems,
    refund_destinations: destinations,
    refund_note: str(order.refund_note ?? root?.refund_note) || undefined,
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

function refundStatusParam(filter?: RefundFilter): string {
  if (!filter || filter === "all") return "all";
  if (
    filter === "waiting" ||
    filter === "awaiting-approval" ||
    filter === "waiting_for_approval"
  ) {
    return "waiting_for_approval";
  }
  if (
    filter === "approved" ||
    filter === "awaiting-processing" ||
    filter === "awaiting_processing"
  ) {
    return "awaiting_processing";
  }
  if (filter === "paid") return "paid";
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
  const gatewayResponse = isRecord(refund.gateway_response)
    ? refund.gateway_response
    : isRecord(raw.gateway_response)
      ? raw.gateway_response
      : null;

  if (refund.id == null) return null;

  const gatewayStatus = asString(refund.gateway_status);
  const gatewayRef =
    asString(refund.gateway_refund_reference) ??
    asString(gatewayResponse?.paid_with) ??
    asString(gatewayResponse?.reference);
  const lastError = asString(gatewayResponse?.last_error);
  const processedAt = asString(refund.processed_at);
  const isProcessed = Boolean(
    processedAt ||
      ["reversed", "success", "paid", "processed", "completed"].includes(
        (gatewayStatus ?? "").toLowerCase(),
      ),
  );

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
      asString(orderDetails?.order_id) ??
      asString(order?.order_number) ??
      asString(order?.order_key),
    customer_name: asString(customer?.name) ?? asString(user?.name),
    customer_email: asString(customer?.email) ?? asString(user?.email),
    customer_phone:
      asString(customer?.phone) ??
      asString(user?.phone) ??
      asString(order?.phone_number),
    amount: toNumber(
      orderDetails?.refund_amount ?? refund.amount ?? orderDetails?.amount,
    ),
    order_amount: toNumber(orderDetails?.amount ?? order?.total ?? refund.amount),
    status: asString(raw.status) ?? asString(refund.status) ?? "",
    reason: asString(refund.reason),
    description: asString(refund.description),
    payment_method:
      asString(orderDetails?.gateway) ??
      paymentMethodLabel(orderDetails?.payment_method ?? order?.payment_method),
    payment_reference:
      asString(orderDetails?.payment_reference) ??
      asString(order?.payment_reference),
    gateway:
      asString(orderDetails?.gateway) ?? paymentMethodLabel(refund.gateway),
    gateway_status: gatewayStatus,
    gateway_refund_reference: gatewayRef,
    gateway_message:
      lastError ??
      asString(gatewayResponse?.message) ??
      ([titleCaseStatus(gatewayStatus), gatewayRef].filter(Boolean).join(" · ") ||
        undefined),
    is_processed: isProcessed,
    created_at: asString(refund.requested_at) ?? asString(refund.created_at),
    requested_at: asString(refund.requested_at) ?? asString(refund.created_at),
    processed_at: processedAt,
    requested_by: requesterLabel(
      refund.requested_by_name ?? refund.requested_by,
    ),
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
      const awaitingApproval = num(payload.awaiting_approval);
      const awaitingProcessing = num(payload.awaiting_processing);
      const approved = num(payload.approved);
      const rejected = num(payload.rejected);
      const total = num(payload.total);
      const requestedAmount = num(payload.requested_amount);
      const requestedCount = num(payload.requested_count);
      const percentOfSales = num(payload.requested_sales_percentage);
      const awaitingApprovalAmount = num(payload.awaiting_approval_amount);
      const paidBackAmount = num(payload.paid_back_amount);
      const refundMetrics: RefundMetrics = {
        awaiting_approval: awaitingApproval,
        awaiting_processing: awaitingProcessing,
        approved,
        rejected,
        total,
        total_refunded: paidBackAmount,
        pending_count: awaitingApproval,
        approved_count: approved,
        rejected_count: rejected,
        requested_amount: requestedAmount,
        requested_count: requestedCount,
        percent_of_sales: percentOfSales,
        requested_sales_percentage: percentOfSales,
        pending_amount: awaitingApprovalAmount,
        awaiting_approval_amount: awaitingApprovalAmount,
        paid_amount: paidBackAmount,
        paid_back_amount: paidBackAmount,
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
      const detail =
        mapRefundDetail(data?.data) ?? mapRefundDetail(unwrapPayload(data));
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
            payment_status: mapped.payment_status,
            paid_at: mapped.paid_at,
            ticket: mapped.ticket,
            items: mapped.items,
            refund_destinations: mapped.refund_destinations,
            refund_note: mapped.refund_note,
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
      const response = await api.get(FINANCE_API.refundsExport, {
        params: {
          format: params?.format ?? "csv",
          ...(params?.status ? { status: params.status } : {}),
          ...(params?.from ? { from: params.from } : {}),
          ...(params?.to ? { to: params.to } : {}),
        },
        responseType: "blob",
        headers: { Accept: "text/csv, application/octet-stream, */*" },
      });

      const rawBlob =
        response.data instanceof Blob
          ? response.data
          : new Blob([String(response.data ?? "")], { type: "text/csv" });
      const text = await rawBlob.text();
      const trimmed = text.trim();

      if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
        try {
          const parsed = JSON.parse(trimmed) as {
            message?: string;
            download_url?: string;
            data?: { download_url?: string };
          };
          const url = parsed.download_url ?? parsed.data?.download_url;
          if (url) {
            await openDownload(url, "refunds.csv");
            return true;
          }
          toast.error(parsed.message ?? "Failed to export refunds");
          return false;
        } catch {
          toast.error("Failed to export refunds");
          return false;
        }
      }

      if (!trimmed) {
        toast.error("Export file was empty");
        return false;
      }

      const blob = new Blob([text], { type: "text/csv;charset=utf-8" });
      const filename = filenameFromDisposition(
        response.headers["content-disposition"],
        "refunds.csv",
      );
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
      const filename = filenameFromDisposition(disposition, "transactions.csv");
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

  // Vendor settlement + pay later APIs are not ready. Dummy data is used instead.
  // Restore the api.get / api.post calls under FINANCE_API.vendorSettlements,
  // vendors, vendorBanks, and pay-later when those endpoints are live.
  fetchSettlements: async (extra) => {
    set({ loadingSettlements: true });
    const status = extra?.status;
    const settlements = DUMMY_SETTLEMENTS.filter((row) =>
      status ? row.status === status : true,
    );
    set({
      settlements,
      settlementPagination: {
        page: extra?.page ?? 1,
        per_page: 20,
        total: settlements.length,
      },
      loadingSettlements: false,
    });
    return true;
  },

  fetchSettlementMetrics: async () => {
    set({ settlementMetrics: DUMMY_SETTLEMENT_METRICS });
    return true;
  },

  createSettlement: async (payload) => {
    set({ settlementActing: true });
    const vendor = get().vendors.find((item) => item.id === payload.vendor_id);
    const next: VendorSettlement = {
      id: Date.now(),
      vendor_id: payload.vendor_id,
      vendor_name: vendor?.name || "Vendor",
      amount: payload.amount,
      status: "pending",
      net: payload.amount,
      reference: "Generated on send",
      bank_name: vendor?.bank_name,
      account_number: vendor?.account_number,
    };
    set({
      settlements: [next, ...get().settlements],
      settlementActing: false,
    });
    toast.success("Settlement requested.");
    return true;
  },

  approveSettlement: async () => {
    toast.success("Settlement approved.");
    return true;
  },

  rejectSettlement: async () => {
    toast.success("Settlement rejected.");
    return true;
  },

  retrySettlement: async () => {
    toast.success("Settlement retry queued.");
    return true;
  },

  processSettlement: async () => {
    toast.success("Settlement processing initiated.");
    return true;
  },

  reconcileSettlement: async () => {
    toast.success("Settlement reconciled.");
    return true;
  },

  fetchVendors: async (search) => {
    const term = search?.trim().toLowerCase() ?? "";
    const vendors = DUMMY_VENDORS.filter((item) =>
      term
        ? item.name.toLowerCase().includes(term) || String(item.id).includes(term)
        : true,
    );
    set({ vendors, loadingVendors: false });
    return true;
  },

  fetchBanks: async () => {
    set({ banks: DUMMY_BANKS });
    return true;
  },

  validateVendorAccount: async (_vendorId, _payload) => {
    toast.success("Account validated successfully.");
    return { valid: true, account_name: "STYLECITY NG LTD" };
  },

  updateVendor: async () => {
    toast.success("Vendor updated.");
    return true;
  },

  fetchPayLaterAgreements: async (extra) => {
    set({ loadingPayLater: true });
    const status = extra?.status;
    const payLaterAgreements = DUMMY_PAY_LATER_AGREEMENTS.filter((row) =>
      status ? row.status === status : true,
    );
    set({
      payLaterAgreements,
      payLaterPagination: {
        page: extra?.page ?? 1,
        per_page: 20,
        total: payLaterAgreements.length,
      },
      loadingPayLater: false,
    });
    return true;
  },

  fetchPayLaterOverview: async () => {
    set({ payLaterOverview: DUMMY_PAY_LATER_OVERVIEW });
    return true;
  },

  resolvePayLaterInvoice: async () => {
    toast.success("Invoice resolved.");
    return true;
  },

  requestPayLaterPlanChange: async () => {
    toast.success("Plan change request submitted.");
    return true;
  },
}));

function filenameFromDisposition(header: unknown, fallback = "export.csv"): string {
  if (typeof header !== "string" || !header) return fallback;
  const utfMatch = header.match(/filename\*=UTF-8''([^;]+)/i);
  if (utfMatch?.[1]) {
    try {
      return decodeURIComponent(utfMatch[1].trim());
    } catch {
      return utfMatch[1].trim();
    }
  }
  const match = header.match(/filename="?([^"]+)"?/i);
  return match?.[1]?.trim() || fallback;
}
