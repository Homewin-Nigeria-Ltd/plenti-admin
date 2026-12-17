import {
  CATEGORIES_API,
  categoryDeleteCheckPath,
  categoryPath,
  categoryToggleVisibilityPath,
} from "@/data/categories";
import api from "@/lib/api";
import type {
  CategoryDeleteCheck,
  CategoryDeleteCheckResponse,
  CategoryListResponse,
  CategoryMutationResponse,
  CategoryState,
  CreateCategoryRequest,
  UpdateCategoryRequest,
} from "@/types/CategoryTypes";
import type { AdminCategory } from "@/types/ProductTypes";
import { normalizeAdminCategory } from "@/lib/mappers/categories";
import { create } from "zustand";
import { useProductStore } from "@/store/useProductStore";

const CATEGORY_PAGE_SIZE = 100;
const CATEGORY_PAGE_CAP = 20;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function getApiErrorMessage(err: unknown): string | null {
  if (!isRecord(err)) return null;
  const response = (err as { response?: unknown }).response;
  if (!isRecord(response)) return null;
  const data = (response as { data?: unknown }).data;
  if (!isRecord(data)) return null;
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
  return null;
}

function unwrapCategories(payload: CategoryListResponse | undefined): AdminCategory[] {
  const raw = payload?.data;
  const list = Array.isArray(raw)
    ? raw
    : raw && Array.isArray(raw.items)
      ? raw.items
      : raw && Array.isArray(raw.data)
        ? raw.data
        : raw && Array.isArray(raw.categories)
          ? raw.categories
          : [];
  return list.map((item) => normalizeAdminCategory(item));
}

function lastPageOf(payload: CategoryListResponse | undefined): number {
  const last = Number(payload?.pagination?.last_page);
  return Number.isFinite(last) && last > 0 ? last : 1;
}

function withVisibility(
  list: AdminCategory[],
  id: number,
  visible: boolean | undefined,
): AdminCategory[] {
  return list.map((item) => {
    const nextItem =
      item.id === id
        ? { ...item, is_visible: visible ?? item.is_visible === false }
        : item;
    if (!item.subcategories?.length) return nextItem;
    return {
      ...nextItem,
      subcategories: item.subcategories.map((sub) =>
        sub.id === id
          ? { ...sub, is_visible: visible ?? sub.is_visible === false }
          : sub,
      ),
    };
  });
}

function isSuccessStatus(status?: string) {
  if (!status) return true;
  return status === "success";
}

function parseCount(value: unknown): number | null {
  if (value == null || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function unwrapDeleteCheck(
  payload: CategoryDeleteCheckResponse | unknown,
): CategoryDeleteCheck | null {
  if (!isRecord(payload)) return null;
  const raw = isRecord(payload.data) ? payload.data : payload;
  if (!isRecord(raw)) return null;
  return {
    category_id: parseCount(raw.category_id),
    subcategories_count: parseCount(raw.subcategories_count) ?? 0,
    products_count: parseCount(raw.products_count) ?? 0,
    requires_delete_subcategories: Boolean(raw.requires_delete_subcategories),
    requires_delete_products: Boolean(raw.requires_delete_products),
  };
}

async function refreshProductCategories() {
  await useProductStore.getState().fetchCategories();
}

export const useCategoryStore = create<CategoryState>((set, get) => ({
  categories: [],
  parentCategories: [],
  subCategories: [],
  loadingCategories: false,
  creatingCategory: false,
  updatingCategory: false,
  deletingById: {},
  categoriesError: null,
  createCategoryError: null,
  updateCategoryError: null,
  deleteCategoryError: null,
  deleteCheck: null,
  loadingDeleteCheck: false,
  deleteCheckError: null,
  togglingVisibilityId: null,
  detailCategory: null,
  loadingDetail: false,

  fetchCategoryById: async (id, params) => {
    set({ loadingDetail: true });
    try {
      const { data } = await api.get(categoryPath(id), {
        params: {
          page: params?.page ?? 1,
          per_page: params?.per_page ?? 100,
        },
      });
      const payload = isRecord(data) && isRecord(data.data) ? data.data : data;
      if (!isRecord(payload)) {
        set({ loadingDetail: false, detailCategory: null });
        return false;
      }
      const rawCategory = isRecord(payload.category) ? payload.category : payload;
      const pagination = isRecord(payload.pagination) ? payload.pagination : null;
      const rawSubs = Array.isArray(payload.subcategories)
        ? payload.subcategories
        : Array.isArray((rawCategory as { subcategories?: unknown }).subcategories)
          ? (rawCategory as { subcategories: unknown[] }).subcategories
          : [];
      const categoryId = Number((rawCategory as { id?: unknown }).id);
      const subcategories = rawSubs.map((item) => {
        const raw = isRecord(item) ? item : {};
        return normalizeAdminCategory({
          ...(raw as AdminCategory),
          parent_id:
            parseCount(raw.parent_id) ??
            (Number.isFinite(categoryId) ? categoryId : null),
          products_count: parseCount(raw.products_count) ?? 0,
          is_visible: raw.is_visible ?? raw.visible_in_shop,
        } as AdminCategory);
      });
      const category = normalizeAdminCategory({
        ...(rawCategory as AdminCategory),
        subcategories,
        products_count:
          parseCount((rawCategory as { products_count?: unknown }).products_count) ??
          parseCount(payload.products_count) ??
          parseCount(pagination?.total) ??
          0,
        is_visible:
          (rawCategory as { is_visible?: unknown }).is_visible ??
          (rawCategory as { visible_in_shop?: unknown }).visible_in_shop ??
          payload.visible_in_shop,
      } as AdminCategory);
      set((state) => ({
        detailCategory: category,
        loadingDetail: false,
        parentCategories: state.parentCategories.map((item) =>
          item.id === category.id ? { ...item, ...category } : item,
        ),
        subCategories:
          category.parent_id == null
            ? [
                ...state.subCategories.filter(
                  (item) => item.parent_id !== category.id,
                ),
                ...(category.subcategories as AdminCategory[]),
              ]
            : state.subCategories.map((item) =>
                item.id === category.id ? { ...item, ...category } : item,
              ),
      }));
      return true;
    } catch (error: unknown) {
      console.error("Error fetching category =>", error);
      set({ loadingDetail: false });
      return false;
    }
  },

  fetchCategories: async (params) => {
    const search = params?.search?.trim();
    const type = params?.type;
    set({ loadingCategories: true, categoriesError: null });
    try {
      const collected: AdminCategory[] = [];
      let page = 1;
      let lastPage = 1;
      do {
        const { data } = await api.get<CategoryListResponse>(CATEGORIES_API.list, {
          params: {
            page,
            per_page: CATEGORY_PAGE_SIZE,
            ...(search ? { search } : {}),
            ...(type ? { type } : {}),
          },
        });
        collected.push(...unwrapCategories(data));
        lastPage = lastPageOf(data);
        page += 1;
      } while (page <= lastPage && page <= CATEGORY_PAGE_CAP);
      const list = collected;
      if (type === "sub") {
        set({ subCategories: list });
      } else if (type === "parent") {
        set({ parentCategories: list });
      } else {
        set({ categories: list });
      }
      return true;
    } catch (error: unknown) {
      const message = getApiErrorMessage(error) ?? "Failed to fetch categories";
      console.error("Error fetching categories =>", error);
      const empty =
        type === "sub"
          ? { subCategories: [] as AdminCategory[] }
          : type === "parent"
            ? { parentCategories: [] as AdminCategory[] }
            : { categories: [] as AdminCategory[] };
      set({ categoriesError: message, ...empty });
      return false;
    } finally {
      set({ loadingCategories: false });
    }
  },

  fetchDeleteCheck: async (id) => {
    set({ loadingDeleteCheck: true, deleteCheckError: null, deleteCheck: null });
    try {
      const { data } = await api.get<CategoryDeleteCheckResponse>(
        categoryDeleteCheckPath(id),
      );
      const check = unwrapDeleteCheck(data);
      if (!check) {
        set({
          deleteCheckError: "Failed to check category delete requirements",
        });
        return false;
      }
      set({ deleteCheck: check });
      return true;
    } catch (error: unknown) {
      const message =
        getApiErrorMessage(error) ??
        "Failed to check category delete requirements";
      console.error("Error checking category delete =>", error);
      set({ deleteCheckError: message, deleteCheck: null });
      return false;
    } finally {
      set({ loadingDeleteCheck: false });
    }
  },

  clearDeleteCheck: () => {
    set({
      deleteCheck: null,
      loadingDeleteCheck: false,
      deleteCheckError: null,
    });
  },

  createCategory: async (payload: CreateCategoryRequest) => {
    set({ creatingCategory: true, createCategoryError: null });
    try {
      const { data } = await api.post<CategoryMutationResponse>(
        CATEGORIES_API.list,
        payload,
      );
      if (!isSuccessStatus(data?.status)) {
        const message =
          typeof data?.message === "string"
            ? data.message
            : "Failed to create category";
        set({ createCategoryError: message });
        return false;
      }
      await Promise.all([
        get().fetchCategories({ type: "parent" }),
        get().fetchCategories({ type: "sub" }),
      ]);
      const refreshId = payload.parent_id ?? get().detailCategory?.id;
      if (refreshId) void get().fetchCategoryById(refreshId);
      void refreshProductCategories();
      return true;
    } catch (error: unknown) {
      const message = getApiErrorMessage(error) ?? "Failed to create category";
      console.error("Error creating category =>", error);
      set({ createCategoryError: message });
      return false;
    } finally {
      set({ creatingCategory: false });
    }
  },

  updateCategory: async (id: number, payload: UpdateCategoryRequest) => {
    set({ updatingCategory: true, updateCategoryError: null });
    try {
      const { data } = await api.patch<CategoryMutationResponse>(
        categoryPath(id),
        payload,
      );
      if (!isSuccessStatus(data?.status)) {
        const message =
          typeof data?.message === "string"
            ? data.message
            : "Failed to update category";
        set({ updateCategoryError: message });
        return false;
      }
      await Promise.all([
        get().fetchCategories({ type: "parent" }),
        get().fetchCategories({ type: "sub" }),
      ]);
      const refreshId = payload.parent_id ?? get().detailCategory?.id ?? id;
      void get().fetchCategoryById(refreshId);
      void refreshProductCategories();
      return true;
    } catch (error: unknown) {
      const message = getApiErrorMessage(error) ?? "Failed to update category";
      console.error("Error updating category =>", error);
      set({ updateCategoryError: message });
      return false;
    } finally {
      set({ updatingCategory: false });
    }
  },

  deleteCategory: async (id, options) => {
    set((state) => ({
      deletingById: { ...state.deletingById, [id]: true },
      deleteCategoryError: null,
    }));
    try {
      const { data } = await api.delete<CategoryMutationResponse>(
        categoryPath(id),
        {
          params: {
            delete_subcategories: Boolean(options?.delete_subcategories),
            delete_products: Boolean(options?.delete_products),
          },
        },
      );
      if (!isSuccessStatus(data?.status)) {
        const message =
          typeof data?.message === "string"
            ? data.message
            : "Failed to delete category";
        set({ deleteCategoryError: message });
        return false;
      }
      await Promise.all([
        get().fetchCategories({ type: "parent" }),
        get().fetchCategories({ type: "sub" }),
      ]);
      void refreshProductCategories();
      return true;
    } catch (error: unknown) {
      const message = getApiErrorMessage(error) ?? "Failed to delete category";
      console.error("Error deleting category =>", error);
      set({ deleteCategoryError: message });
      return false;
    } finally {
      set((state) => {
        const next = { ...state.deletingById };
        delete next[id];
        return { deletingById: next };
      });
    }
  },

  toggleCategoryVisibility: async (id) => {
    set({ togglingVisibilityId: id });
    try {
      const { data } = await api.patch<CategoryMutationResponse>(
        categoryToggleVisibilityPath(id),
      );
      if (!isSuccessStatus(data?.status)) {
        set({ togglingVisibilityId: null });
        return false;
      }
      const raw = isRecord(data?.data) ? data.data : null;
      const nextVisible =
        raw && typeof raw.is_visible === "boolean" ? raw.is_visible : undefined;
      set((state) => ({
        parentCategories: withVisibility(state.parentCategories, id, nextVisible),
        subCategories: withVisibility(state.subCategories, id, nextVisible),
        categories: withVisibility(state.categories, id, nextVisible),
        detailCategory:
          state.detailCategory && state.detailCategory.id === id
            ? {
                ...state.detailCategory,
                is_visible:
                  nextVisible ?? state.detailCategory.is_visible === false,
              }
            : state.detailCategory
              ? {
                  ...state.detailCategory,
                  subcategories: state.detailCategory.subcategories.map((sub) =>
                    sub.id === id
                      ? {
                          ...sub,
                          is_visible: nextVisible ?? sub.is_visible === false,
                        }
                      : sub,
                  ),
                }
              : state.detailCategory,
        togglingVisibilityId: null,
      }));
      void refreshProductCategories();
      return true;
    } catch (error: unknown) {
      console.error("Error toggling category visibility =>", error);
      set({ togglingVisibilityId: null });
      return false;
    }
  },
}));
