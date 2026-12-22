import api from "@/lib/api";
import { downloadBlob } from "@/components/sales/salesView";
import type { Product } from "@/data/products";
import type {
  AdminProductsResponse,
  CreateProductExportBody,
  CreateProductRequest,
  CreateProductResponse,
  ProductBulkUploadResult,
  ProductExportFormat,
  ProductExportJob,
  ProductState,
  ProductStatistics,
  PublicCategoriesResponse,
  UpdateProductRequest,
  UpdateProductResponse,
} from "@/types/ProductTypes";
import { create } from "zustand";
import { toastApiError } from "@/lib/apiError";
import { mapAdminProductsToUi } from "@/lib/mappers/products";
import { flattenCategoryOptions, resolveCategoryLabels } from "@/lib/mappers/categories";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function numberOrUndef(value: unknown): number | undefined {
  const n = Number(value);
  return Number.isFinite(n) ? n : undefined;
}

function unwrapData<T>(payload: unknown): T | null {
  if (!isRecord(payload)) return null;
  if (payload.data != null && typeof payload.data === "object") {
    return payload.data as T;
  }
  return payload as T;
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

function axiosBody(error: unknown): unknown {
  if (typeof error !== "object" || error == null || !("response" in error)) {
    return null;
  }
  const response = (error as { response?: { data?: unknown } }).response;
  return response?.data ?? null;
}

function mapBulkError(item: unknown): string {
  if (typeof item === "string" && item.trim()) return item.trim();
  if (!isRecord(item)) return "";
  const row = item.row ?? item.line;
  const message =
    (typeof item.message === "string" && item.message.trim()) ||
    (typeof item.error === "string" && item.error.trim()) ||
    "Invalid row";
  return row != null && String(row).trim()
    ? `Row ${String(row).trim()}: ${message}`
    : message;
}

function mapBulkResult(
  raw: unknown,
  dryRun: boolean,
  ok: boolean,
): ProductBulkUploadResult {
  const envelope = isRecord(raw) ? raw : {};
  const payload =
    isRecord(envelope.data) && !Array.isArray(envelope.data)
      ? envelope.data
      : envelope;
  const errorsRaw = Array.isArray(payload.errors)
    ? payload.errors
    : isRecord(payload.errors)
      ? Object.values(payload.errors).flatMap((value) =>
          Array.isArray(value) ? value : [value],
        )
      : Array.isArray(envelope.errors)
        ? envelope.errors
        : [];
  const errors = errorsRaw.map(mapBulkError).filter(Boolean);
  const created = Number(
    dryRun
      ? (payload.ready_count ?? payload.created_count ?? payload.created ?? 0)
      : (payload.created_count ?? payload.ready_count ?? payload.created ?? 0),
  );
  const skipped = Number(payload.skipped_count ?? payload.skipped ?? 0);
  const failed = Number(
    payload.error_count ?? payload.failed_count ?? errors.length,
  );
  const message =
    (typeof envelope.message === "string" && envelope.message.trim()) ||
    (typeof payload.message === "string" && payload.message.trim()) ||
    (ok
      ? dryRun
        ? "Preview complete"
        : "Products uploaded"
      : "Could not upload products");
  return {
    ok,
    dryRun: Boolean(payload.dry_run ?? dryRun),
    created: Number.isFinite(created) ? created : 0,
    skipped: Number.isFinite(skipped) ? skipped : 0,
    failed: Number.isFinite(failed) ? failed : errors.length,
    message,
    errors,
  };
}

function normalizeExportJob(raw: unknown): ProductExportJob | null {
  if (!isRecord(raw)) return null;
  const id = Number(raw.id ?? raw.export_id);
  if (!Number.isFinite(id) || id <= 0) return null;
  const status =
    typeof raw.status === "string" && raw.status.trim()
      ? raw.status.trim()
      : "pending";
  return {
    id,
    type: typeof raw.type === "string" ? raw.type : undefined,
    format:
      typeof raw.format === "string"
        ? (raw.format as ProductExportFormat | string)
        : undefined,
    status,
    progress_pct: numberOrUndef(raw.progress_pct ?? raw.progress),
    current_step_label:
      typeof raw.current_step_label === "string"
        ? raw.current_step_label
        : typeof raw.step === "string"
          ? raw.step
          : null,
    file_name:
      typeof raw.file_name === "string"
        ? raw.file_name
        : typeof raw.filename === "string"
          ? raw.filename
          : null,
    download_url:
      typeof raw.download_url === "string" ? raw.download_url : null,
    created_at: typeof raw.created_at === "string" ? raw.created_at : null,
    completed_at:
      typeof raw.completed_at === "string" ? raw.completed_at : null,
    error:
      typeof raw.error === "string"
        ? raw.error
        : typeof raw.message === "string" && status === "failed"
          ? raw.message
          : null,
  };
}

function normalizeExportList(payload: unknown): ProductExportJob[] {
  const root = unwrapData<unknown>(payload) ?? payload;
  const list = Array.isArray(root)
    ? root
    : isRecord(root) && Array.isArray(root.data)
      ? root.data
      : isRecord(root) &&
          isRecord(root.data) &&
          Array.isArray((root.data as { data?: unknown }).data)
        ? ((root.data as { data: unknown[] }).data)
        : [];
  return list
    .map((item) => normalizeExportJob(item))
    .filter((job): job is ProductExportJob => job !== null);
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
  bulkUploading: false,
  error: null,
  categoriesError: null,
  currentPage: 1,
  lastPage: 1,
  totalItems: 0,
  perPage: 20,
  categoryOptions: [],
  categoriesTree: [],
  lastQuery: { page: 1, perPage: 20, categoryId: null, search: "" },
  statistics: null,
  loadingStatistics: false,
  exportHistory: [],
  loadingExportHistory: false,
  creatingProductExport: false,
  exportJobs: [],
  exportJobsPage: 1,
  exportJobsLastPage: 1,
  exportJobsTotal: 0,
  loadingExportJobs: false,
  exportJobsError: null,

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

  fetchProductStatistics: async () => {
    set({ loadingStatistics: true });
    try {
      const { data } = await api.get<{
        status?: string;
        data?: ProductStatistics & Record<string, unknown>;
      }>("/api/admin/products/statistics");
      const raw = (data?.data ?? data) as Record<string, unknown> | null;
      if (!raw || typeof raw !== "object") {
        set({ statistics: null, loadingStatistics: false });
        return false;
      }
      const categories = Array.isArray(raw.categories)
        ? raw.categories
        : Array.isArray(raw.by_category)
          ? raw.by_category
          : Array.isArray(raw.category_counts)
            ? raw.category_counts
            : [];
      const statistics: ProductStatistics = {
        total: numberOrUndef(
          raw.total ?? raw.total_products ?? raw.all ?? raw.products_count,
        ),
        published: numberOrUndef(
          raw.active_products ??
            raw.published ??
            raw.published_count ??
            raw.active,
        ),
        unpublished: numberOrUndef(
          raw.inactive_products ??
            raw.unpublished ??
            raw.unpublished_count ??
            raw.inactive,
        ),
        out_of_stock: numberOrUndef(
          raw.out_of_stock_products ??
            raw.out_of_stock ??
            raw.out_of_stock_count,
        ),
        categories: categories as ProductStatistics["categories"],
      };
      set({ statistics, loadingStatistics: false });
      return true;
    } catch (error: unknown) {
      console.error("Error fetching product statistics =>", error);
      set({ statistics: null, loadingStatistics: false });
      return false;
    }
  },

  createProduct: async (payload: CreateProductRequest) => {
    set({ creatingProduct: true });
    try {
      const { data } = await api.post<CreateProductResponse>(
        "/api/admin/products/create",
        payload
      );
      if (data?.status !== "success") {
        toastApiError(data, "Failed to create product");
        return false;
      }

      const prevQuery = get().lastQuery;
      await get().fetchProducts({ ...prevQuery, page: 1 });
      return true;
    } catch (error: unknown) {
      console.error("Error creating product =>", error);
      toastApiError(error, "Failed to create product");
      return false;
    } finally {
      set({ creatingProduct: false });
    }
  },

  updateProduct: async (productId, patch: UpdateProductRequest) => {
    const id = String(productId);
    set((state) => ({
      updatingById: { ...state.updatingById, [id]: true },
    }));
    try {
      const { data } = await api.put<UpdateProductResponse>(
        `/api/admin/products/${productId}`,
        patch
      );
      if (data?.status !== "success") {
        toastApiError(data, "Failed to update product");
        return false;
      }

      const { lastQuery } = get();
      await get().fetchProducts(lastQuery);
      return true;
    } catch (error: unknown) {
      console.error("Error updating product =>", error);
      toastApiError(error, "Failed to update product");
      return false;
    } finally {
      set((state) => ({
        updatingById: { ...state.updatingById, [id]: false },
      }));
    }
  },

  fetchProducts: async (params) => {
    const page = params?.page ?? 1;
    const perPage = params?.perPage ?? get().perPage ?? 20;
    const categoryIdRaw = params?.categoryId ?? null;
    const categoryId =
      categoryIdRaw && categoryIdRaw > 0 ? categoryIdRaw : null;
    const search = params?.search?.trim() ?? "";
    const isActive = params?.isActive;
    const includeInactive = params?.includeInactive;
    const maxStock = params?.maxStock;
    const append = params?.append === true && page > 1;
    set({
      lastQuery: {
        page,
        perPage,
        categoryId,
        search,
        isActive,
        includeInactive,
        maxStock,
        append,
      },
    });
    set({ loadingProducts: !append, error: null });
    try {
      const query: Record<string, string | number | boolean> = {
        page,
        per_page: perPage,
      };
      if (categoryId != null) query.category_id = categoryId;
      if (search) query.search = search;
      if (isActive === true || isActive === 1) query.is_active = 1;
      else if (isActive === false || isActive === 0) query.is_active = 0;
      if (includeInactive === true || includeInactive === 1) {
        query.include_inactive = 1;
      }
      if (typeof maxStock === "number") query.max_stock = maxStock;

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
      const products = append ? [...get().products, ...mapped] : mapped;

      const nextState: Partial<ProductState> = {
        products,
        currentPage: data.data.current_page ?? 1,
        lastPage: data.data.last_page ?? 1,
        totalItems: data.data.total ?? products.length,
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
    if (!existing) {
      toastApiError(null, "Product not found");
      return false;
    }

    const wasUnavailable = existing.status === "Unavailable";
    const optimisticStatus: Product["status"] = wasUnavailable
      ? "Available"
      : "Unavailable";

    set((state) => ({
      togglingStatusById: { ...state.togglingStatusById, [id]: true },
      products: state.products.map((p) =>
        String(p.id) === id ? { ...p, status: optimisticStatus } : p,
      ),
    }));

    const revert = () =>
      set((state) => ({
        products: state.products.map((p) =>
          String(p.id) === id ? existing : p,
        ),
      }));

    try {
      const { data } = await api.patch<unknown>(
        `/api/admin/products/${productId}/toggle-status`,
      );
      if (
        isRecord(data) &&
        typeof data.status === "string" &&
        data.status !== "success"
      ) {
        toastApiError(data, "Failed to update product status");
        revert();
        return false;
      }
      return true;
    } catch (error) {
      console.error("Error toggling product status =>", error);
      toastApiError(error, "Failed to update product status");
      revert();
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
      const { data } = await api.delete<unknown>(
        `/api/admin/products/${productId}`,
      );
      if (
        isRecord(data) &&
        typeof data.status === "string" &&
        data.status !== "success"
      ) {
        toastApiError(data, "Failed to delete product");
        return false;
      }

      const { lastQuery } = get();
      await get().fetchProducts(lastQuery);

      const { currentPage, lastPage, products } = get();
      if (products.length === 0 && currentPage > 1 && lastPage < currentPage) {
        await get().fetchProducts({ ...lastQuery, page: lastPage });
      }
      return true;
    } catch (error) {
      console.error("Error deleting product =>", error);
      toastApiError(error, "Failed to delete product");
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
      toastApiError(null, "Select at least one product");
      return { ok: false, notFoundIds: [] };
    }

    set({ bulkDeleting: true });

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
        toastApiError(payload, "Failed to delete products");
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
      console.error("Error bulk deleting products =>", error);
      toastApiError(error, "Failed to delete products");
      return { ok: false, notFoundIds: [] };
    } finally {
      set({ bulkDeleting: false });
    }
  },

  validateProductBulkUpload: async (file) => {
    set({ bulkUploading: true });
    try {
      const form = new FormData();
      form.append("file", file);
      const { data } = await api.post(
        "/api/admin/products/bulk-upload/validate",
        form,
        {
          headers: { "Content-Type": undefined as unknown as string },
        },
      );
      const result = mapBulkResult(data, true, true);
      set({ bulkUploading: false });
      return result;
    } catch (error: unknown) {
      const result = mapBulkResult(axiosBody(error), true, false);
      set({ bulkUploading: false });
      return result.message || result.errors.length ? result : null;
    }
  },

  bulkUploadProducts: async (file) => {
    set({ bulkUploading: true });
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("skip_errors", "1");
      const { data } = await api.post("/api/admin/products/bulk-upload", form, {
        headers: { "Content-Type": undefined as unknown as string },
      });
      const result = mapBulkResult(data, false, true);
      if (result.created > 0) {
        const prevQuery = get().lastQuery;
        await get().fetchProducts({ ...prevQuery, page: 1 });
        await get().fetchProductStatistics();
      }
      set({ bulkUploading: false });
      return result;
    } catch (error: unknown) {
      const result = mapBulkResult(axiosBody(error), false, false);
      set({ bulkUploading: false });
      return result.message || result.errors.length ? result : null;
    }
  },

  downloadProductBulkTemplate: async () => {
    try {
      const res = await api.get("/api/admin/products/bulk-upload/template", {
        responseType: "blob",
        headers: { Accept: "*/*" },
      });
      const blob =
        res.data instanceof Blob
          ? res.data
          : new Blob([res.data], { type: "text/csv" });
      if (blob.type.includes("application/json")) return false;
      const disposition = res.headers["content-disposition"];
      const match =
        typeof disposition === "string"
          ? disposition.match(/filename\*?=(?:UTF-8''|"?)([^";]+)/i)
          : null;
      const filename = match?.[1]
        ? decodeURIComponent(match[1].replace(/"/g, ""))
        : "products-template.csv";
      downloadBlob(blob, filename, blob.type || "text/csv");
      return true;
    } catch {
      return false;
    }
  },

  fetchExportHistory: async () => {
    set({ loadingExportHistory: true });
    try {
      const { data } = await api.get<unknown>("/api/admin/exports", {
        params: { type: "products" },
      });
      set({ exportHistory: normalizeExportList(data) });
      return true;
    } catch (error) {
      console.error("Error fetching export history =>", error);
      set({
        exportHistory: [],
        exportJobsError: "Failed to load export history",
      });
      toastApiError(error, "Failed to load export history");
      return false;
    } finally {
      set({ loadingExportHistory: false });
    }
  },

  createProductExport: async (body: CreateProductExportBody) => {
    set({ creatingProductExport: true });
    try {
      const payload: Record<string, unknown> = {
        format: body.format,
      };
      if (body.category_id != null && body.category_id > 0) {
        payload.category_id = body.category_id;
      }
      if (body.search?.trim()) payload.search = body.search.trim();
      if (body.is_active !== undefined) payload.is_active = body.is_active;
      if (body.include_inactive !== undefined) {
        payload.include_inactive = body.include_inactive;
      }
      if (body.max_stock !== undefined) payload.max_stock = body.max_stock;

      const { data } = await api.post<unknown>(
        "/api/admin/exports/products",
        payload,
      );
      if (
        isRecord(data) &&
        typeof data.status === "string" &&
        data.status !== "success"
      ) {
        toastApiError(data, "Could not start product export");
        return null;
      }
      const nested = unwrapData<unknown>(data);
      const job = normalizeExportJob(nested) ?? normalizeExportJob(data);
      if (job) {
        set((state) => ({
          exportHistory: [
            job,
            ...state.exportHistory.filter((item) => item.id !== job.id),
          ],
        }));
      }
      return job;
    } catch (error) {
      console.error("Error creating product export =>", error);
      toastApiError(error, "Could not start product export");
      return null;
    } finally {
      set({ creatingProductExport: false });
    }
  },

  createOrdersExport: async (body) => {
    try {
      const { data } = await api.post<unknown>("/api/admin/exports/orders", {
        format: body.format,
      });
      const nested = unwrapData<unknown>(data);
      return normalizeExportJob(nested) ?? normalizeExportJob(data);
    } catch (error) {
      console.error("Error creating orders export =>", error);
      toastApiError(error, "Could not start orders export");
      return null;
    }
  },

  fetchExportStatus: async (exportId) => {
    try {
      const { data } = await api.get<unknown>(
        `/api/admin/exports/${exportId}/status`,
      );
      const nested = unwrapData<unknown>(data);
      const candidate = isRecord(nested)
        ? nested
        : isRecord(data)
          ? data
          : null;
      const job = candidate
        ? normalizeExportJob({ ...candidate, id: candidate.id ?? exportId })
        : null;
      if (job) {
        set((state) => ({
          exportHistory: state.exportHistory.map((item) =>
            item.id === job.id ? { ...item, ...job } : item,
          ),
        }));
      }
      return job;
    } catch (error) {
      console.error("Error fetching export status =>", error);
      return null;
    }
  },

  downloadExport: async (exportId, fileName) => {
    try {
      const response = await api.get(
        `/api/admin/exports/${exportId}/download`,
        {
          responseType: "blob",
          headers: {
            Accept:
              "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel, text/csv, application/octet-stream, */*",
          },
        },
      );
      const blob =
        response.data instanceof Blob
          ? response.data
          : new Blob([response.data]);
      if (blob.type.includes("application/json")) {
        toastApiError(null, "Download failed");
        return false;
      }
      const disposition = response.headers?.["content-disposition"] as
        | string
        | undefined;
      const filename = filenameFromDisposition(
        disposition,
        fileName || `plenti-products-export-${exportId}`,
      );
      downloadBlob(blob, filename, blob.type || "application/octet-stream");
      return true;
    } catch (error) {
      console.error("Error downloading export =>", error);
      toastApiError(error, "Download failed");
      return false;
    }
  },

  deleteExport: async (exportId) => {
    try {
      const { data } = await api.delete<unknown>(
        `/api/admin/exports/${exportId}`,
      );
      if (
        isRecord(data) &&
        typeof data.status === "string" &&
        data.status !== "success"
      ) {
        toastApiError(data, "Could not delete export");
        return false;
      }
      set((state) => {
        const exportHistory = state.exportHistory.filter(
          (item) => item.id !== exportId,
        );
        return {
          exportHistory,
          exportJobs: exportHistory,
          exportJobsTotal: exportHistory.length,
        };
      });
      return true;
    } catch (error) {
      console.error("Error deleting export =>", error);
      toastApiError(error, "Could not delete export");
      return false;
    }
  },

  fetchProductExports: async (page = 1) => {
    set({ loadingExportJobs: true, exportJobsError: null });
    const ok = await get().fetchExportHistory();
    set((state) => ({
      exportJobs: state.exportHistory,
      exportJobsPage: page,
      exportJobsLastPage: 1,
      exportJobsTotal: state.exportHistory.length,
      exportJobsError: ok ? null : state.exportJobsError,
      loadingExportJobs: false,
    }));
    return ok;
  },

  downloadProductExport: async (jobId) => get().downloadExport(jobId),

  deleteProductExport: async (jobId) => get().deleteExport(jobId),
}));
