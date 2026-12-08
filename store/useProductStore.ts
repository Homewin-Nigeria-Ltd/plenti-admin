import api from "@/lib/api";
import type { Product } from "@/data/products";
import type {
  AdminProductsResponse,
  CreateProductRequest,
  CreateProductResponse,
  ProductExportJob,
  ProductState,
  PublicCategoriesResponse,
  UpdateProductRequest,
  UpdateProductResponse,
} from "@/types/ProductTypes";
import { create } from "zustand";
import { mapAdminProductsToUi } from "@/lib/mappers/products";
import { flattenCategoryOptions, resolveCategoryLabels } from "@/lib/mappers/categories";

const EXPORT_POLL_INTERVAL_MS = 2000;
const EXPORT_POLL_MAX_ATTEMPTS = 90;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function getApiErrorMessage(err: unknown): string | null {
  // axios error shape: { response?: { data?: unknown } }
  if (!isRecord(err)) return null;
  const response = (err as { response?: unknown }).response;
  if (!isRecord(response)) return null;
  const data = (response as { data?: unknown }).data;
  if (!isRecord(data)) return null;
  const message = data.message;
  return typeof message === "string" ? message : null;
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function nullableNumber(value: unknown): number | null {
  if (value == null || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function mapExportJob(raw: unknown): ProductExportJob | null {
  if (!isRecord(raw) || raw.id == null) return null;
  const id = Number(raw.id);
  if (!Number.isFinite(id)) return null;
  return {
    id,
    type: typeof raw.type === "string" ? raw.type : "products",
    status: typeof raw.status === "string" ? raw.status : "pending",
    format: typeof raw.format === "string" ? raw.format : "csv",
    filters: raw.filters ?? [],
    file_path: typeof raw.file_path === "string" ? raw.file_path : null,
    file_name: typeof raw.file_name === "string" ? raw.file_name : null,
    download_url:
      typeof raw.download_url === "string" ? raw.download_url : null,
    user_id: nullableNumber(raw.user_id),
    total_records: nullableNumber(raw.total_records),
    processed_records: nullableNumber(raw.processed_records),
    error_message:
      typeof raw.error_message === "string"
        ? raw.error_message
        : typeof raw.error === "string"
          ? raw.error
          : null,
    completed_at:
      typeof raw.completed_at === "string" ? raw.completed_at : null,
    created_at: typeof raw.created_at === "string" ? raw.created_at : null,
    updated_at: typeof raw.updated_at === "string" ? raw.updated_at : null,
  };
}

function unwrapExportJob(payload: unknown): ProductExportJob | null {
  if (!isRecord(payload)) return null;
  if (isRecord(payload.data)) return mapExportJob(payload.data);
  return mapExportJob(payload);
}

function unwrapExportJobsPage(payload: unknown): {
  jobs: ProductExportJob[];
  currentPage: number;
  lastPage: number;
  total: number;
} {
  if (!isRecord(payload)) {
    return { jobs: [], currentPage: 1, lastPage: 1, total: 0 };
  }
  const root = isRecord(payload.data) ? payload.data : payload;
  const list = Array.isArray(root)
    ? root
    : Array.isArray(root.data)
      ? root.data
      : Array.isArray(root.items)
        ? root.items
        : [];
  const jobs = list
    .map(mapExportJob)
    .filter((job): job is ProductExportJob => job != null)
    .filter((job) => job.type === "products");

  return {
    jobs,
    currentPage: nullableNumber(root.current_page) ?? 1,
    lastPage: nullableNumber(root.last_page) ?? 1,
    total: nullableNumber(root.total) ?? jobs.length,
  };
}

function isExportCompleted(status: string) {
  const key = status.toLowerCase();
  return (
    key === "completed" ||
    key === "complete" ||
    key === "ready" ||
    key === "success" ||
    key === "done"
  );
}

function isExportFailed(status: string) {
  const key = status.toLowerCase();
  return key === "failed" || key === "error" || key === "cancelled";
}

async function downloadExportBlob(
  jobId: number,
  preferredName?: string | null,
): Promise<boolean> {
  const response = await api.get(`/api/admin/exports/${jobId}/download`, {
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
      console.error("Error downloading export =>", parsed);
    } catch {
      console.error("Error downloading export =>", text);
    }
    return false;
  }

  const disposition = response.headers["content-disposition"];
  const fallbackName = preferredName ?? "products.csv";
  const filename = filenameFromDisposition(disposition, fallbackName);
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  return true;
}

export const useProductStore = create<ProductState>((set, get) => ({
  products: [],
  loadingProducts: false,
  loadingCategories: false,
  creatingProduct: false,
  updatingById: {},
  togglingStatusById: {},
  deletingById: {},
  bulkDeleting: false,
  bulkDeleteError: null,
  exportingProducts: false,
  exportPhase: "idle",
  exportJobs: [],
  exportJobsPage: 1,
  exportJobsLastPage: 1,
  exportJobsTotal: 0,
  loadingExportJobs: false,
  exportJobsError: null,
  error: null,
  categoriesError: null,
  createProductError: null,
  updateProductError: null,
  currentPage: 1,
  lastPage: 1,
  totalItems: 0,
  perPage: 20,
  categoryOptions: [],
  categoriesTree: [],
  lastQuery: { page: 1, categoryId: null, search: "" },

  fetchCategories: async () => {
    set({ loadingCategories: true, categoriesError: null });
    try {
      const response = await fetch("/api/categories", {
        method: "GET",
        headers: { Accept: "application/json" },
      });

      if (!response.ok) {
        const err = await response.json().catch(() => null);
        const message =
          typeof err?.message === "string"
            ? err.message
            : "Failed to fetch categories";
        set({ categoriesError: message });
        return false;
      }

      const data = (await response.json()) as PublicCategoriesResponse;
      const categories = Array.isArray(data?.data) ? data.data : [];
      const options = flattenCategoryOptions(categories);

      set((state) => {
        const optionsMap = new Map<number, { id: number; name: string }>(
          state.categoryOptions.map((c) => [c.id, c])
        );
        for (const opt of options) optionsMap.set(opt.id, opt);
        return {
          ...state,
          categoriesTree: categories,
          categoryOptions: Array.from(optionsMap.values()),
          products: state.products.map((p) => {
            const labels = resolveCategoryLabels(
              typeof p.categoryId === "number" ? p.categoryId : null,
              String(p.category),
              categories
            );
            return {
              ...p,
              category: labels.category as Product["category"],
              subCategory: labels.subCategory,
            };
          }),
        };
      });

      return true;
    } catch (e) {
      console.error("Error fetching categories =>", e);
      set({ categoriesError: "Failed to fetch categories" });
      return false;
    } finally {
      set({ loadingCategories: false });
    }
  },

  createProduct: async (payload: CreateProductRequest) => {
    set({ creatingProduct: true, createProductError: null });
    try {
      const { data } = await api.post<CreateProductResponse>(
        "/api/admin/products",
        payload
      );
      if (data?.status !== "success") {
        const message =
          typeof data?.message === "string"
            ? data.message
            : "Failed to create product";
        set({ createProductError: message });
        return false;
      }

      const prevQuery = get().lastQuery;
      await get().fetchProducts({ ...prevQuery, page: 1 });
      return true;
    } catch (error: unknown) {
      const message = getApiErrorMessage(error) ?? "Failed to create product";
      console.error("Error creating product =>", error);
      set({ createProductError: message });
      return false;
    } finally {
      set({ creatingProduct: false });
    }
  },

  updateProduct: async (productId, patch: UpdateProductRequest) => {
    const id = String(productId);
    set((state) => ({
      updatingById: { ...state.updatingById, [id]: true },
      updateProductError: null,
    }));
    try {
      const { data } = await api.put<UpdateProductResponse>(
        `/api/admin/products/${productId}`,
        patch
      );
      if (data?.status !== "success") {
        const message =
          typeof data?.message === "string"
            ? data.message
            : "Failed to update product";
        set({ updateProductError: message });
        return false;
      }

      const { lastQuery } = get();
      await get().fetchProducts(lastQuery);
      return true;
    } catch (error: unknown) {
      const message = getApiErrorMessage(error) ?? "Failed to update product";
      console.error("Error updating product =>", error);
      set({ updateProductError: message });
      return false;
    } finally {
      set((state) => ({
        updatingById: { ...state.updatingById, [id]: false },
      }));
    }
  },

  fetchProducts: async (params) => {
    const page = params?.page ?? 1;
    const categoryIdRaw = params?.categoryId ?? null;
    const categoryId =
      categoryIdRaw && categoryIdRaw > 0 ? categoryIdRaw : null;
    const search = params?.search?.trim() ?? "";
    set({ lastQuery: { page, categoryId, search } });
    set({ loadingProducts: true, error: null });
    try {
      const query: Record<string, string | number> = { page };
      if (categoryId != null) query.category_id = categoryId;
      if (search) query.search = search;

      const { data } = await api.get<AdminProductsResponse>(
        "/api/admin/products",
        {
          params: query,
        }
      );

      const mapped = mapAdminProductsToUi(
        data.data.data,
        get().categoriesTree
      );

      const nextState: Partial<ProductState> = {
        products: mapped,
        currentPage: data.data.current_page ?? 1,
        lastPage: data.data.last_page ?? 1,
        totalItems: data.data.total ?? mapped.length,
        perPage: data.data.per_page ?? 20,
      };

      set((state) => {
        const optionsMap = new Map<number, { id: number; name: string }>(
          state.categoryOptions.map((c) => [c.id, c])
        );
        for (const p of mapped) {
          if (typeof p.categoryId === "number") {
            optionsMap.set(p.categoryId, {
              id: p.categoryId,
              name: p.subCategory || String(p.category),
            });
          }
        }
        return {
          ...state,
          ...nextState,
          categoryOptions: Array.from(optionsMap.values()),
        };
      });

      return true;
    } catch (error) {
      console.error("Error fetching products =>", error);
      set({ error: "Failed to fetch products" });
      return false;
    } finally {
      set({ loadingProducts: false });
    }
  },

  toggleProductStatus: async (productId) => {
    const id = String(productId);
    const existing = get().products.find((p) => String(p.id) === id);
    if (!existing) return false;

    // Optimistic update: flip between "Unavailable" and "Available".
    // (For other statuses like LowStock/OutOfStock, we treat them as "active".)
    const wasUnavailable = existing.status === "Unavailable";
    const optimisticStatus: Product["status"] = wasUnavailable
      ? "Available"
      : "Unavailable";

    set((state) => ({
      togglingStatusById: { ...state.togglingStatusById, [id]: true },
      products: state.products.map((p) =>
        String(p.id) === id ? { ...p, status: optimisticStatus } : p
      ),
    }));

    try {
      await api.patch(`/api/admin/products/${productId}/toggle-status`);
      return true;
    } catch (error) {
      console.error("Error toggling product status =>", error);
      // Revert on failure
      set((state) => ({
        products: state.products.map((p) =>
          String(p.id) === id ? existing : p
        ),
      }));
      return false;
    } finally {
      set((state) => ({
        togglingStatusById: { ...state.togglingStatusById, [id]: false },
      }));
    }
  },

  deleteProduct: async (productId) => {
    const id = String(productId);

    set((state) => ({
      deletingById: { ...state.deletingById, [id]: true },
    }));

    try {
      await api.delete(`/api/admin/products/${productId}`);
      const { lastQuery } = get();
      await get().fetchProducts(lastQuery);

      const { currentPage, lastPage, products } = get();
      if (products.length === 0 && currentPage > 1 && lastPage < currentPage) {
        await get().fetchProducts({ ...lastQuery, page: lastPage });
      }
      return true;
    } catch (error) {
      console.error("Error deleting product =>", error);
      return false;
    } finally {
      set((state) => ({
        deletingById: { ...state.deletingById, [id]: false },
      }));
    }
  },

  bulkDeleteProducts: async (productIds) => {
    const uniqueIds = [
      ...new Set(
        productIds
          .map((id) => Number(id))
          .filter((id) => Number.isFinite(id) && id > 0),
      ),
    ].slice(0, 100);

    if (uniqueIds.length === 0) {
      set({ bulkDeleteError: "Select at least one product" });
      return { ok: false, notFoundIds: [] };
    }

    set({
      bulkDeleting: true,
      bulkDeleteError: null,
    });

    try {
      const { data } = await api.post<unknown>(
        "/api/admin/products/bulk-delete",
        { product_ids: uniqueIds },
      );

      const payload = isRecord(data) ? data : {};
      if (
        typeof payload.status === "string" &&
        payload.status !== "success"
      ) {
        const message =
          typeof payload.message === "string"
            ? payload.message
            : "Failed to delete products";
        set({ bulkDeleteError: message });
        return { ok: false, notFoundIds: [] };
      }

      const nested = isRecord(payload.data) ? payload.data : payload;
      const rawNotFound = nested.not_found_ids;
      const notFoundIds = Array.isArray(rawNotFound)
        ? rawNotFound
            .map((value) => Number(value))
            .filter((id) => Number.isFinite(id))
        : [];

      const { lastQuery } = get();
      await get().fetchProducts(lastQuery);

      const { currentPage, lastPage, products } = get();
      if (products.length === 0 && currentPage > 1 && lastPage < currentPage) {
        await get().fetchProducts({ ...lastQuery, page: lastPage });
      }

      return { ok: true, notFoundIds };
    } catch (error: unknown) {
      const message =
        getApiErrorMessage(error) ?? "Failed to delete products";
      console.error("Error bulk deleting products =>", error);
      set({ bulkDeleteError: message });
      return { ok: false, notFoundIds: [] };
    } finally {
      set({ bulkDeleting: false });
    }
  },

  exportProducts: async () => {
    set({ exportingProducts: true, exportPhase: "creating" });
    try {
      const { data } = await api.post("/api/admin/exports/products", {});
      const job = unwrapExportJob(data);
      if (!job) {
        return {
          ok: false,
          message: getApiErrorMessage({ response: { data } }) ??
            "Failed to start product export",
        };
      }

      set((state) => ({
        exportPhase: "polling",
        exportJobs: [
          job,
          ...state.exportJobs.filter((item) => item.id !== job.id),
        ],
      }));

      let latest = job;
      for (let attempt = 0; attempt < EXPORT_POLL_MAX_ATTEMPTS; attempt += 1) {
        if (isExportCompleted(latest.status)) break;
        if (isExportFailed(latest.status)) {
          return {
            ok: false,
            message:
              latest.error_message ||
              "Product export failed. Try again from export history.",
          };
        }

        await sleep(EXPORT_POLL_INTERVAL_MS);
        const statusRes = await api.get(
          `/api/admin/exports/${job.id}/status`,
        );
        const next = unwrapExportJob(statusRes.data) ?? latest;
        latest = next;
        set((state) => ({
          exportJobs: [
            next,
            ...state.exportJobs.filter((item) => item.id !== next.id),
          ],
        }));
      }

      if (!isExportCompleted(latest.status)) {
        if (isExportFailed(latest.status)) {
          return {
            ok: false,
            message:
              latest.error_message ||
              "Product export failed. Try again from export history.",
          };
        }
        return {
          ok: false,
          message:
            "Export is still processing. Check export history and download when ready.",
        };
      }

      set({ exportPhase: "downloading" });
      const downloaded = await downloadExportBlob(job.id, latest.file_name);
      if (!downloaded) {
        return {
          ok: false,
          message: "Export ready, but download failed. Try again from history.",
        };
      }

      return { ok: true, message: "Products exported" };
    } catch (error: unknown) {
      console.error("Error exporting products =>", error);
      return {
        ok: false,
        message: getApiErrorMessage(error) ?? "Failed to export products",
      };
    } finally {
      set({ exportingProducts: false, exportPhase: "idle" });
    }
  },

  fetchProductExports: async (page = 1) => {
    set({ loadingExportJobs: true, exportJobsError: null });
    try {
      const { data } = await api.get("/api/admin/exports", {
        params: { page, type: "products" },
      });
      const parsed = unwrapExportJobsPage(data);
      set({
        exportJobs: parsed.jobs,
        exportJobsPage: parsed.currentPage,
        exportJobsLastPage: parsed.lastPage,
        exportJobsTotal: parsed.total,
      });
      return true;
    } catch (error: unknown) {
      console.error("Error fetching product exports =>", error);
      set({
        exportJobsError:
          getApiErrorMessage(error) ?? "Failed to load export history",
      });
      return false;
    } finally {
      set({ loadingExportJobs: false });
    }
  },

  downloadProductExport: async (jobId) => {
    try {
      const job = get().exportJobs.find((item) => item.id === jobId);
      return await downloadExportBlob(jobId, job?.file_name);
    } catch (error: unknown) {
      console.error("Error downloading product export =>", error);
      return false;
    }
  },

  deleteProductExport: async (jobId) => {
    try {
      await api.delete(`/api/admin/exports/${jobId}`);
      const { exportJobsPage, exportJobs } = get();
      const nextJobs = exportJobs.filter((job) => job.id !== jobId);
      set({
        exportJobs: nextJobs,
        exportJobsTotal: Math.max(0, get().exportJobsTotal - 1),
      });
      if (nextJobs.length === 0 && exportJobsPage > 1) {
        await get().fetchProductExports(exportJobsPage - 1);
      }
      return true;
    } catch (error: unknown) {
      console.error("Error deleting product export =>", error);
      return false;
    }
  },
}));

function filenameFromDisposition(
  header: unknown,
  fallback: string = "products.csv",
): string {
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
