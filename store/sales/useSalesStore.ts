import { create } from "zustand";
import api from "@/lib/api";
import { SalesOverviewResponse, TimePeriod } from "@/types/sales";

interface SalesTrendData {
  [key: string]: any;
}

interface SalesStore {
  overview: SalesOverviewResponse["data"] | null;
  trend: SalesTrendData | null;
  trendRequestKey: string | null;
  trendLoading: boolean;
  trendError: string | null;
  loading: boolean;
  error: string | null;
  fetchSalesOverview: () => Promise<void>;
  fetchSalesTrend: (
    period: TimePeriod,
    year?: number,
    userId?: number,
  ) => Promise<void>;
  exportSales: (params?: Record<string, string>) => Promise<boolean>;
}

export const useSalesStore = create<SalesStore>((set, get) => ({
  overview: null,
  trend: null,
  trendRequestKey: null,
  trendLoading: false,
  trendError: null,
  loading: false,
  error: null,
  fetchSalesOverview: async () => {
    if (get().overview) {
      return;
    }
    set({ loading: true, error: null });
    try {
      const res = await api.get("/api/admin/sales/overview");
      set({ overview: res.data.data, loading: false });
    } catch (error: any) {
      set({
        error: error?.message || "Failed to fetch sales overview",
        loading: false,
      });
    }
  },
  fetchSalesTrend: async (period, year, userId) => {
    set({ trendLoading: true, trendError: null });
    try {
      const requestKey = `${period}|${typeof year === "number" ? year : "all"}|${typeof userId === "number" ? userId : "all"}`;
      const res = await api.get("/api/admin/sales/trend", {
        params: {
          period: String(period).toLowerCase(),
          ...(typeof year === "number" ? { year } : {}),
          ...(typeof userId === "number" ? { userId } : {}),
        },
      });
      set({
        trend: res.data.data,
        trendRequestKey: requestKey,
        trendLoading: false,
      });
    } catch (error: any) {
      set({
        trendError: error?.message || "Failed to fetch sales trend",
        trendLoading: false,
      });
    }
  },
  exportSales: async (params = {}) => {
    try {
      const res = await api.get("/api/admin/sales/export", {
        params,
        responseType: "blob",
        headers: { Accept: "text/csv, application/octet-stream, */*" },
      });
      const blob =
        res.data instanceof Blob
          ? res.data
          : new Blob([res.data], { type: "text/csv" });
      if (blob.type.includes("application/json")) return false;
      const disposition = res.headers["content-disposition"];
      const match =
        typeof disposition === "string"
          ? disposition.match(/filename="?([^"]+)"?/i)
          : null;
      const filename = match?.[1] || `sales-export.${params.format || "csv"}`;
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      return true;
    } catch {
      return false;
    }
  },
}));
