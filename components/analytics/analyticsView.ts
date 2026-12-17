import type {
  AnalyticsExportPeriod,
  AnalyticsPeriod,
  AnalyticsTabId,
} from "@/types/AnalyticsTypes";

export const ANALYTICS_TABS: { id: AnalyticsTabId; label: string }[] = [
  { id: "sales", label: "Sales" },
  { id: "products", label: "Products" },
  { id: "customers", label: "Customers" },
  { id: "delivery", label: "Delivery" },
  { id: "vendors", label: "Vendors" },
  { id: "pay_later", label: "Pay later" },
];

export const TAB_PERIOD_OPTIONS: { value: AnalyticsPeriod; label: string }[] = [
  { value: "past_7_days", label: "Past 7 days" },
  { value: "past_30_days", label: "Past 30 days" },
  { value: "past_month", label: "Past month" },
  { value: "this_month", label: "This month" },
  { value: "last_quarter", label: "Last quarter" },
  { value: "this_year", label: "This year" },
  { value: "custom", label: "Custom" },
];

export const EXPORT_PERIOD_OPTIONS: {
  value: AnalyticsExportPeriod;
  label: string;
}[] = [
  { value: "today", label: "Today" },
  { value: "past_7_days", label: "Past 7 days" },
  { value: "past_month", label: "Past month" },
  { value: "past_year", label: "Past year" },
  { value: "custom", label: "Custom" },
];

export const EXPORT_REPORT_OPTIONS = [
  { id: "sales" as const, label: "Sales" },
  { id: "products" as const, label: "Products" },
  { id: "customers" as const, label: "Customers" },
  { id: "delivery" as const, label: "Delivery" },
  { id: "vendors" as const, label: "Vendors" },
];

export function changeToneClass(label?: string | null, pct?: number | null) {
  if (typeof pct === "number" && Number.isFinite(pct)) {
    if (pct < 0) return "text-[#D92D20]";
    if (pct > 0) return "text-[#027A48]";
  }
  if (!label) return "text-[#667085]";
  const lower = label.toLowerCase();
  if (
    lower.startsWith("-") ||
    lower.includes("slower") ||
    lower.includes("worse")
  ) {
    return "text-[#D92D20]";
  }
  if (
    lower.startsWith("+") ||
    lower.includes("faster") ||
    lower.includes("better")
  ) {
    return "text-[#027A48]";
  }
  return "text-[#667085]";
}

export function formatInt(value: number | null | undefined) {
  if (typeof value !== "number" || !Number.isFinite(value)) return "-";
  return value.toLocaleString("en-NG");
}

export function pctClass(value: number | null | undefined, warnBelow?: number) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return "text-[#101828]";
  }
  if (typeof warnBelow === "number" && value < warnBelow) {
    return "text-[#D92D20]";
  }
  return "text-[#101828]";
}

/** Pay later UI defaults until /admin/analytics/pay-later (or similar) is documented */
export const PAY_LATER_DESIGN_DEFAULTS = {
  header_subtitle: "Pay later portfolio · last 6 months",
  range: "6m" as "30d" | "6m" | "12m",
  kpis: {
    gmv: { value: "₦214M", subtitle: "1,912 financed orders" },
    repayment: { value: "96.8%", subtitle: "Of amounts due, collected" },
    default_rate: { value: "2.1%", subtitle: "Over 90 days late" },
    net_revenue: { value: "₦5.3M", subtitle: "Fees ₦7.8M, losses ₦2.5M" },
  },
  par_series: [
    { label: "Jun", par1: 9.1, par7: 4.2, par30: 1.4 },
    { label: "Jul", par1: 8.6, par7: 4.0, par30: 1.5 },
    { label: "Aug", par1: 8.1, par7: 3.9, par30: 1.6 },
    { label: "Sep", par1: 7.6, par7: 3.8, par30: 1.5 },
    { label: "Oct", par1: 7.3, par7: 3.7, par30: 1.4 },
    { label: "Nov", par1: 7.0, par7: 3.6, par30: 1.3 },
  ],
  funnel: [
    { label: "Applied", value: 3040, note: null as string | null },
    { label: "Approved or partly", value: 1915, note: "63% of applied" },
    { label: "Bought with BNPL", value: 1360, note: "71% of approved" },
    { label: "Repaid in full", value: 612, note: "so far" },
  ],
  bands: [
    {
      band: "A",
      customers: 842,
      avg_limit: "₦380,000",
      on_time: "98.1%",
      default_rate: "0.3%",
      default_warn: false,
    },
    {
      band: "B",
      customers: 1406,
      avg_limit: "₦210,000",
      on_time: "96.4%",
      default_rate: "1.4%",
      default_warn: false,
    },
    {
      band: "C",
      customers: 1269,
      avg_limit: "₦120,000",
      on_time: "91.8%",
      default_rate: "4.2%",
      default_warn: true,
    },
    {
      band: "New",
      customers: 1488,
      avg_limit: "₦100,000",
      on_time: "93.5%",
      default_rate: "3.1%",
      default_warn: true,
    },
  ],
  collections: [
    { label: "Overdue at month start", value: "₦8.6M" },
    { label: "Recovered", value: "₦6.2M", hint: "72%", hintGood: true },
    { label: "Promises kept", value: "81%" },
    { label: "Late charges collected", value: "₦412,500" },
    { label: "Written off", value: "₦0.8M", warn: true },
    { label: "Delinquency rate", value: "5.7%" },
  ],
};
