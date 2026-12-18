import api from "@/lib/api";
import { PAGE_SIZE } from "@/lib/constant";
import { INVENTORY_API, warehousePath } from "@/data/inventory";
import { toastApiError } from "@/lib/apiError";
import type {
  CreateWarehouseRequest,
  InventoryItemApi,
  InventoryListResponse,
  InventorySearchHit,
  InventoryState,
  InventoryStatistics,
  StockByWarehouseColumn,
  StockByWarehouseCounts,
  StockByWarehouseFilter,
  StockByWarehouseItem,
  WarehouseApi,
  WarehousesResponse,
} from "@/types/InventoryTypes";
import { create } from "zustand";

const STOCK_PAGE_SIZE = 20;

export type InventoryStoreState = InventoryState & {
  statistics: InventoryStatistics | null;
  loadingStatistics: boolean;
  statisticsError: string | null;
  fetchInventoryStatistics: () => Promise<boolean>;
  warehouses: WarehouseApi[];
  loadingWarehouses: boolean;
  warehousesError: string | null;
  fetchWarehouses: (params?: { per_page?: number }) => Promise<boolean>;
  stockWarehouses: StockByWarehouseColumn[];
  stockItems: StockByWarehouseItem[];
  stockCounts: StockByWarehouseCounts;
  stockPage: number;
  stockLastPage: number;
  stockTotal: number;
  stockLoading: boolean;
  stockFilter: StockByWarehouseFilter;
  searchHits: InventorySearchHit[];
  searchHitsLoading: boolean;
  selectedWarehouseId: string;
  setSelectedWarehouseId: (id: string) => void;
  newTransferOpen: boolean;
  setNewTransferOpen: (open: boolean) => void;
  warehouseCreateOpen: boolean;
  setWarehouseCreateOpen: (open: boolean) => void;
  deletingWarehouse: boolean;
  savingWarehouse: boolean;
  createWarehouse: (
    payload: CreateWarehouseRequest & { is_active?: boolean },
  ) => Promise<boolean>;
  updateWarehouse: (
    id: number,
    payload: CreateWarehouseRequest & { is_active?: boolean },
  ) => Promise<boolean>;
  deleteWarehouse: (id: number) => Promise<boolean>;
  fetchStockByWarehouse: (params?: {
    page?: number;
    stock_status?: StockByWarehouseFilter;
  }) => Promise<boolean>;
  fetchInventorySearch: (search: string) => Promise<boolean>;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function asCount(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function asList(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  if (isRecord(value) && Array.isArray(value.data)) return value.data;
  if (isRecord(value) && Array.isArray(value.items)) return value.items;
  return [];
}

function unwrapStockPayload(body: unknown): Record<string, unknown> {
  if (!isRecord(body)) return {};
  const nested = isRecord(body.data) ? body.data : body;
  if (
    Array.isArray(nested.warehouses) ||
    Array.isArray(nested.items) ||
    isRecord(nested.counts) ||
    isRecord(nested.pagination)
  ) {
    return nested;
  }
  if (isRecord(nested.data)) return nested.data;
  return nested;
}

function mapStockStatus(value: unknown): StockByWarehouseItem["warehouses"][number]["stock_status"] {
  const status = String(value || "").toLowerCase();
  if (status === "low_stock" || status === "out_of_stock") return status;
  return "in_stock";
}

function mapStockItem(raw: unknown): StockByWarehouseItem | null {
  if (!isRecord(raw)) return null;
  const id = Number(raw.id ?? raw.product_id);
  if (!Number.isFinite(id)) return null;
  const category = isRecord(raw.category)
    ? {
        id: Number(raw.category.id) || 0,
        name: String(raw.category.name ?? ""),
      }
    : null;
  const warehouses = asList(raw.warehouses)
    .filter(isRecord)
    .map((cell) => ({
      warehouse_id: Number(cell.warehouse_id ?? cell.id),
      units: asCount(cell.units ?? cell.quantity),
      stock_status: mapStockStatus(cell.stock_status),
    }))
    .filter((cell) => Number.isFinite(cell.warehouse_id));
  return {
    id,
    name: String(raw.name ?? ""),
    sku: typeof raw.sku === "string" ? raw.sku : null,
    brand: typeof raw.brand === "string" ? raw.brand : null,
    image_url: typeof raw.image_url === "string" ? raw.image_url : null,
    category,
    warehouses,
    total_units: asCount(raw.total_units ?? raw.stock),
  };
}

function mapInventorySearchHit(
  item: InventoryItemApi,
  stock?: StockByWarehouseItem | null,
): InventorySearchHit {
  if (stock) {
    return {
      ...stock,
      price: item.price,
    };
  }
  const warehouses = Array.isArray(item.warehouses_list)
    ? item.warehouses_list.map((cell) => ({
        warehouse_id: Number(cell.id),
        units: asCount(cell.quantity),
        stock_status: mapStockStatus(
          asCount(cell.quantity) <= 0
            ? "out_of_stock"
            : asCount(cell.quantity) <= 10
              ? "low_stock"
              : "in_stock",
        ),
      }))
    : [];
  return {
    id: item.id,
    name: item.name,
    sku: item.sku,
    brand: typeof item.brand === "string" ? item.brand : null,
    image_url: item.image_url,
    category: item.category
      ? { id: item.category.id, name: item.category.name }
      : null,
    price: item.price,
    warehouses,
    total_units: asCount(item.stock),
  };
}

function matchesStockSearch(item: StockByWarehouseItem, query: string) {
  const needle = query.toLowerCase();
  return [item.name, item.sku, item.brand, item.category?.name].some(
    (value) => value && value.toLowerCase().includes(needle),
  );
}

export const useInventoryStore = create<InventoryStoreState>((set, get) => ({
  items: [],
  loading: false,
  error: null,
  currentPage: 1,
  lastPage: 1,
  perPage: PAGE_SIZE,
  totalItems: 0,
  lastQuery: { page: 1, search: "" },
  statistics: null,
  loadingStatistics: false,
  statisticsError: null,
  warehouses: [],
  loadingWarehouses: false,
  warehousesError: null,
  stockWarehouses: [],
  stockItems: [],
  stockCounts: { all: 0, low_stock: 0, out_of_stock: 0 },
  stockPage: 1,
  stockLastPage: 1,
  stockTotal: 0,
  stockLoading: true,
  stockFilter: "all",
  searchHits: [],
  searchHitsLoading: false,
  selectedWarehouseId: "all",
  setSelectedWarehouseId: (id) => set({ selectedWarehouseId: id }),
  newTransferOpen: false,
  setNewTransferOpen: (open) => set({ newTransferOpen: open }),
  warehouseCreateOpen: false,
  setWarehouseCreateOpen: (open) => set({ warehouseCreateOpen: open }),
  deletingWarehouse: false,
  savingWarehouse: false,

  createWarehouse: async (payload) => {
    set({ savingWarehouse: true });
    try {
      const { data } = await api.post<{ status?: string; message?: string }>(
        INVENTORY_API.createWarehouse,
        payload,
      );
      if (data?.status && data.status !== "success") {
        toastApiError(data, "Failed to add warehouse");
        return false;
      }
      await get().fetchWarehouses({ per_page: 100 });
      return true;
    } catch (error) {
      toastApiError(error, "Failed to add warehouse");
      return false;
    } finally {
      set({ savingWarehouse: false });
    }
  },

  updateWarehouse: async (id, payload) => {
    set({ savingWarehouse: true });
    try {
      const { data } = await api.put<{ status?: string; message?: string }>(
        warehousePath(id),
        payload,
      );
      if (data?.status && data.status !== "success") {
        toastApiError(data, "Failed to update warehouse");
        return false;
      }
      await get().fetchWarehouses({ per_page: 100 });
      return true;
    } catch (error) {
      toastApiError(error, "Failed to update warehouse");
      return false;
    } finally {
      set({ savingWarehouse: false });
    }
  },

  deleteWarehouse: async (id) => {
    set({ deletingWarehouse: true });
    try {
      const { data } = await api.delete<{ status?: string; message?: string }>(
        warehousePath(id),
      );
      if (data?.status && data.status !== "success") {
        toastApiError(data, "Failed to delete warehouse");
        return false;
      }
      set((state) => ({
        warehouses: state.warehouses.filter((w) => Number(w.id) !== Number(id)),
        selectedWarehouseId:
          state.selectedWarehouseId === String(id)
            ? "all"
            : state.selectedWarehouseId,
      }));
      return true;
    } catch (error) {
      toastApiError(error, "Failed to delete warehouse");
      return false;
    } finally {
      set({ deletingWarehouse: false });
    }
  },

  fetchInventory: async (params) => {
    const page = params?.page ?? 1;
    const search = params?.search?.trim() ?? "";
    const warehouseId = params?.warehouse_id;
    set({ loading: true, error: null, lastQuery: { page, search } });

    try {
      const query: Record<string, string | number> = {
        page,
        search,
        per_page: PAGE_SIZE,
      };
      if (warehouseId != null) {
        query.warehouse_id = warehouseId;
      }
      const { data } = await api.get<InventoryListResponse>(
        INVENTORY_API.getInventory,
        { params: query }
      );

      const paginated = data?.data;
      const rows = paginated?.data ?? [];
      const currentPage = paginated?.current_page ?? 1;
      const lastPage = paginated?.last_page ?? 1;
      const perPage = paginated?.per_page ?? PAGE_SIZE;
      const totalItems = paginated?.total ?? 0;

      set({
        items: rows ?? [],
        currentPage,
        lastPage,
        perPage,
        totalItems,
      });
      return true;
    } catch (error) {
      console.error("Error fetching inventory =>", error);
      set({ error: "Failed to fetch inventory" });
      return false;
    } finally {
      set({ loading: false });
    }
  },

  clearError: () => set({ error: null }),

  fetchInventoryStatistics: async () => {
    set({ loadingStatistics: true, statisticsError: null });
    try {
      const { data } = await api.get<{
        status?: string;
        message?: string;
        data?: InventoryStatistics;
      }>(INVENTORY_API.getStatistics);

      if (data?.status !== "success") {
        toastApiError(data, "Failed to load inventory statistics");
        set({ statisticsError: "Failed to load inventory statistics" });
        return false;
      }
      set({ statistics: data?.data ?? null });
      return true;
    } catch (err) {
      console.error("Error fetching inventory statistics =>", err);
      toastApiError(err, "Failed to load inventory statistics");
      set({ statisticsError: "Failed to load inventory statistics" });
      return false;
    } finally {
      set({ loadingStatistics: false });
    }
  },

  fetchWarehouses: async (params) => {
    set({ loadingWarehouses: true, warehousesError: null });
    try {
      const query: Record<string, number> = {};
      if (params?.per_page) query.per_page = params.per_page;
      const { data } = await api.get<WarehousesResponse>(
        INVENTORY_API.getWarehouses,
        { params: query }
      );

      const payload = data?.data;
      const warehouseRows = Array.isArray(payload)
        ? payload
        : Array.isArray(payload?.items)
          ? payload.items
          : Array.isArray(payload?.warehouses)
            ? payload.warehouses
            : [];

      if (data?.status === "success") {
        set({ warehouses: warehouseRows });
        return true;
      }
      toastApiError(data, "Failed to load warehouses");
      set({ warehousesError: "Failed to load warehouses" });
      return false;
    } catch (err) {
      console.error("Error fetching warehouses =>", err);
      toastApiError(err, "Failed to load warehouses");
      set({ warehousesError: "Failed to load warehouses", warehouses: [] });
      return false;
    } finally {
      set({ loadingWarehouses: false });
    }
  },

  fetchStockByWarehouse: async (params) => {
    const page = params?.page ?? 1;
    const filter = params?.stock_status ?? "all";
    set({ stockLoading: true, stockFilter: filter });
    try {
      const query: Record<string, string | number> = {
        page,
        per_page: STOCK_PAGE_SIZE,
      };
      if (filter === "low_stock" || filter === "out_of_stock") {
        query.stock_status = filter;
      }
      if (filter === "elsewhere") {
        query.stock_status = "out_of_stock";
      }
      const { data } = await api.get(INVENTORY_API.stockByWarehouse, {
        params: query,
      });
      const payload = unwrapStockPayload(data);
      const columns = asList(payload.warehouses)
        .filter(isRecord)
        .map((row) => ({
          id: Number(row.id),
          name: String(row.name ?? ""),
        }))
        .filter((row) => Number.isFinite(row.id) && row.name);
      let items = asList(payload.items)
        .map(mapStockItem)
        .filter((item): item is StockByWarehouseItem => item != null);
      if (filter === "elsewhere") {
        items = items.filter((item) => item.total_units > 0);
      }
      const counts = isRecord(payload.counts) ? payload.counts : {};
      const pagination = isRecord(payload.pagination) ? payload.pagination : {};
      set({
        stockWarehouses: columns,
        stockItems: items,
        stockCounts: {
          all: asCount(counts.all),
          low_stock: asCount(counts.low_stock),
          out_of_stock: asCount(counts.out_of_stock),
        },
        stockPage: asCount(pagination.current_page) || 1,
        stockLastPage: asCount(pagination.last_page) || 1,
        stockTotal: asCount(pagination.total),
        stockLoading: false,
      });
      return true;
    } catch (error) {
      console.error("Error fetching stock by warehouse =>", error);
      set({
        stockItems: [],
        stockLoading: false,
      });
      return false;
    }
  },

  fetchInventorySearch: async (search) => {
    const query = search.trim();
    if (query.length < 2) {
      set({ searchHits: [], searchHitsLoading: false });
      return true;
    }
    set({ searchHitsLoading: true });
    try {
      const { data } = await api.get<InventoryListResponse>(
        INVENTORY_API.getInventory,
        { params: { page: 1, search: query, per_page: 10 } },
      );
      const remote = data?.data?.data ?? [];
      const stockItems = get().stockItems;
      const stockById = new Map(stockItems.map((item) => [item.id, item]));
      const hits: InventorySearchHit[] = [];
      const seen = new Set<number>();
      for (const item of stockItems) {
        if (!matchesStockSearch(item, query)) continue;
        seen.add(item.id);
        hits.push({ ...item });
      }
      for (const item of remote) {
        const stock = stockById.get(item.id);
        if (seen.has(item.id)) {
          hits.forEach((hit, index) => {
            if (hit.id === item.id && item.price != null) {
              hits[index] = { ...hit, price: item.price };
            }
          });
          continue;
        }
        seen.add(item.id);
        hits.push(mapInventorySearchHit(item, stock));
      }
      set({
        searchHits: hits,
        searchHitsLoading: false,
      });
      return true;
    } catch (error) {
      console.error("Error searching inventory =>", error);
      set({ searchHits: [], searchHitsLoading: false });
      return false;
    }
  },
}));
