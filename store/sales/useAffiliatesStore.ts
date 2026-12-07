import { create } from "zustand";
import api from "@/lib/api";
import { PAGE_SIZE } from "@/lib/constant";
import { num, pickString, unwrapItem, unwrapList } from "@/components/sales/salesView";
import type { SalesAffiliate } from "@/types/sales";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function apiMessage(error: unknown, fallback: string): string {
  if (!isRecord(error)) return fallback;
  const response = isRecord(error.response) ? error.response : null;
  const data = response && isRecord(response.data) ? response.data : null;
  if (data && isRecord(data.errors)) {
    for (const value of Object.values(data.errors)) {
      if (Array.isArray(value) && typeof value[0] === "string" && value[0].trim()) {
        return value[0];
      }
    }
  }
  if (data && typeof data.message === "string" && data.message.trim()) {
    return data.message;
  }
  return fallback;
}

function slugFromName(name: string): string {
  const first = name.trim().split(/\s+/)[0] ?? "";
  return first.toLowerCase().replace(/[^a-z0-9]/g, "") || "affiliate";
}

function handleFrom(raw: Record<string, unknown>, name: string): string {
  const link = pickString(
    raw.download_link,
    raw.link,
    raw.url,
    raw.affiliate_link,
  );
  const fromLink = link.split("/").filter(Boolean).pop() ?? "";
  return (
    pickString(raw.slug, raw.handle, raw.link_handle, raw.code, fromLink) ||
    slugFromName(name)
  );
}

function mapAffiliate(raw: unknown): SalesAffiliate | null {
  if (!isRecord(raw) || raw.id == null) return null;
  const name = pickString(raw.name, raw.full_name) || "Affiliate";
  const handle = handleFrom(raw, name);
  const statusRaw = pickString(raw.status, raw.invite_status) || "active";
  const rate = raw.affiliate_commission_rate;
  return {
    id: num(raw.id),
    user_id: raw.user_id == null ? num(raw.id) : num(raw.user_id),
    name,
    phone: pickString(raw.phone, raw.phone_number) || null,
    email: pickString(raw.email) || null,
    avatar_url: pickString(raw.avatar_url, raw.avatar) || null,
    handle,
    download_link:
      pickString(raw.download_link, raw.link, raw.url, raw.affiliate_link) ||
      `plenti.link/${handle}`,
    installs: num(raw.installs ?? raw.install_count),
    sign_ups: num(raw.sign_ups ?? raw.signups ?? raw.sign_up_count),
    orders_count: num(raw.orders_count),
    earned: num(
      raw.commission_earned ??
        raw.earned ??
        raw.commission ??
        raw.earnings ??
        raw.commission_amount,
    ),
    status: statusRaw,
    is_sales_affiliate: Boolean(raw.is_sales_affiliate ?? true),
    sales_affiliate_since: pickString(raw.sales_affiliate_since) || null,
    affiliate_commission_rate:
      rate == null || rate === "" ? null : num(rate),
    team_name: pickString(raw.team_name) || null,
    pending_withdrawals_count: num(raw.pending_withdrawals_count),
    affiliate_login_url: pickString(raw.affiliate_login_url) || null,
    email_sent: raw.email_sent == null ? undefined : Boolean(raw.email_sent),
  };
}

function toNgPhone(value: string): string {
  const digits = value.replace(/\D/g, "");
  if (!digits) return value.trim();
  if (digits.startsWith("234")) return `+${digits}`;
  if (digits.startsWith("0") && digits.length >= 10) return `+234${digits.slice(1)}`;
  if (digits.length === 10) return `+234${digits}`;
  return value.trim();
}

type AffiliatesState = {
  affiliates: SalesAffiliate[];
  loading: boolean;
  acting: boolean;
  pagination: {
    current_page: number;
    per_page: number;
    total: number;
    last_page?: number;
  } | null;
  fetchAffiliates: (page?: number, perPage?: number, search?: string) => Promise<boolean>;
  createAffiliate: (payload: {
    name: string;
    phone: string;
    email: string;
    slug: string;
  }) => Promise<boolean>;
  makeAffiliate: (userId: number) => Promise<boolean>;
  makeSalesRep: (userId: number) => Promise<boolean>;
  resendInvite: (userId: number) => Promise<boolean>;
};

export const useAffiliatesStore = create<AffiliatesState>((set, get) => ({
  affiliates: [],
  loading: false,
  acting: false,
  pagination: null,

  fetchAffiliates: async (page = 1, perPage = PAGE_SIZE, search = "") => {
    set({ loading: true });
    try {
      const params: Record<string, string | number> = {
        page,
        per_page: perPage,
      };
      if (search.trim()) params.search = search.trim();
      const res = await api.get("/api/admin/sales/affiliates", { params });
      const envelope = res.data;
      const payload =
        envelope?.data && !Array.isArray(envelope.data)
          ? envelope.data
          : envelope;
      const listSource = Array.isArray(payload?.items)
        ? payload.items
        : Array.isArray(payload?.affiliates)
          ? payload.affiliates
          : payload;
      const affiliates = unwrapList(listSource)
        .map(mapAffiliate)
        .filter((item): item is SalesAffiliate => item != null);
      const paging = isRecord(payload?.pagination)
        ? payload.pagination
        : payload;
      set({
        affiliates,
        pagination: {
          current_page: num(
            paging?.current_page ?? payload?.current_page ?? envelope?.current_page,
            page,
          ),
          per_page: num(
            paging?.per_page ?? payload?.per_page ?? envelope?.per_page,
            perPage,
          ),
          total: num(
            paging?.total ?? payload?.total ?? envelope?.total,
            affiliates.length,
          ),
          last_page:
            paging?.last_page ?? payload?.last_page ?? envelope?.last_page,
        },
        loading: false,
      });
      return true;
    } catch {
      set({
        affiliates: [],
        pagination: null,
        loading: false,
      });
      return false;
    }
  },

  createAffiliate: async (payload) => {
    set({ acting: true });
    try {
      const res = await api.post("/api/admin/sales/affiliates", {
        name: payload.name.trim(),
        phone: toNgPhone(payload.phone),
        email: payload.email.trim(),
        slug: payload.slug.trim().toLowerCase(),
      });
      const created = mapAffiliate(unwrapItem(res.data));
      await get().fetchAffiliates();
      if (created && !get().affiliates.some((row) => row.id === created.id)) {
        const pagination = get().pagination;
        set({
          affiliates: [created, ...get().affiliates],
          pagination: pagination
            ? { ...pagination, total: pagination.total + 1 }
            : { current_page: 1, per_page: PAGE_SIZE, total: 1 },
        });
      }
      set({ acting: false });
      return true;
    } catch (error: unknown) {
      set({ acting: false });
      throw new Error(apiMessage(error, "Failed to add affiliate"));
    }
  },

  makeAffiliate: async (userId) => {
    set({ acting: true });
    try {
      await api.post(`/api/admin/sales/affiliates/${userId}/make-affiliate`);
      await get().fetchAffiliates();
      set({ acting: false });
      return true;
    } catch (error: unknown) {
      set({ acting: false });
      throw new Error(apiMessage(error, "Failed to convert to affiliate"));
    }
  },

  makeSalesRep: async (userId) => {
    set({ acting: true });
    try {
      await api.post(`/api/admin/sales/affiliates/${userId}/make-sales-rep`);
      await get().fetchAffiliates();
      set({ acting: false });
      return true;
    } catch (error: unknown) {
      set({ acting: false });
      throw new Error(apiMessage(error, "Failed to switch to sales rep"));
    }
  },

  resendInvite: async (userId) => {
    set({ acting: true });
    try {
      await api.post(`/api/admin/sales/affiliates/${userId}/resend-invite`);
      set({ acting: false });
      return true;
    } catch (error: unknown) {
      set({ acting: false });
      throw new Error(apiMessage(error, "Failed to resend invite email"));
    }
  },
}));
