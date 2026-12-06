import api from "@/lib/api";
import { downloadBlob } from "@/components/sales/salesView";
import type {
  AnalyticsCommonFilters,
  AnalyticsExportEstimate,
  AnalyticsExportJob,
  AnalyticsExportPeriod,
  AnalyticsPeriod,
  AnalyticsReportKey,
  AnalyticsState,
  CreateAnalyticsExportBody,
  CustomersAnalyticsData,
  DeliveryAnalyticsData,
  ProductsAnalyticsData,
  SalesAnalyticsData,
  VendorsAnalyticsData,
} from "@/types/AnalyticsTypes";
import { create } from "zustand";

function getApiErrorMessage(error: unknown): string | null {
  if (typeof error !== "object" || error === null) return null;
  const response = (error as { response?: { data?: unknown } }).response;
  const data = response?.data;
  if (typeof data !== "object" || data === null) return null;
  const message = (data as { message?: unknown }).message;
  return typeof message === "string" ? message : null;
}

function unwrapData<T>(payload: unknown): T | null {
  if (typeof payload !== "object" || payload === null) return null;
  const root = payload as { data?: unknown };
  if (root.data != null && typeof root.data === "object") {
    return root.data as T;
  }
  return payload as T;
}

function commonParams(state: {
  period: AnalyticsPeriod;
  startDate: string;
  endDate: string;
  warehouseId: number | null;
}): Record<string, string | number> {
  const params: Record<string, string | number> = {
    period: state.period,
  };
  if (state.period === "custom") {
    if (state.startDate) params.start_date = state.startDate;
    if (state.endDate) params.end_date = state.endDate;
  }
  if (state.warehouseId != null && state.warehouseId > 0) {
    params.warehouse_id = state.warehouseId;
  }
  return params;
}

function filenameFromDisposition(
  header: string | undefined,
  fallback: string,
): string {
  if (!header) return fallback;
  const match = /filename\*?=(?:UTF-8''|")?([^\";]+)/i.exec(header);
  if (!match?.[1]) return fallback;
  try {
    return decodeURIComponent(match[1].replace(/"/g, "").trim());
  } catch {
    return match[1].replace(/"/g, "").trim() || fallback;
  }
}

export const useAnalyticsStore = create<AnalyticsState>((set, get) => ({
  period: "past_month",
  startDate: "",
  endDate: "",
  warehouseId: null,

  sales: null,
  products: null,
  customers: null,
  delivery: null,
  vendors: null,

  loadingSales: false,
  loadingProducts: false,
  loadingCustomers: false,
  loadingDelivery: false,
  loadingVendors: false,

  salesError: null,
  productsError: null,
  customersError: null,
  deliveryError: null,
  vendorsError: null,

  productsSortBy: "revenue",
  slowMoverDays: 30,
  vendorId: null,
  categoryId: null,

  exportEstimate: null,
  loadingExportEstimate: false,
  creatingExport: false,
  exportJob: null,
  loadingExportJob: false,
  exportingCsv: false,

  setPeriod: (period) =>
    set(
      period === "custom"
        ? { period }
        : { period, startDate: "", endDate: "" },
    ),
  setCustomRange: (start, end) =>
    set({ startDate: start, endDate: end, period: "custom" }),
  setWarehouseId: (id) => set({ warehouseId: id }),
  setProductsSortBy: (sort) => set({ productsSortBy: sort }),
  setSlowMoverDays: (days) => set({ slowMoverDays: days }),
  setVendorFilters: (filters) =>
    set({
      ...(filters.vendor_id !== undefined
        ? { vendorId: filters.vendor_id }
        : {}),
      ...(filters.category_id !== undefined
        ? { categoryId: filters.category_id }
        : {}),
    }),

  fetchSales: async () => {
    set({ loadingSales: true, salesError: null });
    try {
      const { data } = await api.get<{
        status?: boolean | string;
        data?: SalesAnalyticsData;
      }>("/api/admin/analytics/sales", {
        params: commonParams(get()),
      });
      const sales = unwrapData<SalesAnalyticsData>(data);
      set({ sales });
      return true;
    } catch (error) {
      const message =
        getApiErrorMessage(error) ?? "Failed to load sales analytics";
      console.error("Error fetching sales analytics =>", error);
      set({ salesError: message });
      return false;
    } finally {
      set({ loadingSales: false });
    }
  },

  fetchProducts: async () => {
    set({ loadingProducts: true, productsError: null });
    try {
      const state = get();
      const { data } = await api.get<{
        status?: boolean | string;
        data?: ProductsAnalyticsData;
      }>("/api/admin/analytics/products", {
        params: {
          ...commonParams(state),
          sort_by: state.productsSortBy,
          slow_mover_days: state.slowMoverDays,
          limit: 20,
        },
      });
      const products = unwrapData<ProductsAnalyticsData>(data);
      set({ products });
      return true;
    } catch (error) {
      const message =
        getApiErrorMessage(error) ?? "Failed to load products analytics";
      console.error("Error fetching products analytics =>", error);
      set({ productsError: message });
      return false;
    } finally {
      set({ loadingProducts: false });
    }
  },

  fetchCustomers: async (limit = 10) => {
    set({ loadingCustomers: true, customersError: null });
    try {
      const { data } = await api.get<{
        status?: boolean | string;
        data?: CustomersAnalyticsData;
      }>("/api/admin/analytics/customers", {
        params: {
          ...commonParams(get()),
          limit,
        },
      });
      const customers = unwrapData<CustomersAnalyticsData>(data);
      set({ customers });
      return true;
    } catch (error) {
      const message =
        getApiErrorMessage(error) ?? "Failed to load customers analytics";
      console.error("Error fetching customers analytics =>", error);
      set({ customersError: message });
      return false;
    } finally {
      set({ loadingCustomers: false });
    }
  },

  fetchDelivery: async (limit = 10) => {
    set({ loadingDelivery: true, deliveryError: null });
    try {
      const { data } = await api.get<{
        status?: boolean | string;
        data?: DeliveryAnalyticsData;
      }>("/api/admin/analytics/delivery", {
        params: {
          ...commonParams(get()),
          limit,
        },
      });
      const delivery = unwrapData<DeliveryAnalyticsData>(data);
      set({ delivery });
      return true;
    } catch (error) {
      const message =
        getApiErrorMessage(error) ?? "Failed to load delivery analytics";
      console.error("Error fetching delivery analytics =>", error);
      set({ deliveryError: message });
      return false;
    } finally {
      set({ loadingDelivery: false });
    }
  },

  fetchVendors: async () => {
    set({ loadingVendors: true, vendorsError: null });
    try {
      const state = get();
      const params: Record<string, string | number> = {
        ...commonParams(state),
      };
      if (state.vendorId != null && state.vendorId > 0) {
        params.vendor_id = state.vendorId;
      }
      if (state.categoryId != null && state.categoryId > 0) {
        params.category_id = state.categoryId;
      }
      const { data } = await api.get<{
        status?: boolean | string;
        data?: VendorsAnalyticsData;
      }>("/api/admin/analytics/vendors", { params });
      const vendors = unwrapData<VendorsAnalyticsData>(data);
      set({ vendors });
      return true;
    } catch (error) {
      const message =
        getApiErrorMessage(error) ?? "Failed to load vendors analytics";
      console.error("Error fetching vendors analytics =>", error);
      set({ vendorsError: message });
      return false;
    } finally {
      set({ loadingVendors: false });
    }
  },

  exportTabCsv: async (report, extra) => {
    set({ exportingCsv: true });
    try {
      const path = `/api/admin/analytics/${report}/export`;
      const response = await api.get(path, {
        params: { ...commonParams(get()), ...extra },
        responseType: "blob",
        headers: { Accept: "text/csv, application/octet-stream, */*" },
      });
      const blob =
        response.data instanceof Blob
          ? response.data
          : new Blob([response.data], { type: "text/csv" });
      if (blob.type.includes("application/json")) {
        return false;
      }
      const disposition = response.headers?.["content-disposition"] as
        | string
        | undefined;
      const filename = filenameFromDisposition(
        disposition,
        `plenti-analytics-${report}.csv`,
      );
      downloadBlob(blob, filename, blob.type || "text/csv");
      return true;
    } catch (error) {
      console.error(`Error exporting ${report} analytics =>`, error);
      return false;
    } finally {
      set({ exportingCsv: false });
    }
  },

  fetchExportEstimate: async (params) => {
    set({ loadingExportEstimate: true });
    try {
      const query: Record<string, string | number> = {
        reports: params.reports.join(","),
        period: params.period,
      };
      if (params.period === "custom") {
        if (params.start_date) query.start_date = params.start_date;
        if (params.end_date) query.end_date = params.end_date;
      }
      if (params.warehouse_id != null && params.warehouse_id > 0) {
        query.warehouse_id = params.warehouse_id;
      }
      const { data } = await api.get<{
        status?: boolean | string;
        data?: AnalyticsExportEstimate;
      }>("/api/admin/analytics/exports/estimate", { params: query });
      const estimate = unwrapData<AnalyticsExportEstimate>(data);
      set({ exportEstimate: estimate });
      return true;
    } catch (error) {
      console.error("Error fetching export estimate =>", error);
      set({ exportEstimate: null });
      return false;
    } finally {
      set({ loadingExportEstimate: false });
    }
  },

  createExport: async (body) => {
    set({ creatingExport: true });
    try {
      const payload: CreateAnalyticsExportBody = {
        ...body,
        warehouse_id:
          body.warehouse_id != null && body.warehouse_id > 0
            ? body.warehouse_id
            : 0,
      };
      const { data } = await api.post<{
        status?: boolean | string;
        data?: AnalyticsExportJob;
      }>("/api/admin/analytics/exports", payload);
      const job = unwrapData<AnalyticsExportJob>(data);
      set({ exportJob: job });
      return job;
    } catch (error) {
      console.error("Error creating analytics export =>", error);
      return null;
    } finally {
      set({ creatingExport: false });
    }
  },

  fetchExportStatus: async (exportId) => {
    set({ loadingExportJob: true });
    try {
      const { data } = await api.get<{
        status?: boolean | string;
        data?: AnalyticsExportJob;
      }>(`/api/admin/analytics/exports/${exportId}`);
      const job = unwrapData<AnalyticsExportJob>(data);
      set({ exportJob: job });
      return job;
    } catch (error) {
      console.error("Error fetching export status =>", error);
      return null;
    } finally {
      set({ loadingExportJob: false });
    }
  },

  downloadExport: async (exportId, fileName) => {
    try {
      const response = await api.get(
        `/api/admin/analytics/exports/${exportId}/download`,
        {
          responseType: "blob",
          headers: {
            Accept:
              "application/vnd.ms-excel, text/csv, application/pdf, application/octet-stream, */*",
          },
        },
      );
      const blob =
        response.data instanceof Blob
          ? response.data
          : new Blob([response.data]);
      if (blob.type.includes("application/json")) {
        return false;
      }
      const disposition = response.headers?.["content-disposition"] as
        | string
        | undefined;
      const filename = filenameFromDisposition(
        disposition,
        fileName || `plenti-analytics-${exportId}`,
      );
      downloadBlob(blob, filename, blob.type || "application/octet-stream");
      return true;
    } catch (error) {
      console.error("Error downloading analytics export =>", error);
      return false;
    }
  },
}));

export type { AnalyticsCommonFilters, AnalyticsExportPeriod };
