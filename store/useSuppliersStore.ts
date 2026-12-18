import { create } from "zustand";
import api from "@/lib/api";
import { INVENTORY_API, inventorySupplierPath } from "@/data/inventory";
import type { SupplierRow } from "@/components/inventory/inventoryView";

const SUPPLIER_PAGE_SIZE = 20;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function getApiErrorMessage(err: unknown): string {
  if (!isRecord(err)) return "Request failed";
  const response = isRecord(err.response) ? err.response : null;
  const data = response && isRecord(response.data) ? response.data : null;
  if (data && typeof data.message === "string" && data.message.trim()) {
    return data.message;
  }
  if (data && isRecord(data.errors)) {
    const first = Object.values(data.errors)[0];
    if (Array.isArray(first) && typeof first[0] === "string") return first[0];
  }
  return "Request failed";
}

function unwrapList(payload: unknown): unknown[] {
  if (Array.isArray(payload)) return payload;
  if (!isRecord(payload)) return [];
  if (Array.isArray(payload.items)) return payload.items;
  if (Array.isArray(payload.data)) return payload.data;
  if (isRecord(payload.data)) {
    if (Array.isArray(payload.data.items)) return payload.data.items;
    if (Array.isArray(payload.data.data)) return payload.data.data;
  }
  return [];
}

function unwrapPagination(payload: unknown): {
  currentPage: number;
  perPage: number;
  lastPage: number;
  total: number;
} {
  const nested = isRecord(payload) && isRecord(payload.data) ? payload.data : payload;
  const raw = isRecord(nested) && isRecord(nested.pagination) ? nested.pagination : {};
  const currentPage = Number(raw.current_page) || 1;
  const perPage = Number(raw.per_page) || SUPPLIER_PAGE_SIZE;
  const lastPage = Number(raw.last_page) || 1;
  const total = Number(raw.total);
  return {
    currentPage,
    perPage,
    lastPage,
    total: Number.isFinite(total) ? total : 0,
  };
}

function pickString(...values: unknown[]): string {
  for (const value of values) {
    if (typeof value === "string" && value.trim()) return value.trim();
    if (typeof value === "number" && Number.isFinite(value)) return String(value);
  }
  return "";
}

function asCount(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function mapSupplier(raw: unknown, index: number): SupplierRow {
  const row = isRecord(raw) ? raw : {};
  const past = isRecord(row.past_deliveries) ? row.past_deliveries : {};
  const lastDelivered =
    pickString(past.last_delivered_at, row.last_delivered_at) || null;
  return {
    id: pickString(row.id) || String(index + 1),
    name: pickString(row.name) || "Supplier",
    phone: pickString(row.phone),
    address: pickString(row.address),
    pastDeliveries: asCount(past.count ?? row.past_deliveries_count),
    lastDeliveredAt: lastDelivered,
  };
}

export type SupplierPayload = {
  name: string;
  phone: string;
  address: string;
};

type SuppliersStore = {
  suppliers: SupplierRow[];
  loading: boolean;
  error: string | null;
  saving: boolean;
  createOpen: boolean;
  lastSearch: string;
  page: number;
  lastPage: number;
  total: number;
  setCreateOpen: (open: boolean) => void;
  fetchSuppliers: (search?: string, page?: number) => Promise<void>;
  createSupplier: (payload: SupplierPayload) => Promise<SupplierRow | null>;
  updateSupplier: (
    id: string,
    payload: SupplierPayload,
  ) => Promise<boolean>;
  deleteSupplier: (id: string) => Promise<boolean>;
};

export const useSuppliersStore = create<SuppliersStore>((set, get) => ({
  suppliers: [],
  loading: false,
  error: null,
  saving: false,
  createOpen: false,
  lastSearch: "",
  page: 1,
  lastPage: 1,
  total: 0,
  setCreateOpen: (open) => set({ createOpen: open }),

  fetchSuppliers: async (search = "", page = 1) => {
    const query = search.trim();
    const nextPage = Number.isFinite(page) && page > 0 ? page : 1;
    set({ loading: true, error: null, lastSearch: query, page: nextPage });
    try {
      const res = await api.get(INVENTORY_API.suppliers, {
        params: {
          page: nextPage,
          per_page: SUPPLIER_PAGE_SIZE,
          ...(query ? { search: query } : {}),
        },
      });
      const rows = unwrapList(res.data).map(mapSupplier);
      const pagination = unwrapPagination(res.data);
      set({
        suppliers: rows,
        page: pagination.currentPage,
        lastPage: pagination.lastPage,
        total: pagination.total,
        loading: false,
      });
    } catch (error) {
      set({
        error: getApiErrorMessage(error),
        suppliers: [],
        total: 0,
        lastPage: 1,
        loading: false,
      });
    }
  },

  createSupplier: async (payload) => {
    set({ saving: true });
    try {
      const res = await api.post(INVENTORY_API.suppliers, payload);
      const created = mapSupplier(
        isRecord(res.data) && isRecord(res.data.data) ? res.data.data : res.data,
        get().suppliers.length,
      );
      await get().fetchSuppliers(get().lastSearch, 1);
      set({ saving: false, createOpen: false });
      return created;
    } catch (error) {
      set({ saving: false });
      throw new Error(getApiErrorMessage(error));
    }
  },

  updateSupplier: async (id, payload) => {
    set({ saving: true });
    try {
      await api.patch(inventorySupplierPath(id), payload);
      await get().fetchSuppliers(get().lastSearch, get().page);
      set({ saving: false });
      return true;
    } catch (error) {
      set({ saving: false });
      throw new Error(getApiErrorMessage(error));
    }
  },

  deleteSupplier: async (id) => {
    set({ saving: true });
    try {
      await api.delete(inventorySupplierPath(id));
      set({
        suppliers: get().suppliers.filter((row) => row.id !== id),
        total: Math.max(0, get().total - 1),
        saving: false,
      });
      return true;
    } catch (error) {
      set({ saving: false });
      throw new Error(getApiErrorMessage(error));
    }
  },
}));
