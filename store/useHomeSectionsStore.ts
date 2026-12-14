import {
  HOME_SECTIONS_API,
  homeSectionPath,
  homeSectionProductPath,
  homeSectionProductsPath,
} from "@/data/homeSections";
import api from "@/lib/api";
import type {
  AddHomeSectionProductsBody,
  CreateHomeSectionBody,
  HomeSection,
  HomeSectionDetail,
  HomeSectionPagination,
  HomeSectionProduct,
  UpdateHomeSectionBody,
} from "@/types/HomeSectionTypes";
import { create } from "zustand";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function getApiErrorMessage(err: unknown): string {
  if (!isRecord(err)) return "Request failed";
  const response = (err as { response?: unknown }).response;
  if (!isRecord(response)) return "Request failed";
  const data = (response as { data?: unknown }).data;
  if (!isRecord(data)) return "Request failed";
  if (typeof data.message === "string" && data.message.trim()) {
    return data.message;
  }
  const errors = data.errors;
  if (isRecord(errors)) {
    for (const value of Object.values(errors)) {
      if (Array.isArray(value) && typeof value[0] === "string") return value[0];
      if (typeof value === "string") return value;
    }
  }
  return "Request failed";
}

function isSuccessStatus(status?: unknown) {
  if (status == null) return true;
  return status === "success";
}

function nullableNumber(value: unknown): number | null {
  if (value == null || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function pickString(...values: unknown[]): string {
  for (const value of values) {
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return "";
}

function emptyPagination(): HomeSectionPagination {
  return { current_page: 1, last_page: 1, per_page: 20, total: 0 };
}

function mapSection(raw: unknown): HomeSection | null {
  if (!isRecord(raw) || raw.id == null) return null;
  const id = Number(raw.id);
  if (!Number.isFinite(id)) return null;
  const name = pickString(raw.name, raw.title, raw.label) || `Section #${id}`;
  return {
    id,
    name,
    slug: pickString(raw.slug) || null,
    products_count:
      nullableNumber(raw.products_count) ??
      nullableNumber(raw.product_count) ??
      (Array.isArray(raw.products) ? raw.products.length : 0),
    created_at: typeof raw.created_at === "string" ? raw.created_at : null,
    updated_at: typeof raw.updated_at === "string" ? raw.updated_at : null,
  };
}

function extractImageUrl(value: unknown): string | null {
  if (typeof value === "string" && value.trim()) return value.trim();
  if (!isRecord(value)) return null;
  for (const key of ["url", "image_url", "original_url", "full_url", "image"]) {
    if (typeof value[key] === "string" && value[key].trim()) {
      return value[key].trim();
    }
  }
  return null;
}

function mapProduct(raw: unknown): HomeSectionProduct | null {
  if (!isRecord(raw)) return null;
  const nested = isRecord(raw.product) ? raw.product : raw;
  const id = Number(raw.product_id ?? nested.id ?? raw.id);
  if (!Number.isFinite(id) || id <= 0) return null;
  const images = Array.isArray(nested.images) ? nested.images : nested.image_urls;
  const firstImage = Array.isArray(images) ? extractImageUrl(images[0]) : null;
  return {
    id,
    name: pickString(nested.name, raw.name) || `Product #${id}`,
    sku: pickString(nested.sku, raw.sku) || null,
    price: nullableNumber(nested.price ?? nested.selling_price ?? raw.price),
    stock: nullableNumber(nested.stock ?? raw.stock),
    image_url:
      extractImageUrl(nested.image_url) ||
      extractImageUrl(nested.image) ||
      firstImage,
    is_active:
      nested.is_active == null && raw.is_active == null
        ? null
        : Boolean(nested.is_active ?? raw.is_active),
    added_at:
      typeof nested.added_at === "string"
        ? nested.added_at
        : typeof raw.added_at === "string"
          ? raw.added_at
          : null,
  };
}

function unwrapList(payload: unknown): {
  items: HomeSection[];
  pagination: HomeSectionPagination;
} {
  const root = isRecord(payload) && isRecord(payload.data) ? payload.data : payload;
  const source = isRecord(root) ? root : {};
  const paginationSource = isRecord(source.pagination) ? source.pagination : source;
  const list = Array.isArray(root)
    ? root
    : Array.isArray(source.items)
      ? source.items
      : Array.isArray(source.data)
        ? source.data
        : Array.isArray(source.sections)
          ? source.sections
          : Array.isArray(payload)
            ? payload
            : [];

  const items = list
    .map(mapSection)
    .filter((item): item is HomeSection => item != null);

  return {
    items,
    pagination: {
      current_page: nullableNumber(paginationSource.current_page) ?? 1,
      last_page: nullableNumber(paginationSource.last_page) ?? 1,
      per_page: nullableNumber(paginationSource.per_page) ?? 20,
      total: nullableNumber(paginationSource.total) ?? items.length,
    },
  };
}

function unwrapProductsPage(raw: Record<string, unknown>): {
  products: HomeSectionProduct[];
  pagination: HomeSectionPagination;
} {
  const productsNode = raw.products;
  const source = isRecord(productsNode) ? productsNode : raw;
  const paginationSource = isRecord(source.pagination)
    ? source.pagination
    : source;
  const productsRaw = Array.isArray(productsNode)
    ? productsNode
    : isRecord(productsNode) && Array.isArray(productsNode.items)
      ? productsNode.items
      : isRecord(productsNode) && Array.isArray(productsNode.data)
        ? productsNode.data
        : Array.isArray(raw.items)
          ? raw.items
          : Array.isArray(source.data)
            ? source.data
            : [];

  const products = productsRaw
    .map(mapProduct)
    .filter((item): item is HomeSectionProduct => item != null);

  return {
    products,
    pagination: {
      current_page: nullableNumber(paginationSource.current_page) ?? 1,
      last_page: nullableNumber(paginationSource.last_page) ?? 1,
      per_page: nullableNumber(paginationSource.per_page) ?? 20,
      total:
        nullableNumber(paginationSource.total) ??
        nullableNumber(raw.products_count) ??
        products.length,
    },
  };
}

function unwrapDetail(payload: unknown): HomeSectionDetail | null {
  if (!isRecord(payload)) return null;
  const raw = isRecord(payload.data) ? payload.data : payload;
  const section = mapSection(raw);
  if (!section) return null;

  const { products, pagination } = unwrapProductsPage(raw);

  return {
    ...section,
    products_count: section.products_count || pagination.total || products.length,
    products,
    products_pagination: pagination,
  };
}

type HomeSectionsStore = {
  sections: HomeSection[];
  pagination: HomeSectionPagination;
  loading: boolean;
  saving: boolean;
  deletingId: number | null;
  error: string | null;
  detail: HomeSectionDetail | null;
  loadingDetail: boolean;
  detailError: string | null;
  addingProducts: boolean;
  removingProductId: number | null;
  fetchSections: (page?: number, perPage?: number) => Promise<boolean>;
  fetchSection: (
    id: number,
    page?: number,
    perPage?: number,
  ) => Promise<HomeSectionDetail | null>;
  createSection: (payload: CreateHomeSectionBody) => Promise<HomeSection | null>;
  renameSection: (
    id: number,
    payload: UpdateHomeSectionBody,
  ) => Promise<HomeSection | null>;
  deleteSection: (id: number) => Promise<boolean>;
  addProducts: (
    id: number,
    payload: AddHomeSectionProductsBody,
  ) => Promise<boolean>;
  removeProduct: (id: number, productId: number) => Promise<boolean>;
  clearDetail: () => void;
};

export const useHomeSectionsStore = create<HomeSectionsStore>((set, get) => ({
  sections: [],
  pagination: emptyPagination(),
  loading: false,
  saving: false,
  deletingId: null,
  error: null,
  detail: null,
  loadingDetail: false,
  detailError: null,
  addingProducts: false,
  removingProductId: null,

  fetchSections: async (page = 1, perPage = 20) => {
    set({ loading: true, error: null });
    try {
      const { data } = await api.get(HOME_SECTIONS_API.list, {
        params: { page, per_page: perPage },
      });
      if (isRecord(data) && !isSuccessStatus(data.status)) {
        set({
          error:
            typeof data.message === "string"
              ? data.message
              : "Failed to load home sections",
          sections: [],
        });
        return false;
      }
      const parsed = unwrapList(data);
      set({
        sections: parsed.items,
        pagination: parsed.pagination,
      });
      return true;
    } catch (error: unknown) {
      set({
        error: getApiErrorMessage(error),
        sections: [],
      });
      return false;
    } finally {
      set({ loading: false });
    }
  },

  fetchSection: async (id, page = 1, perPage = 20) => {
    set({ loadingDetail: true, detailError: null });
    try {
      const { data } = await api.get(homeSectionPath(id), {
        params: { page, per_page: perPage },
      });
      if (isRecord(data) && !isSuccessStatus(data.status)) {
        set({
          detailError:
            typeof data.message === "string"
              ? data.message
              : "Failed to load home section",
          detail: null,
        });
        return null;
      }
      const detail = unwrapDetail(data);
      set({ detail });
      if (!detail) {
        set({ detailError: "Failed to load home section" });
      }
      return detail;
    } catch (error: unknown) {
      set({
        detailError: getApiErrorMessage(error),
        detail: null,
      });
      return null;
    } finally {
      set({ loadingDetail: false });
    }
  },

  createSection: async (payload) => {
    set({ saving: true, error: null });
    try {
      const { data } = await api.post(HOME_SECTIONS_API.list, payload);
      if (isRecord(data) && !isSuccessStatus(data.status)) {
        set({
          error:
            typeof data.message === "string"
              ? data.message
              : "Failed to create home section",
        });
        return null;
      }
      const created = mapSection(
        isRecord(data) && isRecord(data.data) ? data.data : data,
      );
      await get().fetchSections(1, get().pagination.per_page || 20);
      return created;
    } catch (error: unknown) {
      set({ error: getApiErrorMessage(error) });
      return null;
    } finally {
      set({ saving: false });
    }
  },

  renameSection: async (id, payload) => {
    set({ saving: true, error: null });
    try {
      const { data } = await api.put(homeSectionPath(id), payload);
      if (isRecord(data) && !isSuccessStatus(data.status)) {
        set({
          error:
            typeof data.message === "string"
              ? data.message
              : "Failed to rename home section",
        });
        return null;
      }
      const updated = mapSection(
        isRecord(data) && isRecord(data.data) ? data.data : data,
      );
      set((state) => ({
        sections: state.sections.map((section) =>
          section.id === id
            ? { ...section, name: payload.name, ...(updated ?? {}) }
            : section,
        ),
        detail:
          state.detail?.id === id
            ? { ...state.detail, name: payload.name }
            : state.detail,
      }));
      return (
        updated ?? {
          id,
          name: payload.name,
          products_count: get().detail?.products_count ?? 0,
          created_at: get().detail?.created_at ?? null,
          updated_at: get().detail?.updated_at ?? null,
        }
      );
    } catch (error: unknown) {
      set({ error: getApiErrorMessage(error) });
      return null;
    } finally {
      set({ saving: false });
    }
  },

  deleteSection: async (id) => {
    set({ deletingId: id, error: null });
    try {
      const { data } = await api.delete(homeSectionPath(id));
      if (isRecord(data) && !isSuccessStatus(data.status)) {
        set({
          error:
            typeof data.message === "string"
              ? data.message
              : "Failed to delete home section",
        });
        return false;
      }
      set((state) => ({
        sections: state.sections.filter((section) => section.id !== id),
        detail: state.detail?.id === id ? null : state.detail,
      }));
      await get().fetchSections(get().pagination.current_page);
      return true;
    } catch (error: unknown) {
      set({ error: getApiErrorMessage(error) });
      return false;
    } finally {
      set({ deletingId: null });
    }
  },

  addProducts: async (id, payload) => {
    set({ addingProducts: true, detailError: null });
    try {
      const { data } = await api.post(homeSectionProductsPath(id), payload);
      if (isRecord(data) && !isSuccessStatus(data.status)) {
        set({
          detailError:
            typeof data.message === "string"
              ? data.message
              : "Failed to add products",
        });
        return false;
      }
      await get().fetchSection(id, 1, get().detail?.products_pagination.per_page || 20);
      await get().fetchSections(
        get().pagination.current_page,
        get().pagination.per_page || 20,
      );
      return true;
    } catch (error: unknown) {
      set({ detailError: getApiErrorMessage(error) });
      return false;
    } finally {
      set({ addingProducts: false });
    }
  },

  removeProduct: async (id, productId) => {
    set({ removingProductId: productId, detailError: null });
    try {
      const { data } = await api.delete(homeSectionProductPath(id, productId));
      if (isRecord(data) && !isSuccessStatus(data.status)) {
        set({
          detailError:
            typeof data.message === "string"
              ? data.message
              : "Failed to remove product",
        });
        return false;
      }
      const currentPage = get().detail?.products_pagination.current_page ?? 1;
      const remainingOnPage = (get().detail?.products.length ?? 1) - 1;
      const nextPage =
        remainingOnPage <= 0 && currentPage > 1 ? currentPage - 1 : currentPage;
      await get().fetchSection(
        id,
        nextPage,
        get().detail?.products_pagination.per_page || 20,
      );
      await get().fetchSections(
        get().pagination.current_page,
        get().pagination.per_page || 20,
      );
      return true;
    } catch (error: unknown) {
      set({ detailError: getApiErrorMessage(error) });
      return false;
    } finally {
      set({ removingProductId: null });
    }
  },

  clearDetail: () => set({ detail: null, detailError: null }),
}));
