export type BannerStatus =
  | "draft"
  | "active"
  | "live"
  | "scheduled"
  | "inactive"
  | "expired"
  | "ended";

export type Banner = {
  id: number;
  title: string;
  slot: string;
  status: string;
  image_url: string;
  target_cities: string[];
  views: number;
  taps: number;
  tap_rate: number;
  clicks?: number;
  tap_rate_pct?: number;
  redirect_url?: string | null;
  starts_at?: string | null;
  ends_at?: string | null;
  is_active: boolean;
  subheading?: string | null;
  description?: string | null;
  link_url?: string | null;
  screen_location?: string | null;
  banner_type?: string;
  link_type?: string;
  link_id?: number | null;
  position?: number;
  total_clicks?: number;
  clicks_per_day?: number;
  created_at?: string;
  placement_label?: string;
  schedule_label?: string;
  audience_label?: string;
  starts_in_days?: number | null;
};

export type BannerTabs = {
  all: number;
  live: number;
  scheduled: number;
  draft: number;
  ended: number;
  active: number;
  expired: number;
};

export type BannerHomeSlots = {
  max: number;
  used: number;
};

export type BannerPlacementOption = {
  value: string;
  position: number;
  label: string;
};

export type BannerChoiceOption = {
  value: string;
  label: string;
};

export type BannerOptions = {
  slots: string[];
  placements: BannerPlacementOption[];
  target_cities: string[];
  audiences: BannerChoiceOption[];
  statuses: string[];
  link_types: string[];
  link_type_options: BannerChoiceOption[];
  image_hint: string;
};

export type CreateBannerRequest = {
  title: string;
  image_url: string;
  link_type: string;
  link_url?: string | null;
  link_id?: number | null;
  screen_location?: string | null;
  banner_type?: string | null;
  position?: number | null;
  is_active: boolean;
  start_date?: string | null;
  end_date?: string | null;
  subheading?: string | null;
  description?: string | null;
  target_cities?: string[];
  slot?: string;
  redirect_url?: string | null;
  starts_at?: string | null;
  ends_at?: string | null;
};

export type CreateBannerResponse = {
  status?: string;
  success?: boolean;
  code?: number;
  message?: string;
  data?: Partial<Banner> & { id: number };
};

export type CashbackRule = {
  id: number;
  name: string;
  title?: string;
  percentage?: number;
  reward_type?: string;
  reward_value?: number;
  max_cap?: number;
  max_cashback_amount?: number;
  min_order_amount?: number;
  min_spend?: number;
  min_quantity?: number;
  monthly_budget?: number;
  paid_this_month?: number;
  budget_used?: number;
  starts_at?: string | null;
  ends_at?: string | null;
  is_active: boolean;
  description?: string | null;
  scope_type?: string;
  scope_id?: number;
  target_cities?: string[];
  expiry_days?: number | null;
  auto_pause_on_budget_exhausted?: boolean;
  budget_pct?: number;
  budget_label?: string;
  status?: string;
  paused_at?: string | null;
  paused_at_label?: string;
};

export type CashbackKpis = {
  paid: number;
  paid_month?: string;
  customers_count?: number;
  unused: number;
  expiring_this_month?: number;
  spent: number;
  return_rate_pct?: number;
  monthly_budget_left: number;
};

export type CashbackCategoryOption = {
  id: number;
  name: string;
};

export type CashbackChoiceOption = {
  value: string;
  label: string;
};

export type CashbackExpiryOption = {
  value: number | null;
  label: string;
};

export type CashbackOptions = {
  reward_types: string[];
  reward_type_options: CashbackChoiceOption[];
  scope_types: CashbackChoiceOption[];
  eligible_segments: string[];
  categories: CashbackCategoryOption[];
  products: CashbackCategoryOption[];
  brands: CashbackCategoryOption[];
  cities: string[];
  payment_methods: CashbackChoiceOption[];
  expiry_options: CashbackExpiryOption[];
};

export type CreateCashbackRequest = {
  title: string;
  description?: string;
  icon?: string;
  reward_type: string;
  reward_value: number;
  max_cashback_amount?: number;
  min_order_amount?: number;
  min_quantity?: number;
  scope_type?: string;
  scope_id?: number;
  target_cities?: string[];
  payment_method?: string;
  monthly_budget?: number;
  expiry_days?: number | null;
  auto_pause_on_budget_exhausted?: boolean;
  is_active: boolean;
};

export type FaqSection = {
  id: number;
  title: string;
  name?: string;
  slug?: string;
  sort_order: number;
  questions_count: number;
  is_active?: boolean;
};

export type Faq = {
  id: number;
  section_id?: number;
  section_name?: string;
  question: string;
  answer: string;
  category: string;
  position?: number;
  sort_order?: number;
  is_active: boolean;
  is_published?: boolean;
  status?: string;
  show_in_help_screen?: boolean;
  used_by_chatbot?: boolean;
  views_count?: number;
  views_label?: string;
  helpful_count?: number;
  not_helpful_count?: number;
  helpful_percentage?: number | null;
  helpful_label?: string | null;
  updated_label?: string | null;
  created_at?: string;
  updated_at?: string;
};

export type CreateFaqRequest = {
  question: string;
  answer: string;
  category?: string;
  section_id?: number;
  sort_order?: number;
  is_published?: boolean;
  show_in_help_screen?: boolean;
  used_by_chatbot?: boolean;
};

export type MarketingTabCounts = {
  banners: number;
  promo_codes: number;
  cashback: number;
  faqs: number;
};

export type PromoCodeType = "percentage" | "fixed";
export type PromoDiscountType = "percentage" | "fixed_amount" | "free_delivery" | "fixed";
export type PromoCodeStatus = "Active" | "Inactive";

export type PromoCode = {
  id: number;
  code: string;
  type: PromoCodeType;
  discount_type?: PromoDiscountType | string;
  value: number;
  discount_value?: number;
  min_order_amount: number;
  max_discount_amount?: number | null;
  usage_limit: number;
  used_count: number;
  redemptions_count?: number;
  per_user_limit?: number | null;
  expiry_date: string | null;
  starts_at?: string | null;
  expires_at?: string | null;
  description: string | null;
  is_active: boolean;
  status?: string;
  created_by?: number;
  created_at?: string;
  updated_at?: string;
  applies_to?: string;
  category_ids?: number[];
  product_ids?: number[];
  audience?: string;
  cities?: string[];
  can_combine_with_cashback?: boolean;
  discount_label?: string;
  scope_label?: string;
  used_label?: string;
  usage_pct?: number;
  valid_label?: string;
};

export type CreatePromoCodeRequest = {
  code: string;
  type?: PromoCodeType;
  value?: number;
  discount_type?: string;
  discount_value?: number;
  max_discount_amount?: number | null;
  min_order_amount: number;
  usage_limit: number;
  per_user_limit?: number | null;
  expiry_date?: string;
  starts_at?: string | null;
  expires_at?: string | null;
  is_active: boolean;
  applies_to?: string;
  category_ids?: number[];
  product_ids?: number[];
  audience?: string;
  cities?: string[];
  can_combine_with_cashback?: boolean;
};

export type PromoKpis = {
  total_codes: number;
  active_codes: number;
  scheduled_count?: number;
  total_redemptions: number;
  total_discount_given: number;
  used_in_month?: number;
  used_month?: string;
  used_change_percent?: number;
  average_per_order?: number;
  orders_with_code_amount?: number;
  revenue_share_percent?: number;
};

export type PromoChoiceOption = {
  value: string;
  label: string;
};

export type PromoScopeOption = {
  id: number;
  name: string;
  slug?: string;
  image_url?: string;
};

export type PromoOptions = {
  suggested_code: string;
  discount_types: PromoChoiceOption[];
  customer_segments: PromoChoiceOption[];
  applies_to_options: PromoChoiceOption[];
  audiences: PromoChoiceOption[];
  cities: string[];
  categories: PromoScopeOption[];
  products: PromoScopeOption[];
};

export type PromoPausePreview = {
  promo_code_id: number;
  code: string;
  active_carts_count: number;
  affected_sales_reps: Array<{ id: number; name: string; active_carts: number }>;
};

export type EngagementItem = Record<string, unknown>;

export type MarketingState = {
  banners: Banner[];
  bannerTabs: BannerTabs;
  homeSlots: BannerHomeSlots;
  bannerOptions: BannerOptions;
  loadingBanners: boolean;
  bannersError: string | null;
  creatingBanner: boolean;
  createBannerError: string | null;
  updatingBanner: boolean;
  updateBannerError: string | null;
  deletingBanner: boolean;
  deleteBannerError: string | null;

  promoCodes: PromoCode[];
  promoKpis: PromoKpis;
  promoOptions: PromoOptions;
  promoMeta: { current_page: number; per_page: number; total: number };
  loadingPromoCodes: boolean;
  promoCodesError: string | null;
  creatingPromoCode: boolean;
  createPromoCodeError: string | null;
  updatingPromoCode: boolean;
  updatePromoCodeError: string | null;
  deletingPromoCode: boolean;
  deletePromoCodeError: string | null;
  pausingPromo: boolean;

  faqs: Faq[];
  faqSections: FaqSection[];
  tabCounts: MarketingTabCounts;
  activeFaqSectionId: number | null;
  loadingFaqs: boolean;
  faqsError: string | null;
  creatingFaq: boolean;
  createFaqError: string | null;
  updatingFaq: boolean;
  updateFaqError: string | null;
  deletingFaq: boolean;
  deleteFaqError: string | null;

  cashbackRules: CashbackRule[];
  cashbackKpis: CashbackKpis;
  cashbackOptions: CashbackOptions;
  loadingCashback: boolean;
  cashbackError: string | null;
  creatingCashback: boolean;
  updatingCashback: boolean;

  engagement: EngagementItem[];
  loadingEngagement: boolean;
  engagementError: string | null;

  fetchMarketingBanners: (
    page?: number,
    search?: string,
    extra?: { status?: string; slot?: string },
  ) => Promise<boolean>;
  fetchBannerOptions: () => Promise<void>;
  createBanner: (payload: CreateBannerRequest) => Promise<boolean>;
  updateBanner: (id: number, payload: Partial<CreateBannerRequest>) => Promise<boolean>;
  deleteBanner: (id: number) => Promise<boolean>;

  fetchMarketingPromoCodes: (
    search?: string,
    extra?: { status?: string; page?: number },
  ) => Promise<boolean>;
  fetchPromoOptions: () => Promise<void>;
  createPromoCode: (payload: CreatePromoCodeRequest) => Promise<boolean>;
  updatePromoCode: (id: number, payload: CreatePromoCodeRequest) => Promise<boolean>;
  deletePromoCode: (id: number) => Promise<boolean>;
  togglePromoCode: (
    id: number,
    payload: { is_active: boolean; notify_sales_reps?: boolean },
  ) => Promise<boolean>;
  pausePromoPreview: (id: number) => Promise<PromoPausePreview | null>;
  pausePromoCode: (
    id: number,
    payload: { reason?: string; notify_sales_reps?: boolean },
  ) => Promise<boolean>;

  fetchFaqSections: () => Promise<boolean>;
  createFaqSection: (title: string, sortOrder?: number) => Promise<boolean>;
  updateFaqSection: (id: number, payload: { title?: string; sort_order?: number }) => Promise<boolean>;
  deleteFaqSection: (id: number) => Promise<boolean>;
  reorderFaqSections: (items: Array<{ id: number; sort_order: number }>) => Promise<boolean>;
  fetchFaqs: (search?: string, sectionId?: number) => Promise<boolean>;
  createFaq: (payload: CreateFaqRequest) => Promise<boolean>;
  updateFaq: (id: number, payload: CreateFaqRequest) => Promise<boolean>;
  deleteFaq: (id: number) => Promise<boolean>;
  reorderFaqs: (
    sectionId: number,
    items: Array<{ id: number; sort_order: number }>,
  ) => Promise<boolean>;

  fetchCashbackRules: (search?: string, status?: string) => Promise<boolean>;
  fetchCashbackOptions: () => Promise<void>;
  createCashbackRule: (payload: CreateCashbackRequest) => Promise<boolean>;
  updateCashbackRule: (id: number, payload: CreateCashbackRequest) => Promise<boolean>;
  toggleCashbackRule: (id: number, isActive: boolean) => Promise<boolean>;

  fetchEngagement: () => Promise<boolean>;
};
