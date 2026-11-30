import { create } from "zustand";
import api from "@/lib/api";

export interface LeaderboardMember {
  rank: number;
  rank_label?: string;
  rank_change?: string;
  id: number;
  name: string;
  email?: string;
  avatar_url?: string | null;
  position?: string | null;
  team?: { id: number; name: string } | string | null;
  sales_amount?: number;
  orders_count?: number;
  new_customers_count?: number;
  target_amount?: number;
  target_pct?: number;
  total_achieved?: number;
  current_month_achieved?: number;
  change_percent_vs_prev_month?: number;
  target_status?: string;
}

export interface LeaderboardResponse {
  status: string;
  message: string;
  data: {
    period?: string;
    podium?: LeaderboardMember[];
    data: LeaderboardMember[];
    total: number;
    per_page: number;
    current_page: number;
    last_page: number;
  };
}

interface LeaderboardStore {
  members: LeaderboardMember[];
  podium: LeaderboardMember[];
  loading: boolean;
  error: string | null;
  pagination: LeaderboardResponse["data"] | null;
  fetchLeaderboard: (
    page?: number,
    perPage?: number,
    search?: string,
    statusFilter?: string,
    period?: string,
  ) => Promise<void>;
}

export const useLeaderboardStore = create<LeaderboardStore>((set) => ({
  members: [],
  podium: [],
  loading: false,
  error: null,
  pagination: null,
  fetchLeaderboard: async (
    page = 1,
    perPage = 15,
    search,
    statusFilter,
    period,
  ) => {
    set({ loading: true, error: null });
    try {
      const query = new URLSearchParams({
        per_page: String(perPage),
        page: String(page),
      });
      if (search && search.trim()) {
        query.set("search", search.trim());
      }
      if (statusFilter && statusFilter.trim()) {
        query.set("status_filter", statusFilter.trim());
      }
      if (period && period.trim()) {
        query.set("period", period.trim());
      }
      const res = await api.get<LeaderboardResponse>(
        `/api/admin/sales/leaderboard?${query.toString()}`,
      );
      const payload = res.data.data;
      const rows = Array.isArray(payload?.data) ? payload.data : [];
      const podium = Array.isArray(payload?.podium)
        ? payload.podium
        : rows.slice(0, 3);
      set({
        members: rows,
        podium,
        pagination: payload,
        loading: false,
      });
    } catch (error: any) {
      set({
        error: error?.message || "Failed to fetch leaderboard",
        loading: false,
        members: [],
        podium: [],
      });
    }
  },
}));
