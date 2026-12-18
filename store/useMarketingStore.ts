import api from "@/lib/api";
import {
  MARKETING_API,
  marketingBannerPath,
  marketingCashbackPath,
  marketingCashbackTogglePath,
  marketingFaqPath,
  marketingFaqSectionPath,
  marketingPromoPath,
  marketingPromoPausePath,
  marketingPromoPausePreviewPath,
  marketingPromoTogglePath,
} from "@/data/marketing";
import type {
  Banner,
  BannerChoiceOption,
  BannerHomeSlots,
  BannerOptions,
  BannerPlacementOption,
  BannerTabs,
  CashbackKpis,
  CashbackOptions,
  CashbackRule,
  CreateBannerRequest,
  CreateBannerResponse,
  CreateCashbackRequest,
  CreateFaqRequest,
  CreatePromoCodeRequest,
  EngagementItem,
  Faq,
  FaqSection,
  MarketingTabCounts,
  MarketingState,
  PromoCode,
  PromoKpis,
  PromoOptions,
  PromoPausePreview,
} from "@/types/MarketingTypes";
import { AxiosError } from "axios";
import { toast } from "sonner";
import { create } from "zustand";
import {
  getApiErrorMessage as getDetailedApiErrorMessage,
  toastApiError,
} from "@/lib/apiError";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function getApiErrorMessage(err: unknown): string | null {
  if (!isRecord(err)) return null;
  const response = (err as { response?: unknown }).response;
  if (!isRecord(response)) return null;
  const data = (response as { data?: unknown }).data;
  if (!isRecord(data)) return null;
  return typeof data.message === "string" ? data.message : null;
}

function isOk(data: { success?: boolean; status?: string } | undefined): boolean {
  if (!data) return false;
  if (data.success === true) return true;
  if (data.status === "success") return true;
  return false;
}

function asList<T>(raw: unknown): T[] {
  if (Array.isArray(raw)) return raw as T[];
  if (isRecord(raw) && Array.isArray(raw.data)) return raw.data as T[];
  if (isRecord(raw) && Array.isArray(raw.items)) return raw.items as T[];
  return [];
}

function num(value: unknown, fallback = 0): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function asIdList(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((id) => num(id)).filter(Boolean);
}

function asStringList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.map(String);
}

function str(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function asStringOptions(raw: unknown): string[] {
  const out: string[] = [];
  for (const item of asList<unknown>(raw)) {
    if (typeof item === "string" && item.trim()) {
      out.push(item.trim());
      continue;
    }
    if (typeof item === "number" && Number.isFinite(item)) {
      out.push(String(item));
      continue;
    }
    if (isRecord(item)) {
      const value = item.value ?? item.key ?? item.id ?? item.slug ?? item.name ?? item.label;
      if (typeof value === "string" && value.trim()) out.push(value.trim());
      else if (typeof value === "number" && Number.isFinite(value)) out.push(String(value));
    }
  }
  return out;
}

function asChoiceOptions(raw: unknown): BannerChoiceOption[] {
  const out: BannerChoiceOption[] = [];
  for (const item of asList<unknown>(raw)) {
    if (typeof item === "string" && item.trim()) {
      out.push({ value: item.trim(), label: item.trim() });
      continue;
    }
    if (!isRecord(item)) continue;
    const value = str(item.value ?? item.key ?? item.slug ?? item.id);
    const label = str(item.label ?? item.name ?? item.title, value);
    if (value) out.push({ value, label: label || value });
  }
  return out;
}

function asPlacementOptions(raw: unknown): BannerPlacementOption[] {
  const out: BannerPlacementOption[] = [];
  for (const item of asList<unknown>(raw)) {
    if (typeof item === "string" && item.trim()) {
      out.push({ value: item.trim(), position: out.length + 1, label: item.trim() });
      continue;
    }
    if (!isRecord(item)) continue;
    const value = str(item.value ?? item.slot ?? item.screen_location ?? item.key);
    const label = str(item.label ?? item.name ?? item.title, value);
    const position = num(item.position ?? item.order, out.length + 1);
    if (value) out.push({ value, position, label: label || value });
  }
  return out;
}

const DEFAULT_IMAGE_HINT =
  "1200 × 400 or larger, JPG or PNG, under 2 MB. Keep text inside the middle 80%.";

function parseImageHint(raw: unknown): string {
  if (typeof raw === "string" && raw.trim()) return raw.trim();
  if (!isRecord(raw)) return DEFAULT_IMAGE_HINT;
  const hint = str(raw.hint ?? raw.description ?? raw.note ?? raw.help_text ?? raw.text);
  if (hint) return hint;
  const minW = num(raw.min_width ?? raw.width);
  const minH = num(raw.min_height ?? raw.height);
  const formats = asStringOptions(raw.formats ?? raw.allowed_formats ?? raw.mime_types)
    .map((item) => item.replace(/^image\//, "").toUpperCase())
    .filter(Boolean);
  const maxKb = num(raw.max_size_kb ?? raw.max_kb);
  const maxBytes = num(raw.max_size ?? raw.max_size_bytes ?? raw.max_file_size);
  const size =
    maxKb >= 1024
      ? `${(maxKb / 1024).toFixed(0)} MB`
      : maxKb
        ? `${maxKb} KB`
        : maxBytes
          ? `${Math.round(maxBytes / (1024 * 1024)) || 2} MB`
          : "2 MB";
  const dims = minW && minH ? `${minW} × ${minH} or larger` : "1200 × 400 or larger";
  const fmt = formats.length ? formats.join(" or ") : "JPG or PNG";
  return `${dims}, ${fmt}, under ${size}. Keep text inside the middle 80%.`;
}

const FALLBACK_PLACEMENTS: BannerPlacementOption[] = [
  { value: "home", position: 1, label: "Home · top" },
  { value: "home", position: 2, label: "Home · second" },
  { value: "home", position: 3, label: "Home · third" },
  { value: "account_screen", position: 1, label: "Account screen" },
];

const FALLBACK_LINK_TYPES: BannerChoiceOption[] = [
  { value: "category", label: "Category" },
  { value: "url", label: "URL" },
  { value: "product", label: "Product" },
  { value: "none", label: "Nothing" },
];

const FALLBACK_AUDIENCES: BannerChoiceOption[] = [
  { value: "all", label: "All customers" },
  { value: "Port Harcourt", label: "Port Harcourt" },
  { value: "Abuja", label: "Abuja" },
  { value: "Kano", label: "Kano" },
];

const FALLBACK_PROMO_DISCOUNT_TYPES: BannerChoiceOption[] = [
  { value: "percentage", label: "Percentage" },
  { value: "fixed", label: "Fixed amount" },
  { value: "free_delivery", label: "Free delivery" },
];

const FALLBACK_PROMO_APPLIES_TO: BannerChoiceOption[] = [
  { value: "all", label: "Everything" },
  { value: "categories", label: "Category" },
  { value: "products", label: "Product" },
];

const FALLBACK_PROMO_AUDIENCES: BannerChoiceOption[] = [
  { value: "all", label: "All customers" },
  { value: "first_order", label: "First order only" },
  { value: "sales_rep_customers", label: "Sales rep customers" },
  { value: "city", label: "Specific city" },
];

const FALLBACK_PROMO_CITIES = ["Port Harcourt", "Abuja", "Kano"];

const FALLBACK_CASHBACK_EXPIRY: { value: number | null; label: string }[] = [
  { value: 14, label: "14 days" },
  { value: 30, label: "30 days" },
  { value: 60, label: "60 days" },
  { value: 90, label: "90 days" },
  { value: null, label: "Never expires" },
];

function normalizeBanner(raw: Record<string, unknown>): Banner {
  const status = str(raw.status, raw.is_active ? "live" : "draft");
  const clicks = num(raw.clicks ?? raw.taps ?? raw.total_clicks);
  const tapRate = num(raw.tap_rate_pct ?? raw.tap_rate);
  const startsIn =
    raw.starts_in_days == null || raw.starts_in_days === ""
      ? null
      : num(raw.starts_in_days);
  return {
    id: num(raw.id),
    title: str(raw.title),
    slot: str(raw.slot, str(raw.screen_location, "home")),
    status,
    image_url: str(raw.image_url),
    target_cities: Array.isArray(raw.target_cities)
      ? raw.target_cities.map(String)
      : [],
    views: num(raw.views),
    taps: clicks,
    tap_rate: tapRate,
    clicks,
    tap_rate_pct: tapRate,
    redirect_url: (raw.redirect_url ?? raw.link_url) as string | null,
    starts_at: (raw.starts_at as string) ?? (raw.start_date as string) ?? null,
    ends_at: (raw.ends_at as string) ?? (raw.end_date as string) ?? null,
    is_active: Boolean(raw.is_active ?? (status === "live" || status === "active")),
    subheading: (raw.subheading as string) ?? null,
    description: (raw.description as string) ?? null,
    link_url: (raw.link_url as string) ?? null,
    screen_location: (raw.screen_location as string) ?? str(raw.slot),
    banner_type: str(raw.banner_type, "Main"),
    link_type: str(raw.link_type, "url"),
    link_id: raw.link_id == null ? null : num(raw.link_id),
    position: num(raw.position),
    total_clicks: num(raw.total_clicks ?? clicks),
    clicks_per_day: num(raw.clicks_per_day),
    created_at: str(raw.created_at) || undefined,
    placement_label: str(raw.placement_label) || undefined,
    schedule_label: str(raw.schedule_label) || undefined,
    audience_label: str(raw.audience_label) || undefined,
    starts_in_days: startsIn,
  };
}

function normalizePromo(raw: Record<string, unknown>): PromoCode {
  const discountType = str(raw.discount_type, str(raw.type, "percentage"));
  const type = discountType === "fixed_amount" || discountType === "fixed" ? "fixed" : "percentage";
  const value = num(raw.discount_value ?? raw.value);
  const used = num(raw.redemptions_count ?? raw.used_count);
  const status = str(raw.status, raw.is_active ? "active" : "inactive");
  return {
    id: num(raw.id),
    code: str(raw.code),
    type,
    discount_type: discountType,
    value,
    discount_value: value,
    min_order_amount: num(raw.min_order_amount),
    max_discount_amount: raw.max_discount_amount == null ? null : num(raw.max_discount_amount),
    usage_limit: num(raw.usage_limit),
    used_count: used,
    redemptions_count: used,
    per_user_limit:
      raw.max_uses_per_user == null && raw.per_user_limit == null
        ? null
        : num(raw.max_uses_per_user ?? raw.per_user_limit),
    expiry_date: (raw.expires_at as string) ?? (raw.expiry_date as string) ?? null,
    starts_at: (raw.starts_at as string) ?? (raw.start_date as string) ?? null,
    expires_at: (raw.expires_at as string) ?? (raw.expiry_date as string) ?? null,
    description: (raw.description as string) ?? null,
    is_active: Boolean(raw.is_active ?? status === "active"),
    status,
    created_by: raw.created_by == null ? undefined : num(raw.created_by),
    created_at: str(raw.created_at) || undefined,
    updated_at: str(raw.updated_at) || undefined,
    applies_to: str(raw.applies_to) || undefined,
    category_ids: asIdList(raw.applicable_category_ids ?? raw.category_ids),
    product_ids: asIdList(raw.applicable_product_ids ?? raw.product_ids),
    audience: str(raw.audience_type ?? raw.audience ?? raw.customer_segment) || undefined,
    cities: asStringList(raw.audience_cities ?? raw.cities),
    can_combine_with_cashback: Boolean(
      raw.can_combine_with_cashback ?? raw.stackable_with_cashback,
    ),
    discount_label: str(raw.discount_label) || undefined,
    scope_label: str(raw.scope_label) || undefined,
    used_label: str(raw.used_label) || undefined,
    usage_pct: num(raw.usage_pct),
    valid_label: str(raw.valid_label) || undefined,
  };
}

function normalizeFaq(raw: Record<string, unknown>): Faq {
  const helpfulRaw = raw.helpful_percentage;
  return {
    id: num(raw.id),
    section_id: raw.section_id == null ? undefined : num(raw.section_id),
    section_name: str(raw.section_name) || undefined,
    question: str(raw.question),
    answer: str(raw.answer),
    category: str(raw.category ?? raw.section_name),
    position: num(raw.position ?? raw.sort_order),
    sort_order: num(raw.position ?? raw.sort_order),
    is_active: Boolean(raw.is_active ?? raw.is_published ?? true),
    is_published: Boolean(
      raw.show_in_help_screen ?? raw.is_published ?? raw.is_active ?? true,
    ),
    status: str(raw.status) || undefined,
    show_in_help_screen: Boolean(raw.show_in_help_screen ?? raw.is_published ?? true),
    used_by_chatbot: Boolean(raw.used_by_chatbot),
    views_count: num(raw.views_count),
    views_label: str(raw.views_label) || undefined,
    helpful_count: num(raw.helpful_count),
    not_helpful_count: num(raw.not_helpful_count),
    helpful_percentage:
      helpfulRaw == null || helpfulRaw === "" ? null : num(helpfulRaw),
    helpful_label: str(raw.helpful_label) || null,
    updated_label: str(raw.updated_label) || null,
    created_at: str(raw.created_at) || undefined,
    updated_at: str(raw.updated_at) || undefined,
  };
}

const emptyTabCounts: MarketingTabCounts = {
  banners: 0,
  promo_codes: 0,
  cashback: 0,
  faqs: 0,
};

function parseTabCounts(raw: unknown): MarketingTabCounts {
  if (!isRecord(raw)) return emptyTabCounts;
  return {
    banners: num(raw.banners),
    promo_codes: num(raw.promo_codes ?? raw.promoCodes),
    cashback: num(raw.cashback),
    faqs: num(raw.faqs),
  };
}

function normalizeSection(raw: Record<string, unknown>): FaqSection {
  const name = str(raw.name ?? raw.title);
  return {
    id: num(raw.id),
    title: name,
    name,
    slug: str(raw.slug) || undefined,
    sort_order: num(raw.position ?? raw.sort_order),
    questions_count: num(raw.faqs_count ?? raw.questions_count),
    is_active: Boolean(raw.is_active ?? true),
  };
}

function asCategoryOptions(raw: unknown): { id: number; name: string }[] {
  const out: { id: number; name: string }[] = [];
  for (const item of asList<unknown>(raw)) {
    if (typeof item === "string" && item.trim()) {
      out.push({ id: out.length + 1, name: item.trim() });
      continue;
    }
    if (!isRecord(item)) continue;
    const id = num(item.id ?? item.scope_id ?? item.category_id);
    const name = str(item.name ?? item.title ?? item.label);
    if (id && name) out.push({ id, name });
  }
  return out;
}

function normalizeCashback(raw: Record<string, unknown>): CashbackRule {
  const title = str(raw.title ?? raw.name);
  return {
    id: num(raw.id),
    name: title,
    title,
    percentage: num(raw.percentage ?? raw.reward_value),
    reward_type: str(raw.reward_type, "percentage"),
    reward_value: num(raw.reward_value ?? raw.percentage),
    max_cap: num(raw.max_cap ?? raw.max_cashback_amount),
    max_cashback_amount: num(raw.max_cashback_amount ?? raw.max_cap),
    min_order_amount: num(raw.min_order_amount ?? raw.min_spend),
    min_spend: num(raw.min_spend ?? raw.min_order_amount),
    min_quantity: raw.min_quantity == null ? undefined : num(raw.min_quantity),
    monthly_budget: num(raw.monthly_budget),
    paid_this_month: num(raw.paid_this_month ?? raw.paid),
    budget_used: num(raw.budget_used),
    starts_at: (raw.starts_at as string) ?? null,
    ends_at: (raw.ends_at as string) ?? null,
    is_active: Boolean(raw.is_active),
    description: (raw.description as string) ?? null,
    scope_type: str(raw.scope_type) || undefined,
    scope_id: raw.scope_id == null ? undefined : num(raw.scope_id),
    target_cities: Array.isArray(raw.target_cities)
      ? raw.target_cities.map(String)
      : undefined,
    expiry_days: raw.expiry_days == null || raw.expiry_days === "" ? null : num(raw.expiry_days),
    auto_pause_on_budget_exhausted: Boolean(raw.auto_pause_on_budget_exhausted),
    budget_pct: num(raw.budget_pct),
    budget_label: str(raw.budget_label) || undefined,
    status: str(raw.status) || undefined,
    paused_at: (raw.paused_at as string) ?? null,
    paused_at_label: str(raw.paused_at_label) || undefined,
  };
}

function asExpiryOptions(raw: unknown): { value: number | null; label: string }[] {
  const out: { value: number | null; label: string }[] = [];
  for (const item of asList<unknown>(raw)) {
    if (!isRecord(item)) continue;
    const label = str(item.label);
    if (!label) continue;
    const value =
      item.value == null || item.value === "" ? null : num(item.value);
    out.push({ value, label });
  }
  return out;
}

const emptyBannerTabs: BannerTabs = {
  all: 0,
  live: 0,
  scheduled: 0,
  draft: 0,
  ended: 0,
  active: 0,
  expired: 0,
};
const emptyHomeSlots: BannerHomeSlots = { max: 5, used: 0 };
const emptyPromoKpis: PromoKpis = {
  total_codes: 0,
  active_codes: 0,
  scheduled_count: 0,
  total_redemptions: 0,
  total_discount_given: 0,
  used_in_month: 0,
  used_change_percent: 0,
  average_per_order: 0,
  orders_with_code_amount: 0,
  revenue_share_percent: 0,
};
const emptyCashbackKpis: CashbackKpis = {
  paid: 0,
  customers_count: 0,
  unused: 0,
  expiring_this_month: 0,
  spent: 0,
  return_rate_pct: 0,
  monthly_budget_left: 0,
};

export const useMarketingStore = create<MarketingState>((set, get) => ({
  banners: [],
  bannerTabs: emptyBannerTabs,
  homeSlots: emptyHomeSlots,
  bannerOptions: {
    slots: [],
    placements: [],
    target_cities: [],
    audiences: [],
    statuses: [],
    link_types: [],
    link_type_options: [],
    image_hint: DEFAULT_IMAGE_HINT,
  },
  loadingBanners: false,
  bannersError: null,
  creatingBanner: false,
  createBannerError: null,
  updatingBanner: false,
  updateBannerError: null,
  deletingBanner: false,
  deleteBannerError: null,

  promoCodes: [],
  promoKpis: emptyPromoKpis,
  promoOptions: {
    suggested_code: "",
    discount_types: [],
    customer_segments: [],
    applies_to_options: [],
    audiences: [],
    cities: [],
    categories: [],
    products: [],
  },
  promoMeta: { current_page: 1, per_page: 15, total: 0 },
  loadingPromoCodes: false,
  promoCodesError: null,
  creatingPromoCode: false,
  createPromoCodeError: null,
  updatingPromoCode: false,
  updatePromoCodeError: null,
  deletingPromoCode: false,
  deletePromoCodeError: null,
  pausingPromo: false,

  faqs: [],
  faqSections: [],
  tabCounts: emptyTabCounts,
  activeFaqSectionId: null,
  loadingFaqs: false,
  faqsError: null,
  creatingFaq: false,
  createFaqError: null,
  updatingFaq: false,
  updateFaqError: null,
  deletingFaq: false,
  deleteFaqError: null,

  cashbackRules: [],
  cashbackKpis: emptyCashbackKpis,
  cashbackOptions: {
    reward_types: [],
    reward_type_options: [],
    scope_types: [],
    eligible_segments: [],
    categories: [],
    products: [],
    brands: [],
    cities: [],
    payment_methods: [],
    expiry_options: [],
  },
  loadingCashback: false,
  cashbackError: null,
  creatingCashback: false,
  updatingCashback: false,

  engagement: [],
  loadingEngagement: false,
  engagementError: null,

  fetchMarketingBanners: async (page = 1, search, extra) => {
    set({ loadingBanners: true, bannersError: null });
    try {
      const params: Record<string, string | number> = { page, per_page: 20 };
      if (search?.trim()) params.search = search.trim();
      const status = extra?.status || "all";
      const mapped =
        status === "active" ? "live" : status === "expired" ? "ended" : status;
      params.status = mapped;
      if (extra?.slot) params.screen_location = extra.slot;
      const { data } = await api.get<Record<string, unknown>>(MARKETING_API.banners, {
        params,
      });
      const payload = isRecord(data) ? data : {};
      const inner = isRecord(payload.data) ? payload.data : payload;
      const list = asList<Record<string, unknown>>(inner).map((row) =>
        normalizeBanner(isRecord(row) ? row : {}),
      );
      const countsRaw = (isRecord(inner.status_counts)
        ? inner.status_counts
        : isRecord(inner.tabs)
          ? inner.tabs
          : isRecord(payload.tabs)
            ? payload.tabs
            : {}) as Record<string, unknown>;
      const live = num(countsRaw.live ?? countsRaw.active);
      const ended = num(countsRaw.ended ?? countsRaw.expired);
      const bannerTabs: BannerTabs = {
        all: num(countsRaw.all, list.length),
        live,
        scheduled: num(countsRaw.scheduled),
        draft: num(countsRaw.draft),
        ended,
        active: live,
        expired: ended,
      };
      const slotsRaw = isRecord(inner.home_slots) ? inner.home_slots : {};
      const homeSlots: BannerHomeSlots = {
        max: num(slotsRaw.max, 5),
        used: num(slotsRaw.used),
      };
      const next: Partial<{
        banners: Banner[];
        bannerTabs: BannerTabs;
        homeSlots: BannerHomeSlots;
        tabCounts: MarketingTabCounts;
      }> = { banners: list, bannerTabs, homeSlots };
      if (inner.tab_counts != null) {
        next.tabCounts = parseTabCounts(inner.tab_counts);
      }
      set(next);
      return true;
    } catch (error: unknown) {
      const message = getApiErrorMessage(error) ?? "Failed to fetch banners";
      set({ bannersError: message });
      return false;
    } finally {
      set({ loadingBanners: false });
    }
  },

  fetchBannerOptions: async () => {
    try {
      const { data } = await api.get<Record<string, unknown>>(MARKETING_API.bannerOptions);
      const inner = isRecord(data?.data) ? data.data : data;
      const record = inner && isRecord(inner) ? inner : {};
      const placements = asPlacementOptions(
        record.placements ?? record.slots ?? record.where_it_shows,
      );
      const linkTypeOptions = asChoiceOptions(
        record.link_types ?? record.tapping_opens ?? record.linkTypes,
      );
      const audiences = asChoiceOptions(
        record.target_audiences ??
          record.audiences ??
          record.who_sees_it ??
          record.target_cities,
      );
      const resolvedPlacements = placements.length ? placements : FALLBACK_PLACEMENTS;
      const resolvedLinkTypes = linkTypeOptions.length ? linkTypeOptions : FALLBACK_LINK_TYPES;
      const resolvedAudiences = audiences.length ? audiences : FALLBACK_AUDIENCES;
      const options: BannerOptions = {
        placements: resolvedPlacements,
        slots: Array.from(new Set(resolvedPlacements.map((item) => item.value))),
        audiences: resolvedAudiences,
        target_cities: resolvedAudiences
          .filter((item) => !["all", "all_customers", "everyone"].includes(item.value.toLowerCase()))
          .map((item) => item.label || item.value),
        statuses: asStringOptions(record.statuses),
        link_type_options: resolvedLinkTypes,
        link_types: resolvedLinkTypes.map((item) => item.value),
        image_hint: parseImageHint(
          record.image_constraints ?? record.image ?? record.constraints ?? record.image_hint,
        ),
      };
      set({ bannerOptions: options });
    } catch {
      set({
        bannerOptions: {
          placements: FALLBACK_PLACEMENTS,
          slots: FALLBACK_PLACEMENTS.map((item) => item.value),
          audiences: FALLBACK_AUDIENCES,
          target_cities: FALLBACK_AUDIENCES.filter((item) => item.value !== "all").map(
            (item) => item.label,
          ),
          statuses: ["draft", "active", "scheduled", "inactive"],
          link_type_options: FALLBACK_LINK_TYPES,
          link_types: FALLBACK_LINK_TYPES.map((item) => item.value),
          image_hint: DEFAULT_IMAGE_HINT,
        },
      });
    }
  },

  createBanner: async (payload: CreateBannerRequest) => {
    set({ creatingBanner: true, createBannerError: null });
    try {
      const { data } = await api.post<CreateBannerResponse>(MARKETING_API.banners, payload);
      if (!isOk(data) && data?.data == null) {
        const message = typeof data?.message === "string" ? data.message : "Failed to create banner";
        set({ createBannerError: message });
        return false;
      }
      await get().fetchMarketingBanners();
      return true;
    } catch (error: unknown) {
      const message = getApiErrorMessage(error) ?? "Failed to create banner";
      set({ createBannerError: message });
      toast.error(message);
      return false;
    } finally {
      set({ creatingBanner: false });
    }
  },

  updateBanner: async (id, payload) => {
    set({ updatingBanner: true, updateBannerError: null });
    try {
      const { data } = await api.patch<{ status?: string; success?: boolean; message?: string }>(
        marketingBannerPath(id),
        payload,
      );
      if (!isOk(data) && data?.message && data.status === "error") {
        set({ updateBannerError: data.message });
        return false;
      }
      await get().fetchMarketingBanners();
      return true;
    } catch (error: unknown) {
      const message = getApiErrorMessage(error) ?? "Failed to update banner";
      set({ updateBannerError: message });
      toast.error(message);
      return false;
    } finally {
      set({ updatingBanner: false });
    }
  },

  deleteBanner: async (id) => {
    set({ deletingBanner: true, deleteBannerError: null });
    try {
      const { data } = await api.delete<{ status?: string; success?: boolean; message?: string }>(
        marketingBannerPath(id),
      );
      if (!isOk(data) && data?.status && data.status !== "success") {
        const message =
          getDetailedApiErrorMessage(data) ?? data.message ?? "Failed to delete banner";
        toastApiError(data, "Failed to delete banner");
        set({ deleteBannerError: message });
        return false;
      }
      set((state) => ({ banners: state.banners.filter((b) => b.id !== id) }));
      return true;
    } catch (error: unknown) {
      const message =
        getDetailedApiErrorMessage(error) ??
        getApiErrorMessage(error) ??
        "Failed to delete banner";
      set({ deleteBannerError: message });
      toastApiError(error, "Failed to delete banner");
      return false;
    } finally {
      set({ deletingBanner: false });
    }
  },

  fetchMarketingPromoCodes: async (search, extra) => {
    set({ loadingPromoCodes: true, promoCodesError: null });
    try {
      const params: Record<string, string | number> = {
        page: extra?.page ?? 1,
        per_page: 15,
      };
      if (search?.trim()) params.search = search.trim();
      if (extra?.status && extra.status !== "all") params.status = extra.status;
      const { data } = await api.get<Record<string, unknown>>(MARKETING_API.promoCodes, {
        params,
      });
      const payload = isRecord(data) ? data : {};
      const inner = isRecord(payload.data) ? payload.data : payload;
      const list = asList<Record<string, unknown>>(inner).map((row) =>
        normalizePromo(isRecord(row) ? row : {}),
      );
      const summary = isRecord(inner.summary) ? inner.summary : {};
      const active = isRecord(summary.active_codes) ? summary.active_codes : {};
      const used = isRecord(summary.used_this_month) ? summary.used_this_month : {};
      const discount = isRecord(summary.discount_given) ? summary.discount_given : {};
      const orders = isRecord(summary.orders_with_code) ? summary.orders_with_code : {};
      const next: Partial<{
        promoCodes: PromoCode[];
        promoKpis: PromoKpis;
        promoMeta: { current_page: number; per_page: number; total: number };
        tabCounts: MarketingTabCounts;
      }> = {
        promoCodes: list,
        promoKpis: {
          total_codes: num(inner.total, list.length),
          active_codes: num(active.count),
          scheduled_count: num(active.scheduled_count),
          total_redemptions: num(used.count),
          total_discount_given: num(discount.total),
          used_in_month: num(used.count),
          used_month: str(used.month) || undefined,
          used_change_percent: num(used.change_percent),
          average_per_order: num(discount.average_per_order),
          orders_with_code_amount: num(orders.revenue),
          revenue_share_percent: num(orders.revenue_share_percent),
        },
        promoMeta: {
          current_page: num(inner.current_page, extra?.page ?? 1),
          per_page: num(inner.per_page, 15),
          total: num(inner.total, list.length),
        },
      };
      if (inner.tab_counts != null) {
        next.tabCounts = parseTabCounts(inner.tab_counts);
      }
      set(next);
      return true;
    } catch (error: unknown) {
      const message = getApiErrorMessage(error) ?? "Failed to fetch promo codes";
      set({ promoCodesError: message });
      return false;
    } finally {
      set({ loadingPromoCodes: false });
    }
  },

  fetchPromoOptions: async () => {
    try {
      const { data } = await api.get<Record<string, unknown>>(MARKETING_API.promoOptions);
      const inner = isRecord(data?.data) ? data.data : data;
      const record = inner && isRecord(inner) ? inner : {};
      const discountTypes = asChoiceOptions(record.discount_types);
      const appliesTo = asChoiceOptions(record.applies_to_options);
      const audiences = asChoiceOptions(record.audiences ?? record.customer_segments);
      const cities = asStringOptions(record.cities);
      set({
        promoOptions: {
          suggested_code: str(record.suggested_code) || "PLENTI8X4K",
          discount_types: discountTypes.length ? discountTypes : FALLBACK_PROMO_DISCOUNT_TYPES,
          customer_segments: audiences.length ? audiences : FALLBACK_PROMO_AUDIENCES,
          applies_to_options: appliesTo.length ? appliesTo : FALLBACK_PROMO_APPLIES_TO,
          audiences: audiences.length ? audiences : FALLBACK_PROMO_AUDIENCES,
          cities: cities.length ? cities : FALLBACK_PROMO_CITIES,
          categories: asCategoryOptions(record.categories),
          products: asCategoryOptions(record.products),
        },
      });
    } catch {
      set({
        promoOptions: {
          suggested_code: "PLENTI8X4K",
          discount_types: FALLBACK_PROMO_DISCOUNT_TYPES,
          customer_segments: FALLBACK_PROMO_AUDIENCES,
          applies_to_options: FALLBACK_PROMO_APPLIES_TO,
          audiences: FALLBACK_PROMO_AUDIENCES,
          cities: FALLBACK_PROMO_CITIES,
          categories: [],
          products: [],
        },
      });
    }
  },

  createPromoCode: async (payload) => {
    set({ creatingPromoCode: true, createPromoCodeError: null });
    try {
      const { data } = await api.post<{ status?: string; success?: boolean; message?: string }>(
        MARKETING_API.promoCodes,
        payload,
      );
      if (!isOk(data) && data?.message && data.status === "error") {
        set({ createPromoCodeError: data.message });
        return false;
      }
      await get().fetchMarketingPromoCodes();
      return true;
    } catch (error: unknown) {
      const message = getApiErrorMessage(error) ?? "Failed to create promo code";
      if (error instanceof AxiosError) toast.error(error.response?.data?.message ?? message);
      set({ createPromoCodeError: message });
      return false;
    } finally {
      set({ creatingPromoCode: false });
    }
  },

  updatePromoCode: async (id, payload) => {
    set({ updatingPromoCode: true, updatePromoCodeError: null });
    try {
      const { data } = await api.patch<{ status?: string; success?: boolean; message?: string }>(
        marketingPromoPath(id),
        payload,
      );
      if (!isOk(data) && data?.message && data.status === "error") {
        set({ updatePromoCodeError: data.message });
        return false;
      }
      await get().fetchMarketingPromoCodes();
      return true;
    } catch (error: unknown) {
      const message = getApiErrorMessage(error) ?? "Failed to update promo code";
      set({ updatePromoCodeError: message });
      return false;
    } finally {
      set({ updatingPromoCode: false });
    }
  },

  deletePromoCode: async (id) => {
    set({ deletingPromoCode: true, deletePromoCodeError: null });
    try {
      const { data } = await api.delete<{ status?: string; success?: boolean; message?: string }>(
        marketingPromoPath(id),
      );
      if (!isOk(data) && data?.status && data.status !== "success") {
        const message =
          getDetailedApiErrorMessage(data) ??
          data.message ??
          "Failed to delete promo code";
        toastApiError(data, "Failed to delete promo code");
        set({ deletePromoCodeError: message });
        return false;
      }
      set((state) => ({ promoCodes: state.promoCodes.filter((p) => p.id !== id) }));
      return true;
    } catch (error: unknown) {
      const message =
        getDetailedApiErrorMessage(error) ??
        getApiErrorMessage(error) ??
        "Failed to delete promo code";
      toastApiError(error, "Failed to delete promo code");
      set({ deletePromoCodeError: message });
      return false;
    } finally {
      set({ deletingPromoCode: false });
    }
  },

  togglePromoCode: async (id, payload) => {
    set({ pausingPromo: true });
    try {
      const { data } = await api.patch<{ status?: string; success?: boolean; message?: string }>(
        marketingPromoTogglePath(id),
        {
          is_active: payload.is_active,
          notify_sales_reps: payload.notify_sales_reps ?? true,
        },
      );
      if (!isOk(data) && data?.message && data.status === "error") {
        toast.error(data.message);
        return false;
      }
      toast.success(
        typeof data?.message === "string"
          ? data.message
          : payload.is_active
            ? "Promo code resumed"
            : "Promo code paused",
      );
      await get().fetchMarketingPromoCodes();
      return true;
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error) ?? "Failed to update promo code");
      return false;
    } finally {
      set({ pausingPromo: false });
    }
  },

  pausePromoPreview: async (id) => {
    try {
      const { data } = await api.get<Record<string, unknown>>(
        marketingPromoPausePreviewPath(id),
      );
      const inner = isRecord(data?.data) ? data.data : data;
      if (!isRecord(inner)) return null;
      return {
        promo_code_id: num(inner.promo_code_id, id),
        code: str(inner.code),
        active_carts_count: num(inner.active_carts_count),
        affected_sales_reps: asList<Record<string, unknown>>(inner.affected_sales_reps).map(
          (rep) => ({
            id: num(rep.id),
            name: str(rep.name),
            active_carts: num(rep.active_carts),
          }),
        ),
      } satisfies PromoPausePreview;
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error) ?? "Failed to load pause preview");
      return null;
    }
  },

  pausePromoCode: async (id, payload) => {
    set({ pausingPromo: true });
    try {
      const { data } = await api.post<{ status?: string; success?: boolean; message?: string }>(
        marketingPromoPausePath(id),
        payload,
      );
      if (!isOk(data) && data?.message && data.status === "error") {
        toast.error(data.message);
        return false;
      }
      toast.success(typeof data?.message === "string" ? data.message : "Promo code paused");
      await get().fetchMarketingPromoCodes();
      return true;
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error) ?? "Failed to pause promo code");
      return false;
    } finally {
      set({ pausingPromo: false });
    }
  },

  fetchFaqSections: async () => {
    try {
      const { data } = await api.get<Record<string, unknown>>(MARKETING_API.faqSections);
      const list = asList<Record<string, unknown>>(
        isRecord(data) ? data.data : data,
      ).map(normalizeSection);
      set({ faqSections: list.sort((a, b) => a.sort_order - b.sort_order) });
      return true;
    } catch (error: unknown) {
      set({ faqsError: getApiErrorMessage(error) ?? "Failed to fetch FAQ sections" });
      return false;
    }
  },

  createFaqSection: async (title, sortOrder) => {
    try {
      const { data } = await api.post<{ status?: string; success?: boolean; message?: string }>(
        MARKETING_API.faqSections,
        { name: title, position: sortOrder ?? get().faqSections.length },
      );
      if (!isOk(data) && data?.message && data.status === "error") {
        toast.error(data.message);
        return false;
      }
      await get().fetchFaqs();
      return true;
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error) ?? "Failed to create FAQ section");
      return false;
    }
  },

  updateFaqSection: async (id, payload) => {
    try {
      const body: Record<string, unknown> = {};
      if (payload.title != null) body.name = payload.title;
      if (payload.sort_order != null) body.position = payload.sort_order;
      const { data } = await api.patch<{ status?: string; success?: boolean; message?: string }>(
        marketingFaqSectionPath(id),
        body,
      );
      if (!isOk(data) && data?.message && data.status === "error") {
        toast.error(data.message);
        return false;
      }
      await get().fetchFaqSections();
      return true;
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error) ?? "Failed to update FAQ section");
      return false;
    }
  },

  deleteFaqSection: async (id) => {
    try {
      await api.delete(marketingFaqSectionPath(id));
      await get().fetchFaqSections();
      return true;
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error) ?? "Failed to delete FAQ section");
      return false;
    }
  },

  reorderFaqSections: async (items) => {
    try {
      await api.patch(MARKETING_API.faqSectionsReorder, {
        items: items.map((item) => ({
          id: item.id,
          position: item.sort_order,
        })),
      });
      await get().fetchFaqSections();
      return true;
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error) ?? "Failed to reorder sections");
      return false;
    }
  },

  fetchFaqs: async (search, sectionId) => {
    set({ loadingFaqs: true, faqsError: null });
    try {
      const params: Record<string, string | number | boolean> = {};
      if (search?.trim()) params.search = search.trim();
      if (sectionId) params.section_id = sectionId;
      const { data } = await api.get<Record<string, unknown>>(MARKETING_API.faqs, { params });
      const inner = isRecord(data?.data) ? data.data : data;
      const record = inner && isRecord(inner) ? inner : {};
      const faqRows = Array.isArray(record.faqs)
        ? record.faqs
        : asList<Record<string, unknown>>(record);
      const sectionRows = Array.isArray(record.sections)
        ? record.sections
        : [];
      const next: Partial<{
        faqs: Faq[];
        faqSections: FaqSection[];
        tabCounts: MarketingTabCounts;
        activeFaqSectionId: number | null;
      }> = {
        faqs: (faqRows as Record<string, unknown>[]).map((row) =>
          normalizeFaq(isRecord(row) ? row : {}),
        ),
      };
      if (sectionRows.length) {
        next.faqSections = (sectionRows as Record<string, unknown>[])
          .map((row) => normalizeSection(isRecord(row) ? row : {}))
          .sort((a, b) => a.sort_order - b.sort_order);
      }
      if (record.tab_counts != null) {
        next.tabCounts = parseTabCounts(record.tab_counts);
      }
      if (record.active_section_id != null) {
        next.activeFaqSectionId = num(record.active_section_id) || null;
      }
      set(next);
      return true;
    } catch (error: unknown) {
      const message = getApiErrorMessage(error) ?? "Failed to fetch FAQs";
      set({ faqsError: message });
      return false;
    } finally {
      set({ loadingFaqs: false });
    }
  },

  createFaq: async (payload: CreateFaqRequest) => {
    set({ creatingFaq: true, createFaqError: null });
    try {
      const { data } = await api.post<{ status?: string; success?: boolean; message?: string }>(
        MARKETING_API.faqs,
        payload,
      );
      if (!isOk(data) && data?.message && data.status === "error") {
        set({ createFaqError: data.message });
        return false;
      }
      await get().fetchFaqs(undefined, payload.section_id);
      await get().fetchFaqSections();
      return true;
    } catch (error: unknown) {
      const message = getApiErrorMessage(error) ?? "Failed to create FAQ";
      set({ createFaqError: message });
      toast.error(message);
      return false;
    } finally {
      set({ creatingFaq: false });
    }
  },

  updateFaq: async (id, payload) => {
    set({ updatingFaq: true, updateFaqError: null });
    try {
      const { data } = await api.patch<{ status?: string; success?: boolean; message?: string }>(
        marketingFaqPath(id),
        payload,
      );
      if (!isOk(data) && data?.message && data.status === "error") {
        set({ updateFaqError: data.message });
        return false;
      }
      await get().fetchFaqs(undefined, payload.section_id);
      return true;
    } catch (error: unknown) {
      const message = getApiErrorMessage(error) ?? "Failed to update FAQ";
      if (error instanceof AxiosError) {
        toast.error(error.response?.data?.message ?? message);
      }
      set({ updateFaqError: message });
      return false;
    } finally {
      set({ updatingFaq: false });
    }
  },

  deleteFaq: async (id) => {
    set({ deletingFaq: true, deleteFaqError: null });
    try {
      const { data } = await api.delete<{
        status?: string;
        success?: boolean;
        message?: string;
      }>(marketingFaqPath(id));
      if (!isOk(data) && data?.status && data.status !== "success") {
        const message =
          getDetailedApiErrorMessage(data) ??
          data.message ??
          "Failed to delete FAQ";
        toastApiError(data, "Failed to delete FAQ");
        set({ deleteFaqError: message });
        return false;
      }
      set((state) => ({ faqs: state.faqs.filter((f) => f.id !== id) }));
      await get().fetchFaqSections();
      return true;
    } catch (error: unknown) {
      const message =
        getDetailedApiErrorMessage(error) ??
        getApiErrorMessage(error) ??
        "Failed to delete FAQ";
      set({ deleteFaqError: message });
      toastApiError(error, "Failed to delete FAQ");
      return false;
    } finally {
      set({ deletingFaq: false });
    }
  },

  reorderFaqs: async (sectionId, items) => {
    try {
      await api.patch(MARKETING_API.faqsReorder, { section_id: sectionId, items });
      await get().fetchFaqs(undefined, sectionId);
      return true;
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error) ?? "Failed to reorder questions");
      return false;
    }
  },

  fetchCashbackRules: async (search, status) => {
    set({ loadingCashback: true, cashbackError: null });
    try {
      const params: Record<string, string | number> = { page: 1, per_page: 20 };
      if (search?.trim()) params.search = search.trim();
      if (status) params.status = status;
      const { data } = await api.get<Record<string, unknown>>(MARKETING_API.cashbackRules, {
        params,
      });
      const payload = isRecord(data) ? data : {};
      const inner = isRecord(payload.data) ? payload.data : payload;
      const list = asList<Record<string, unknown>>(inner).map((row) =>
        normalizeCashback(isRecord(row) ? row : {}),
      );
      const summary = isRecord(inner.summary) ? inner.summary : {};
      const paid = isRecord(summary.cashback_paid) ? summary.cashback_paid : {};
      const unused = isRecord(summary.unused_in_wallets) ? summary.unused_in_wallets : {};
      const spent = isRecord(summary.spent_from_wallets) ? summary.spent_from_wallets : {};
      const budget = isRecord(summary.monthly_budget_left)
        ? summary.monthly_budget_left
        : {};
      const next: Partial<{
        cashbackRules: CashbackRule[];
        cashbackKpis: CashbackKpis;
        tabCounts: MarketingTabCounts;
      }> = {
        cashbackRules: list,
        cashbackKpis: {
          paid: num(paid.amount),
          paid_month: str(paid.month) || undefined,
          customers_count: num(paid.customers_count),
          unused: num(unused.amount),
          expiring_this_month: num(unused.expiring_this_month),
          spent: num(spent.amount),
          return_rate_pct: num(spent.return_rate_pct),
          monthly_budget_left: num(budget.remaining),
        },
      };
      if (inner.tab_counts != null) {
        next.tabCounts = parseTabCounts(inner.tab_counts);
      }
      set(next);
      return true;
    } catch (error: unknown) {
      const message = getApiErrorMessage(error) ?? "Failed to fetch cashback rules";
      set({ cashbackError: message });
      return false;
    } finally {
      set({ loadingCashback: false });
    }
  },

  fetchCashbackOptions: async () => {
    try {
      const { data } = await api.get<Record<string, unknown>>(MARKETING_API.cashbackOptions);
      const inner = isRecord(data?.data) ? data.data : data;
      const record = inner && isRecord(inner) ? inner : {};
      const rewardTypeOptions = asChoiceOptions(record.reward_types);
      const scopeTypes = asChoiceOptions(record.scope_types);
      const paymentMethods = asChoiceOptions(record.payment_methods);
      const expiryOptions = asExpiryOptions(record.expiry_options);
      const options: CashbackOptions = {
        reward_type_options: rewardTypeOptions.length
          ? rewardTypeOptions
          : [
              { value: "percentage", label: "Percentage" },
              { value: "fixed", label: "Fixed amount" },
            ],
        reward_types: (rewardTypeOptions.length
          ? rewardTypeOptions
          : [
              { value: "percentage", label: "Percentage" },
              { value: "fixed", label: "Fixed amount" },
            ]
        ).map((item) => item.value),
        scope_types: scopeTypes,
        eligible_segments: asStringOptions(record.eligible_segments),
        categories: asCategoryOptions(record.categories),
        products: asCategoryOptions(record.products),
        brands: asCategoryOptions(record.brands),
        cities: asStringOptions(record.cities ?? record.target_cities),
        payment_methods: paymentMethods,
        expiry_options: expiryOptions.length ? expiryOptions : FALLBACK_CASHBACK_EXPIRY,
      };
      set({ cashbackOptions: options });
    } catch {
      set({
        cashbackOptions: {
          reward_types: ["percentage", "fixed"],
          reward_type_options: [
            { value: "percentage", label: "Percentage" },
            { value: "fixed", label: "Fixed amount" },
          ],
          scope_types: [
            { value: "all", label: "All products" },
            { value: "category", label: "Category" },
            { value: "product", label: "Product" },
            { value: "brand", label: "Brand" },
            { value: "first_order", label: "First order" },
            { value: "rep_customers", label: "Sales rep customers" },
          ],
          eligible_segments: ["all_users", "new_users", "returning_users"],
          categories: [],
          products: [],
          brands: [],
          cities: ["Port Harcourt", "Abuja", "Kano"],
          payment_methods: [],
          expiry_options: FALLBACK_CASHBACK_EXPIRY,
        },
      });
    }
  },

  createCashbackRule: async (payload: CreateCashbackRequest) => {
    set({ creatingCashback: true });
    try {
      const { data } = await api.post<{ status?: string; success?: boolean; message?: string }>(
        MARKETING_API.cashbackRules,
        payload,
      );
      if (!isOk(data) && data?.message && data.status === "error") {
        toast.error(data.message);
        return false;
      }
      toast.success("Cashback rule created");
      await get().fetchCashbackRules();
      return true;
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error) ?? "Failed to create cashback rule");
      return false;
    } finally {
      set({ creatingCashback: false });
    }
  },

  updateCashbackRule: async (id, payload) => {
    set({ updatingCashback: true });
    try {
      const { data } = await api.patch<{ status?: string; success?: boolean; message?: string }>(
        marketingCashbackPath(id),
        payload,
      );
      if (!isOk(data) && data?.message && data.status === "error") {
        toast.error(data.message);
        return false;
      }
      toast.success("Cashback rule updated");
      await get().fetchCashbackRules();
      return true;
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error) ?? "Failed to update cashback rule");
      return false;
    } finally {
      set({ updatingCashback: false });
    }
  },

  toggleCashbackRule: async (id, isActive) => {
    try {
      const { data } = await api.patch<{ status?: string; success?: boolean; message?: string }>(
        marketingCashbackTogglePath(id),
        { is_active: isActive },
      );
      if (!isOk(data) && data?.message && data.status === "error") {
        toast.error(data.message);
        return false;
      }
      set((state) => ({
        cashbackRules: state.cashbackRules.map((rule) =>
          rule.id === id ? { ...rule, is_active: isActive } : rule,
        ),
      }));
      return true;
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error) ?? "Failed to update cashback rule");
      return false;
    }
  },

  fetchEngagement: async () => {
    set({ loadingEngagement: true, engagementError: null });
    try {
      const { data } = await api.get<{
        data?: EngagementItem[];
        engagement?: EngagementItem[];
      }>("/api/admin/marketing/engagement");
      const raw = data?.data ?? data?.engagement;
      set({ engagement: Array.isArray(raw) ? raw : [] });
      return true;
    } catch (error: unknown) {
      set({
        engagementError: getApiErrorMessage(error) ?? "Failed to fetch engagement data",
        engagement: [],
      });
      return false;
    } finally {
      set({ loadingEngagement: false });
    }
  },
}));
