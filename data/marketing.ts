export const MARKETING_API = {
  banners: "/api/admin/banners",
  bannerOptions: "/api/admin/banners/options",
  cashbackRules: "/api/admin/cashback-rules",
  cashbackOptions: "/api/admin/cashback-rules/options",
  faqSections: "/api/admin/faq-sections",
  faqSectionsReorder: "/api/admin/faq-sections/reorder",
  faqs: "/api/admin/faqs",
  faqsReorder: "/api/admin/faqs/reorder",
  promoCodes: "/api/admin/promo-codes",
  promoOptions: "/api/admin/promo-codes/options",
} as const;

export function marketingBannerPath(id: number | string): string {
  return `/api/admin/banners/${id}`;
}

export function marketingCashbackPath(id: number | string): string {
  return `/api/admin/cashback-rules/${id}`;
}

export function marketingCashbackTogglePath(id: number | string): string {
  return `/api/admin/cashback-rules/${id}/toggle`;
}

export function marketingFaqSectionPath(id: number | string): string {
  return `/api/admin/faq-sections/${id}`;
}

export function marketingFaqPath(id: number | string): string {
  return `/api/admin/faqs/${id}`;
}

export function marketingPromoPausePath(id: number | string): string {
  return `/api/admin/promo-codes/${id}/pause`;
}

export function marketingPromoPausePreviewPath(id: number | string): string {
  return `/api/admin/promo-codes/${id}/pause-preview`;
}

export function marketingPromoTogglePath(id: number | string): string {
  return `/api/admin/promo-codes/${id}/toggle`;
}

export function marketingPromoPath(id: number | string): string {
  return `/api/admin/promo-codes/${id}`;
}
