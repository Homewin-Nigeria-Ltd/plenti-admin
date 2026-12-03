import api from "@/lib/api";
import {
  INVENTORY_API,
  inventoryTransferApprovePath,
  inventoryTransferRejectPath,
} from "@/data/inventory";
import type {
  AuditLogWarehouse,
  TransferHistoryEntry,
  TransferHistoryUser,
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

function normalizeTransfer(raw: unknown): TransferHistoryEntry | null {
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
  const items = Array.isArray(raw.items) ? raw.items : undefined;
  return {
    ...(raw as TransferHistoryEntry),
    id: Number(raw.id),
    quantity: Number(raw.quantity) || 0,
    status: String(raw.status ?? ""),
    notes: (raw.notes ?? raw.note) as string | null,
    created_at: String(raw.created_at ?? ""),
    updated_at: String(raw.updated_at ?? raw.created_at ?? ""),
    product,
    items,
    from_warehouse: from,
    to_warehouse: to,
    source_warehouse: asWarehouse(raw.source_warehouse) ?? from,
    destination_warehouse: asWarehouse(raw.destination_warehouse) ?? to,
    transferred_by: person,
    requested_by: asUser(raw.requested_by) ?? person,
  };
}

function unwrapTransfers(body: unknown): {
  rows: TransferHistoryEntry[];
  lastPage: number;
  total: number;
} {
  if (!isRecord(body)) return { rows: [], lastPage: 1, total: 0 };
  const payload = isRecord(body.data) ? body.data : body;
  const list = Array.isArray(payload.items)
    ? payload.items
    : Array.isArray(payload.data)
      ? payload.data
      : Array.isArray(body.data)
        ? body.data
        : [];
  const paging = isRecord(payload.pagination) ? payload.pagination : payload;
  const rows = list
    .map(normalizeTransfer)
    .filter((row): row is TransferHistoryEntry => row != null);
  return {
    rows,
    lastPage: Number(paging.last_page) || 1,
    total: Number(paging.total) || rows.length,
  };
}

type TransferActionResponse = { status?: string; success?: boolean; message?: string };

type TransfersStore = {
  transfers: TransferHistoryEntry[];
  loading: boolean;
  acting: boolean;
  page: number;
  lastPage: number;
  total: number;
  setPage: (page: number | ((prev: number) => number)) => void;
  fetchTransfers: (pageNum: number) => Promise<void>;
  refreshTransfers: () => void;
  approveTransfer: (transferId: number, reason?: string) => Promise<boolean>;
  rejectTransfer: (transferId: number, reason: string) => Promise<boolean>;
};

export const useTransfersStore = create<TransfersStore>((set, get) => ({
  transfers: [],
  loading: false,
  acting: false,
  page: 1,
  lastPage: 1,
  total: 0,

  setPage: (next) => {
    const current = get().page;
    const page = typeof next === "function" ? next(current) : next;
    set({ page });
  },

  fetchTransfers: async (pageNum: number) => {
    set({ loading: true });
    try {
      const { data } = await api.get<TransfersResponse>(INVENTORY_API.transfers, {
        params: { page: pageNum, per_page: 20 },
      });
      const ok = data?.status === "success" || data?.data != null;
      if (ok) {
        const { rows, lastPage, total } = unwrapTransfers(data);
        set({
          transfers: rows,
          lastPage,
          total,
        });
      } else {
        set({ transfers: [] });
      }
    } catch (err) {
      console.error("Transfers fetch error:", err);
      toast.error("Failed to load transfers");
      set({ transfers: [] });
    } finally {
      set({ loading: false });
    }
  },

  refreshTransfers: () => {
    set({ page: 1 });
    get().fetchTransfers(1);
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
      await get().fetchTransfers(get().page);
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
      await get().fetchTransfers(get().page);
      return true;
    } catch (err) {
      console.error("Reject transfer error:", err);
      toast.error(getApiErrorMessage(err) ?? "Failed to decline transfer");
      return false;
    } finally {
      set({ acting: false });
    }
  },
}));
