import api from "@/lib/api";
import {
  INVENTORY_API,
  inventoryTransferApprovePath,
  inventoryTransferRejectPath,
} from "@/data/inventory";
import type { TransferHistoryEntry, TransfersResponse } from "@/types/InventoryTypes";
import { toast } from "sonner";
import { create } from "zustand";

function getApiErrorMessage(err: unknown): string | null {
  if (typeof err !== "object" || err === null) return null;
  const response = (err as { response?: { data?: { message?: unknown } } }).response;
  const msg = response?.data?.message;
  return typeof msg === "string" ? msg : null;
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
      if (data?.status === "success" && data?.data) {
        set({
          transfers: data.data.data ?? [],
          lastPage: data.data.last_page ?? 1,
          total: data.data.total ?? 0,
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
