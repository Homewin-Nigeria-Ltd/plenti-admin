import { create } from "zustand";
import { toast } from "sonner";
import api from "@/lib/api";
import {
  HOME_SECTIONS_API,
  homeSectionPath,
  homeSectionProductPath,
  homeSectionProductsPath,
} from "@/data/homeSections";
import type {
  AddHomeSectionProductsBody,
  CreateHomeSectionBody,
  HomeSection,
  HomeSectionDetail,
  HomeSectionDetailResponse,
  HomeSectionMutationResponse,
  HomeSectionPagination,
  HomeSectionsListResponse,
  UpdateHomeSectionBody,
} from "@/types/HomeSectionTypes";

function getApiErrorMessage(err: unknown): string | null {
  if (typeof err !== "object" || err === null) return null;
  const response = (err as { response?: { data?: unknown } }).response;
  const data = response?.data;
  if (typeof data !== "object" || data === null) return null;
  const message = (data as { message?: unknown }).message;
  if (typeof message === "string" && message.trim()) return message;
  return null;
}

function emptyPagination(): HomeSectionPagination {
  return {
    current_page: 1,
    per_page: 20,
    total: 0,
    last_page: 1,
  };
}

function normalizeSection(raw: unknown): HomeSection | null {
  if (typeof raw !== "object" || raw === null) return null;
  const row = raw as Record<string, unknown>;
  const id = Number(row.id);
  if (!Number.isFinite(id) || id <= 0) return null;
  return {
    id,
    name: typeof row.name === "string" ? row.name : `Section #${id}`,
    slug: typeof row.slug === "string" ? row.slug : "",
    products_count: Number(row.products_count) || 0,
  };
}

function normalizeDetail(raw: unknown): HomeSectionDetail | null {
  const base = normalizeSection(raw);
  if (!base) return null;
  const row = raw as Record<string, unknown>;
  const productsRaw =
    typeof row.products === "object" && row.products !== null
      ? (row.products as Record<string, unknown>)
      : null;
  const itemsRaw = Array.isArray(productsRaw?.items) ? productsRaw.items : [];
  const paginationRaw =
    typeof productsRaw?.pagination === "object" && productsRaw.pagination !== null
      ? (productsRaw.pagination as Record<string, unknown>)
      : null;

  return {
    ...base,
    products: {
      items: itemsRaw
        .map((item) => {
          if (typeof item !== "object" || item === null) return null;
          const product = item as Record<string, unknown>;
          const id = Number(product.id);
          if (!Number.isFinite(id) || id <= 0) return null;
          return {
            id,
            name:
              typeof product.name === "string"
                ? product.name
                : `Product #${id}`,
            image_url:
              typeof product.image_url === "string" ? product.image_url : null,
            price:
              product.price == null ? null : Number(product.price),
            stock:
              product.stock == null ? null : Number(product.stock),
            is_active: Boolean(product.is_active ?? true),
            added_at:
              typeof product.added_at === "string" ? product.added_at : null,
          };
        })
        .filter((item): item is NonNullable<typeof item> => item !== null),
      pagination: {
        current_page: Number(paginationRaw?.current_page) || 1,
        per_page: Number(paginationRaw?.per_page) || 20,
        total: Number(paginationRaw?.total) || 0,
        last_page: Number(paginationRaw?.last_page) || 1,
      },
    },
  };
}

type HomeSectionsStore = {
  sections: HomeSection[];
  pagination: HomeSectionPagination;
  loading: boolean;
  saving: boolean;
  addingProducts: boolean;
  deletingId: number | null;
  detail: HomeSectionDetail | null;
  loadingDetail: boolean;
  fetchSections: (page?: number, perPage?: number) => Promise<boolean>;
  fetchSection: (id: number, page?: number, perPage?: number) => Promise<boolean>;
  createSection: (payload: CreateHomeSectionBody) => Promise<HomeSection | null>;
  updateSection: (
    id: number,
    payload: UpdateHomeSectionBody,
  ) => Promise<HomeSection | null>;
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
  addingProducts: false,
  deletingId: null,
  detail: null,
  loadingDetail: false,

  fetchSections: async (page = 1, perPage = 20) => {
    set({ loading: true });
    try {
      const { data } = await api.get<HomeSectionsListResponse>(
        HOME_SECTIONS_API.list,
        { params: { page, per_page: perPage } },
      );
      const payload = data?.data;
      const items = Array.isArray(payload?.items)
        ? payload.items
            .map(normalizeSection)
            .filter((item): item is HomeSection => item !== null)
        : [];
      const pagination = payload?.pagination ?? emptyPagination();
      set({
        sections: items,
        pagination: {
          current_page: Number(pagination.current_page) || page,
          per_page: Number(pagination.per_page) || perPage,
          total: Number(pagination.total) || items.length,
          last_page: Number(pagination.last_page) || 1,
        },
      });
      return true;
    } catch (error) {
      console.error("Home sections fetch error:", error);
      toast.error(getApiErrorMessage(error) ?? "Failed to load home sections");
      set({ sections: [], pagination: emptyPagination() });
      return false;
    } finally {
      set({ loading: false });
    }
  },

  fetchSection: async (id, page = 1, perPage = 20) => {
    set({ loadingDetail: true });
    try {
      const { data } = await api.get<HomeSectionDetailResponse>(
        homeSectionPath(id),
        { params: { page, per_page: perPage } },
      );
      const detail = normalizeDetail(data?.data);
      if (!detail) {
        toast.error("Home section not found");
        set({ detail: null });
        return false;
      }
      set({ detail });
      return true;
    } catch (error) {
      console.error("Home section detail error:", error);
      toast.error(getApiErrorMessage(error) ?? "Failed to load home section");
      set({ detail: null });
      return false;
    } finally {
      set({ loadingDetail: false });
    }
  },

  createSection: async (payload) => {
    set({ saving: true });
    try {
      const { data } = await api.post<HomeSectionMutationResponse>(
        HOME_SECTIONS_API.list,
        payload,
      );
      const created = normalizeSection(data?.data);
      if (!created) {
        toast.error("Could not create home section");
        return null;
      }
      toast.success("Home section created");
      await get().fetchSections(get().pagination.current_page);
      return created;
    } catch (error) {
      console.error("Create home section error:", error);
      toast.error(getApiErrorMessage(error) ?? "Could not create home section");
      return null;
    } finally {
      set({ saving: false });
    }
  },

  updateSection: async (id, payload) => {
    set({ saving: true });
    try {
      const { data } = await api.put<HomeSectionMutationResponse>(
        homeSectionPath(id),
        payload,
      );
      const updated = normalizeSection(data?.data);
      if (!updated) {
        toast.error("Could not update home section");
        return null;
      }
      toast.success("Home section renamed");
      set((state) => ({
        sections: state.sections.map((item) =>
          item.id === id ? { ...item, ...updated } : item,
        ),
        detail:
          state.detail?.id === id
            ? { ...state.detail, ...updated }
            : state.detail,
      }));
      return updated;
    } catch (error) {
      console.error("Update home section error:", error);
      toast.error(getApiErrorMessage(error) ?? "Could not update home section");
      return null;
    } finally {
      set({ saving: false });
    }
  },

  renameSection: async (id, payload) => get().updateSection(id, payload),

  deleteSection: async (id) => {
    set({ deletingId: id });
    try {
      await api.delete(homeSectionPath(id));
      toast.success("Home section deleted");
      if (get().detail?.id === id) set({ detail: null });
      await get().fetchSections(get().pagination.current_page);
      return true;
    } catch (error) {
      console.error("Delete home section error:", error);
      toast.error(getApiErrorMessage(error) ?? "Could not delete home section");
      return false;
    } finally {
      set({ deletingId: null });
    }
  },

  addProducts: async (id, payload) => {
    set({ saving: true, addingProducts: true });
    try {
      const { data } = await api.post<HomeSectionMutationResponse>(
        homeSectionProductsPath(id),
        payload,
      );
      const updated = normalizeSection(data?.data);
      toast.success("Products added");
      if (updated) {
        set((state) => ({
          sections: state.sections.map((item) =>
            item.id === id ? { ...item, ...updated } : item,
          ),
        }));
      }
      await get().fetchSection(id, get().detail?.products.pagination.current_page ?? 1);
      return true;
    } catch (error) {
      console.error("Add home section products error:", error);
      toast.error(getApiErrorMessage(error) ?? "Could not add products");
      return false;
    } finally {
      set({ saving: false, addingProducts: false });
    }
  },

  removeProduct: async (id, productId) => {
    set({ saving: true });
    try {
      const { data } = await api.delete<HomeSectionMutationResponse>(
        homeSectionProductPath(id, productId),
      );
      const updated = normalizeSection(data?.data);
      toast.success("Product removed");
      if (updated) {
        set((state) => ({
          sections: state.sections.map((item) =>
            item.id === id ? { ...item, ...updated } : item,
          ),
          detail:
            state.detail?.id === id
              ? {
                  ...state.detail,
                  ...updated,
                  products: {
                    ...state.detail.products,
                    items: state.detail.products.items.filter(
                      (product) => product.id !== productId,
                    ),
                  },
                }
              : state.detail,
        }));
      } else {
        await get().fetchSection(
          id,
          get().detail?.products.pagination.current_page ?? 1,
        );
      }
      return true;
    } catch (error) {
      console.error("Remove home section product error:", error);
      toast.error(getApiErrorMessage(error) ?? "Could not remove product");
      return false;
    } finally {
      set({ saving: false });
    }
  },

  clearDetail: () => set({ detail: null }),
}));
