import api from "@/lib/api";
import {
  INVENTORY_API,
  inventoryStockTransferPath,
  inventoryTransferApprovePath,
  inventoryTransferReceivePath,
  inventoryTransferRejectPath,
} from "@/data/inventory";
import type {
  AuditLogWarehouse,
  StockTransferDetailResponse,
  TransferHistoryEntry,
  TransferHistoryItem,
  TransferHistoryUser,
  TransferStatusCounts,
  TransfersResponse,
} from "@/types/InventoryTypes";
import { toast } from "sonner";
import { create } from "zustand";

function getApiErrorMessage(err: unknown): string | null {
  if (typeof err !== "object" || err === null) return null;
  const response = (err as { response?: { data?: { message?: unknown } } }).response;
  const msg = response?.data?.message;
  return typeof msg === "string" ? msg : null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function asWarehouse(
  raw: unknown,
  id?: unknown,
): AuditLogWarehouse | undefined {
  if (typeof raw === "string" && raw.trim()) {
    return { id: Number(id) || 0, name: raw.trim() };
  }
  if (isRecord(raw) && (raw.name || raw.id != null)) {
    return {
      id: Number(raw.id ?? id) || 0,
      name: String(raw.name ?? "").trim(),
    };
  }
  return undefined;
}

function asUser(raw: unknown): TransferHistoryUser | undefined {
  if (!isRecord(raw)) return undefined;
  const name = String(raw.name ?? "").trim();
  if (!name && raw.id == null) return undefined;
  return { id: Number(raw.id) || 0, name: name || "Warehouse officer" };
}

function normalizeTransferItems(raw: unknown): TransferHistoryItem[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  return raw.map((item) => {
    if (!isRecord(item)) return {};
    const product = isRecord(item.product)
      ? {
          id: Number(item.product.id) || undefined,
          name:
            typeof item.product.name === "string"
              ? item.product.name
              : undefined,
          sku:
            typeof item.product.sku === "string" || item.product.sku == null
              ? (item.product.sku as string | null | undefined)
              : undefined,
          image_url:
            typeof item.product.image_url === "string"
              ? item.product.image_url
              : null,
        }
      : undefined;
    return {
      transfer_id:
        item.transfer_id == null ? undefined : Number(item.transfer_id),
      quantity: Number(item.quantity ?? item.qty) || 0,
      qty: Number(item.qty ?? item.quantity) || 0,
      received_quantity:
        item.received_quantity == null
          ? null
          : Number(item.received_quantity),
      damaged_quantity:
        item.damaged_quantity == null ? null : Number(item.damaged_quantity),
      short_quantity:
        item.short_quantity == null ? null : Number(item.short_quantity),
      product,
    };
  });
}

export function normalizeTransfer(raw: unknown): TransferHistoryEntry | null {
  if (!isRecord(raw) || raw.id == null) return null;
  const from =
    asWarehouse(
      raw.from_warehouse ?? raw.source_warehouse,
      raw.from_warehouse_id ?? raw.source_warehouse_id,
    ) ?? undefined;
  const to =
    asWarehouse(
      raw.to_warehouse ?? raw.destination_warehouse,
      raw.to_warehouse_id ?? raw.destination_warehouse_id,
    ) ?? undefined;
  const person =
    asUser(raw.transferred_by) ??
    asUser(raw.requested_by) ??
    asUser(raw.created_by);
  const product = isRecord(raw.product)
    ? (raw.product as TransferHistoryEntry["product"])
    : undefined;
  const items = normalizeTransferItems(raw.items);
  const totalUnits =
    Number(raw.total_units) ||
    (items?.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0) ?? 0) ||
    Number(raw.quantity) ||
    0;
  return {
    ...(raw as TransferHistoryEntry),
    id: Number(raw.id),
    quantity: totalUnits,
    total_units: totalUnits,
    products_count:
      Number(raw.products_count) ||
      items?.length ||
      (product ? 1 : 0),
    status: String(raw.status ?? ""),
    status_changed_at:
      typeof raw.status_changed_at === "string" ? raw.status_changed_at : null,
    notes: (raw.notes ?? raw.note) as string | null,
    reason: typeof raw.reason === "string" ? raw.reason : null,
    rejection_reason:
      typeof raw.rejection_reason === "string" ? raw.rejection_reason : null,
    receive_note:
      typeof raw.receive_note === "string" ? raw.receive_note : null,
    vehicle: typeof raw.vehicle === "string" ? raw.vehicle : null,
    created_at: String(raw.created_at ?? ""),
    updated_at: String(raw.updated_at ?? raw.created_at ?? ""),
    sent_at: typeof raw.sent_at === "string" ? raw.sent_at : null,
    received_at: typeof raw.received_at === "string" ? raw.received_at : null,
    product,
    items,
    from_warehouse: from,
    to_warehouse: to,
    source_warehouse: asWarehouse(raw.source_warehouse) ?? from,
    destination_warehouse: asWarehouse(raw.destination_warehouse) ?? to,
    transferred_by: person,
    requested_by: asUser(raw.requested_by) ?? person,
    approved_by: asUser(raw.approved_by) ?? null,
    received_by: asUser(raw.received_by) ?? null,
    rejected_by: asUser(raw.rejected_by) ?? null,
    short_or_damaged: Boolean(raw.short_or_damaged),
    reference:
      typeof raw.reference === "string" ? raw.reference : null,
  };
}

function asCount(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() && Number.isFinite(Number(value))) {
    return Number(value);
  }
  return undefined;
}

function unwrapTransfers(body: unknown): {
  rows: TransferHistoryEntry[];
  lastPage: number;
  total: number;
  statusCounts: TransferStatusCounts | null;
} {
  if (!isRecord(body)) {
    return { rows: [], lastPage: 1, total: 0, statusCounts: null };
  }
  const payload = isRecord(body.data) ? body.data : body;
  const list = Array.isArray(payload.items)
    ? payload.items
    : Array.isArray(payload.data)
      ? payload.data
      : Array.isArray(body.data)
        ? body.data
        : [];
  const paging = isRecord(payload.pagination) ? payload.pagination : payload;
  const rawCounts = isRecord(payload.counts) ? payload.counts : null;
  const statusCounts: TransferStatusCounts | null = rawCounts
    ? {
        all: asCount(rawCounts.all),
        waiting_for_approval: asCount(rawCounts.waiting_for_approval),
        on_the_road: asCount(rawCounts.on_the_road),
        received: asCount(rawCounts.received),
        rejected: asCount(rawCounts.rejected),
      }
    : null;
  const rows = list
    .map(normalizeTransfer)
    .filter((row): row is TransferHistoryEntry => row != null);
  return {
    rows,
    lastPage: Number(paging.last_page) || 1,
    total: Number(paging.total) || rows.length,
    statusCounts,
  };
}

type TransferActionResponse = { status?: string; success?: boolean; message?: string };

export type FetchTransfersParams = {
  page?: number;
  per_page?: number;
  search?: string;
  status?: string;
  from_warehouse_id?: number;
  to_warehouse_id?: number;
};

type TransfersStore = {
  transfers: TransferHistoryEntry[];
  loading: boolean;
  acting: boolean;
  page: number;
  lastPage: number;
  total: number;
  statusCounts: TransferStatusCounts | null;
  waitingForApprovalCount: number | null;
  selectedTransfer: TransferHistoryEntry | null;
  loadingSelected: boolean;
  lastListParams: FetchTransfersParams;
  setPage: (page: number | ((prev: number) => number)) => void;
  fetchTransfers: (params?: FetchTransfersParams | number) => Promise<void>;
  fetchTransferById: (transferId: number) => Promise<TransferHistoryEntry | null>;
  clearSelectedTransfer: () => void;
  refreshTransfers: () => void;
  approveTransfer: (transferId: number, reason?: string) => Promise<boolean>;
  rejectTransfer: (transferId: number, reason: string) => Promise<boolean>;
  receiveTransfer: (
    transferId: number,
    payload?: {
      items?: Array<{
        transfer_id: number;
        received_quantity: number;
        damaged_quantity?: number;
      }>;
      note?: string;
    },
  ) => Promise<boolean>;
};

export const useTransfersStore = create<TransfersStore>((set, get) => ({
  transfers: [],
  loading: false,
  acting: false,
  page: 1,
  lastPage: 1,
  total: 0,
  statusCounts: null,
  waitingForApprovalCount: null,
  selectedTransfer: null,
  loadingSelected: false,
  lastListParams: { page: 1, per_page: 20 },

  setPage: (next) => {
    const current = get().page;
    const page = typeof next === "function" ? next(current) : next;
    set({ page });
  },

  fetchTransfers: async (params) => {
    const previous = get().lastListParams;
    const nextParams: FetchTransfersParams =
      typeof params === "number"
        ? { ...previous, page: params, per_page: previous.per_page ?? 20 }
        : {
            page: params?.page ?? previous.page ?? 1,
            per_page: params?.per_page ?? previous.per_page ?? 20,
            search: params?.search?.trim() || undefined,
            status: params?.status || undefined,
            from_warehouse_id: params?.from_warehouse_id,
            to_warehouse_id: params?.to_warehouse_id,
          };

    set({
      loading: true,
      page: nextParams.page ?? 1,
      lastListParams: nextParams,
    });
    try {
      const query: Record<string, string | number> = {
        page: nextParams.page ?? 1,
        per_page: nextParams.per_page ?? 20,
      };
      if (nextParams.search) query.search = nextParams.search;
      if (nextParams.status) query.status = nextParams.status;
      if (nextParams.from_warehouse_id != null) {
        query.from_warehouse_id = nextParams.from_warehouse_id;
      }
      if (nextParams.to_warehouse_id != null) {
        query.to_warehouse_id = nextParams.to_warehouse_id;
      }

      const { data } = await api.get<TransfersResponse>(
        INVENTORY_API.stockTransfers,
        { params: query },
      );
      const ok = data?.status === "success" || data?.data != null;
      if (ok) {
        const { rows, lastPage, total, statusCounts } = unwrapTransfers(data);
        const waitingForApprovalCount =
          statusCounts?.waiting_for_approval ?? null;
        set({
          transfers: rows,
          lastPage,
          total,
          ...(statusCounts != null
            ? {
                statusCounts,
                waitingForApprovalCount:
                  waitingForApprovalCount ?? get().waitingForApprovalCount,
              }
            : {}),
        });
      } else {
        set({
          transfers: [],
          lastPage: 1,
          total: 0,
          statusCounts: null,
          waitingForApprovalCount: null,
        });
      }
    } catch (err) {
      console.error("Transfers fetch error:", err);
      toast.error("Failed to load transfers");
      set({
        transfers: [],
        lastPage: 1,
        total: 0,
        statusCounts: null,
        waitingForApprovalCount: null,
      });
    } finally {
      set({ loading: false });
    }
  },

  refreshTransfers: () => {
    const previous = get().lastListParams;
    void get().fetchTransfers({ ...previous, page: previous.page ?? 1 });
  },

  clearSelectedTransfer: () => {
    set({ selectedTransfer: null, loadingSelected: false });
  },

  fetchTransferById: async (transferId) => {
    set({ loadingSelected: true });
    try {
      const { data } = await api.get<StockTransferDetailResponse>(
        inventoryStockTransferPath(transferId),
      );
      const payload = isRecord(data) ? data.data ?? data : null;
      const normalized = normalizeTransfer(payload);
      if (!normalized) {
        toast.error("Transfer details not found");
        set({ selectedTransfer: null });
        return null;
      }
      set({ selectedTransfer: normalized });
      set((state) => ({
        transfers: state.transfers.map((row) =>
          row.id === normalized.id ? { ...row, ...normalized } : row,
        ),
      }));
      return normalized;
    } catch (err) {
      console.error("Transfer detail fetch error:", err);
      toast.error(getApiErrorMessage(err) ?? "Failed to load transfer details");
      set({ selectedTransfer: null });
      return null;
    } finally {
      set({ loadingSelected: false });
    }
  },

  approveTransfer: async (transferId, reason) => {
    set({ acting: true });
    try {
      const trimmed = reason?.trim() ?? "";
      const { data } = await api.post<TransferActionResponse>(
        inventoryTransferApprovePath(transferId),
        trimmed ? { reason: trimmed } : {},
      );
      const ok = data?.status === "success" || data?.success === true;
      if (!ok) {
        toast.error(
          typeof data?.message === "string" ? data.message : "Failed to approve transfer",
        );
        return false;
      }
      toast.success("Transfer approved");
      get().refreshTransfers();
      return true;
    } catch (err) {
      console.error("Approve transfer error:", err);
      toast.error(getApiErrorMessage(err) ?? "Failed to approve transfer");
      return false;
    } finally {
      set({ acting: false });
    }
  },

  rejectTransfer: async (transferId, reason) => {
    set({ acting: true });
    try {
      const { data } = await api.post<TransferActionResponse>(
        inventoryTransferRejectPath(transferId),
        { reason: reason.trim() },
      );
      const ok = data?.status === "success" || data?.success === true;
      if (!ok) {
        toast.error(
          typeof data?.message === "string" ? data.message : "Failed to decline transfer",
        );
        return false;
      }
      toast.success("Transfer declined");
      get().refreshTransfers();
      return true;
    } catch (err) {
      console.error("Reject transfer error:", err);
      toast.error(getApiErrorMessage(err) ?? "Failed to decline transfer");
      return false;
    } finally {
      set({ acting: false });
    }
  },

  receiveTransfer: async (transferId, payload) => {
    set({ acting: true });
    try {
      const body: Record<string, unknown> = {};
      if (payload?.items && payload.items.length > 0) {
        body.items = payload.items;
      }
      if (payload?.note?.trim()) body.note = payload.note.trim();

      const { data } = await api.post<TransferActionResponse>(
        inventoryTransferReceivePath(transferId),
        body,
      );
      const ok = data?.status === "success" || data?.success === true;
      if (!ok) {
        toast.error(
          typeof data?.message === "string"
            ? data.message
            : "Failed to receive transfer",
        );
        return false;
      }
      toast.success("Transfer received");
      get().refreshTransfers();
      return true;
    } catch (err) {
      console.error("Receive transfer error:", err);
      toast.error(getApiErrorMessage(err) ?? "Failed to receive transfer");
      return false;
    } finally {
      set({ acting: false });
    }
  },
}));
