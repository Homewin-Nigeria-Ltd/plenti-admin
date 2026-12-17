import { create } from "zustand";
import api from "@/lib/api";

export interface WithdrawalUser {
  id: number;
  name: string;
  email?: string;
  avatar_url?: string | null;
  position?: string | null;
  team?: string | { name?: string } | null;
}

export interface CommissionStat {
  amount: number;
  change_percent: number;
}

export interface CommissionStats {
  status: string;
  message: string;
  data: {
    user: WithdrawalUser;
    period: {
      current_month_start: string;
      current_month_end: string;
      previous_month_start: string;
      previous_month_end: string;
    };
    stats: {
      total_earned: CommissionStat;
      available_balance: CommissionStat;
      paid_out: CommissionStat;
    };
  };
}

export interface WithdrawalPayTo {
  bank?: string;
  bank_name?: string;
  account_name?: string;
  account_number?: string;
  last4?: string;
  [key: string]: unknown;
}

export interface WithdrawalChecks {
  delivered_orders_count?: number;
  since_date?: string;
  since_date_label?: string;
  open_refunds_count?: number;
  in_progress_orders_count?: number;
  pending_commission_amount?: number;
  balance_sufficient?: boolean;
  shortfall_amount?: number;
  bank_details_verified?: boolean;
}

export interface DeclineReason {
  value: string;
  label: string;
}

export interface Withdrawal {
  id: number;
  reference?: string;
  user: WithdrawalUser | null;
  team: any;
  amount: string | number;
  rep_balance?: number;
  balance_after?: number;
  exceeds_balance?: boolean;
  shortfall_amount?: number;
  description?: string;
  status: string;
  display_status?: string;
  pay_to?: WithdrawalPayTo | null;
  checks?: WithdrawalChecks | null;
  decline_reasons?: DeclineReason[];
  suggested_decline_message?: string | null;
  can_approve?: boolean;
  can_decline?: boolean;
  requested_at?: string | null;
  requested_at_human?: string | null;
  approved_by: WithdrawalUser | null;
  rejected_by: WithdrawalUser | null;
  rejection_reason: string | null;
  approved_at: string | null;
  rejected_at: string | null;
}

export interface WithdrawalsSummary {
  waiting_for_review: {
    count: number;
    amount: number;
  };
  paid_this_month: {
    month: string;
    amount: number;
    reps_count: number;
  };
  declined_this_month: {
    month: string;
    count: number;
  };
  average_wait: {
    hours: number;
    target_hours: number;
  };
}

export interface WithdrawalsResponse {
  status: string;
  code: number;
  message: string;
  data: {
    summary?: WithdrawalsSummary;
    current_page: number;
    data: Withdrawal[];
    first_page_url?: string;
    from: number;
    last_page: number;
    last_page_url?: string;
    links?: Array<{
      url: string | null;
      label: string;
      page: number | null;
      active: boolean;
    }>;
    next_page_url?: string | null;
    path?: string;
    per_page: number;
    prev_page_url?: string | null;
    to: number;
    total: number;
  };
  timestamp: string;
}

interface WithdrawalsStore {
  withdrawals: Withdrawal[];
  summary: WithdrawalsSummary | null;
  loading: boolean;
  error: string | null;
  pagination: WithdrawalsResponse["data"] | null;
  withdrawalsRequestKey: string | null;
  commissionStats: CommissionStats["data"] | null;
  commissionStatsRequestKey: string | null;
  statsLoading: boolean;
  acting: boolean;
  fetchWithdrawals: (params?: {
    page?: number;
    perPage?: number;
    userId?: number;
    status?: string;
    search?: string;
    forBadge?: boolean;
  }) => Promise<void>;
  fetchCommissionStats: (userId: number) => Promise<void>;
  fetchWithdrawal: (id: number) => Promise<Withdrawal | null>;
  createWithdrawal: (payload: {
    amount: number;
    description?: string;
  }) => Promise<boolean>;
  approveWithdrawal: (id: number) => Promise<boolean>;
  rejectWithdrawal: (
    id: number,
    reason: string,
    message?: string,
  ) => Promise<boolean>;
}

export const useWithdrawalsStore = create<WithdrawalsStore>((set) => ({
  withdrawals: [],
  summary: null,
  loading: false,
  error: null,
  pagination: null,
  withdrawalsRequestKey: null,
  commissionStats: null,
  commissionStatsRequestKey: null,
  statsLoading: false,
  acting: false,
  fetchWithdrawals: async (params = {}) => {
    const page = params.page ?? 1;
    const perPage = params.perPage ?? 10;
    const userId = params.userId;
    const status = params.status?.trim() || "";
    const search = params.search?.trim() || "";
    const requestKey = `${typeof userId === "number" ? userId : "all"}|${page}|${perPage}|${status}|${search}`;
    const forBadge = Boolean(params.forBadge);
    if (!forBadge) set({ loading: true, error: null });
    try {
      const query = new URLSearchParams({
        per_page: String(perPage),
        page: String(page),
      });
      if (typeof userId === "number") query.set("user_id", String(userId));
      if (status) query.set("status", status);
      if (search) query.set("search", search);
      const res = await api.get<WithdrawalsResponse>(
        `/api/admin/sales/withdrawals?${query.toString()}`,
      );
      const payload = res.data.data;
      set((state) => ({
        withdrawals: forBadge
          ? state.withdrawals
          : Array.isArray(payload?.data)
            ? payload.data
            : [],
        summary: payload?.summary ?? state.summary,
        pagination: forBadge ? state.pagination : payload,
        withdrawalsRequestKey: forBadge ? state.withdrawalsRequestKey : requestKey,
        loading: forBadge ? state.loading : false,
      }));
    } catch (error: any) {
      if (forBadge) return;
      set({
        error: error?.message || "Failed to fetch withdrawals",
        loading: false,
      });
    }
  },
  fetchCommissionStats: async (userId: number) => {
    const requestKey = String(userId);
    let shouldSkip = false;
    set((state) => {
      if (
        state.commissionStatsRequestKey === requestKey &&
        Boolean(state.commissionStats)
      ) {
        shouldSkip = true;
        return state;
      }
      return { statsLoading: true, error: null };
    });
    if (shouldSkip) {
      return;
    }
    try {
      const res = await api.get<CommissionStats>(
        `/api/admin/sales/member-detail/${userId}/commission-stats`,
      );
      set({
        commissionStats: res.data.data,
        commissionStatsRequestKey: requestKey,
        statsLoading: false,
      });
    } catch (error: any) {
      set({
        error: error?.message || "Failed to fetch commission stats",
        statsLoading: false,
      });
    }
  },
  fetchWithdrawal: async (id: number) => {
    try {
      const res = await api.get(`/api/admin/sales/withdrawals/${id}`);
      return (res.data?.data ?? res.data) as Withdrawal;
    } catch {
      return null;
    }
  },
  createWithdrawal: async (payload) => {
    set({ acting: true, error: null });
    try {
      await api.post("/api/admin/sales/withdrawals", payload);
      set({ acting: false, withdrawalsRequestKey: null });
      return true;
    } catch (error: any) {
      set({
        acting: false,
        error: error?.response?.data?.message || "Failed to request withdrawal",
      });
      return false;
    }
  },
  approveWithdrawal: async (id: number) => {
    set({ acting: true, error: null });
    try {
      await api.post(`/api/admin/sales/withdrawals/${id}/approve`);
      set({ acting: false, withdrawalsRequestKey: null });
      return true;
    } catch (error: any) {
      set({
        acting: false,
        error: error?.response?.data?.message || "Failed to approve withdrawal",
      });
      return false;
    }
  },
  rejectWithdrawal: async (id: number, reason: string, message?: string) => {
    set({ acting: true, error: null });
    try {
      await api.post(`/api/admin/sales/withdrawals/${id}/reject`, {
        reason,
        ...(message?.trim() ? { message: message.trim() } : {}),
      });
      set({ acting: false, withdrawalsRequestKey: null });
      return true;
    } catch (error: any) {
      set({
        acting: false,
        error: error?.response?.data?.message || "Failed to decline withdrawal",
      });
      return false;
    }
  },
}));
