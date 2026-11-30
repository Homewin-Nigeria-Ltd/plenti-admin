export const SALES_BORDER = "#E4E6EB";

export const AVATAR_PALETTE = [
  { bg: "#D1FADF", text: "#027A48" },
  { bg: "#FCE7F6", text: "#C11574" },
  { bg: "#CFFAFE", text: "#0E7490" },
  { bg: "#E0E7FF", text: "#3538CD" },
  { bg: "#FEF0C7", text: "#B54708" },
  { bg: "#E9D7FE", text: "#6941C6" },
  { bg: "#FEE4E2", text: "#B42318" },
  { bg: "#D1E9FF", text: "#175CD3" },
] as const;

export function salesInitials(name: string): string {
  const parts = (name || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
}

export function avatarTone(name: string) {
  const str = name || "?";
  let hash = 0;
  for (let i = 0; i < str.length; i += 1) {
    hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
  }
  return AVATAR_PALETTE[hash % AVATAR_PALETTE.length];
}

export function formatNairaCompact(amount: number | null | undefined): string {
  const value = Number(amount);
  if (!Number.isFinite(value)) return "₦0";
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  if (abs >= 1_000_000_000) {
    return `${sign}₦${trimDecimals(abs / 1_000_000_000)}B`;
  }
  if (abs >= 1_000_000) {
    return `${sign}₦${trimDecimals(abs / 1_000_000)}M`;
  }
  return `${sign}₦${Math.round(abs).toLocaleString("en-NG")}`;
}

export function formatNaira(amount: number | null | undefined): string {
  const value = Number(amount);
  if (!Number.isFinite(value)) return "₦0";
  return `₦${Math.round(value).toLocaleString("en-NG")}`;
}

function trimDecimals(n: number): string {
  const rounded = Math.round(n * 100) / 100;
  if (Number.isInteger(rounded)) return String(rounded);
  return rounded.toFixed(2).replace(/0+$/, "").replace(/\.$/, "");
}

export function currentMonthLabel(date = new Date()): string {
  return date.toLocaleDateString("en-GB", { month: "long", year: "numeric" });
}

export function daysLeftInMonth(date = new Date()): number {
  const last = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  return Math.max(0, last - date.getDate());
}

export function monthRange(date = new Date()): { start: string; end: string } {
  const start = new Date(date.getFullYear(), date.getMonth(), 1);
  const end = new Date(date.getFullYear(), date.getMonth() + 1, 0);
  return { start: toIsoDate(start), end: toIsoDate(end) };
}

export function toIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function relativeTime(input?: string | null): string {
  if (!input) return "-";
  const date = new Date(input);
  if (Number.isNaN(date.getTime())) return "-";
  const diffMs = Date.now() - date.getTime();
  if (diffMs < 0) return date.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} hr${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

export function dashWhileLoading(
  loading: boolean,
  value: string | number | null | undefined,
  fallback: string,
): string {
  if (loading) return "-";
  if (value == null || value === "") return fallback;
  return String(value);
}

export function num(value: unknown, fallback = 0): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

export function pickString(...values: unknown[]): string {
  for (const value of values) {
    if (typeof value === "string" && value.trim()) return value.trim();
    if (typeof value === "number" && Number.isFinite(value)) return String(value);
  }
  return "";
}

export type TeamPace = "ahead" | "on_pace" | "behind";

export function paceFromApi(status?: string | null): TeamPace | null {
  const s = (status || "").toLowerCase().replace(/[\s-]+/g, "_");
  if (s === "ahead") return "ahead";
  if (s === "behind") return "behind";
  if (s === "on_pace" || s === "onpace") return "on_pace";
  return null;
}

export function teamPace(
  achieved: number,
  target: number,
  dayOfMonth: number,
  daysInMonth: number,
): { pace: TeamPace; delta: number } {
  const expected = daysInMonth > 0 ? (target * dayOfMonth) / daysInMonth : target;
  const delta = achieved - expected;
  if (delta > target * 0.04) return { pace: "ahead", delta };
  if (delta < -target * 0.04) return { pace: "behind", delta };
  return { pace: "on_pace", delta };
}

export function progressTone(pct: number, pace: TeamPace): string {
  if (pace === "behind" || pct < 60) return "#F79009";
  return "var(--primary)";
}

export const MOCK_OVERVIEW = {
  sold: 40_500_000,
  soldChange: 11,
  teamTargetPct: 78,
  teamAchieved: 40_500_000,
  teamTarget: 52_000_000,
  orders: 1058,
  ordersShare: 22,
  commissionOwed: 2_030_000,
  commissionRequested: 842_000,
};

export const MOCK_TEAM_TARGETS = [
  {
    id: 1,
    name: "Port Harcourt team",
    leader: "Ngozi Eze",
    reps: 8,
    achieved: 16_900_000,
    target: 15_000_000,
    pct: 100,
    pace: "ahead" as TeamPace,
    delta: 3_200_000,
  },
  {
    id: 2,
    name: "Abuja team",
    leader: "Femi Adeyemi",
    reps: 9,
    achieved: 14_100_000,
    target: 20_000_000,
    pct: 71,
    pace: "on_pace" as TeamPace,
    delta: 0,
  },
  {
    id: 3,
    name: "Kano team",
    leader: "Halima Sule",
    reps: 7,
    achieved: 9_500_000,
    target: 17_000_000,
    pct: 56,
    pace: "behind" as TeamPace,
    delta: -2_100_000,
  },
];

export const MOCK_DAILY_SALES = [
  38, 52, 44, 61, 48, 70, 55, 63, 41, 58, 72, 49, 66, 80, 54, 47, 69, 73, 51,
  88, 60, 77, 92, 68, 84, 57, 95, 74, 81, 46,
];

export const MOCK_TEAM_NAMES = ["Port Harcourt", "Abuja", "Kano"] as const;

export const MOCK_MEMBER_EXTRAS = [
  { team: "Port Harcourt", target: 2_250_000, achieved: 2_740_000, orders: 46, commission: 312_400, status: "Active" },
  { team: "Abuja", target: 2_250_000, achieved: 2_310_000, orders: 39, commission: 280_000, status: "Active" },
  { team: "Port Harcourt", target: 2_250_000, achieved: 1_980_000, orders: 35, commission: 241_000, status: "Active" },
  { team: "Kano", target: 2_250_000, achieved: 1_620_000, orders: 31, commission: 198_000, status: "Active" },
  { team: "Kano", target: 2_250_000, achieved: 1_440_000, orders: 28, commission: 176_000, status: "Active" },
  { team: "Abuja", target: 2_250_000, achieved: 1_210_000, orders: 24, commission: 148_000, status: "Active" },
  { team: "Abuja", target: 2_250_000, achieved: 940_000, orders: 17, commission: 112_000, status: "Active" },
  { team: "Port Harcourt", target: 2_250_000, achieved: 330_000, orders: 6, commission: 41_000, status: "Active" },
  { team: "Kano", target: 2_250_000, achieved: 880_000, orders: 15, commission: 96_000, status: "Active" },
];

export const MOCK_LEADERBOARD = [
  { name: "Chinedu Okeke", team: "Port Harcourt team", sales: 2_740_000, orders: 46, newCustomers: 18, targetPct: 100, rank: 1 },
  { name: "Bisi Adebayo", team: "Abuja team", sales: 2_310_000, orders: 39, newCustomers: 16, targetPct: 100, rank: 2 },
  { name: "Grace Akpan", team: "Port Harcourt team", sales: 1_980_000, orders: 35, newCustomers: 14, targetPct: 88, rank: 3 },
  { name: "Yusuf Danladi", team: "Kano", sales: 1_620_000, orders: 31, newCustomers: 12, targetPct: 68, rank: 4 },
  { name: "Zainab Musa", team: "Kano", sales: 1_440_000, orders: 28, newCustomers: 11, targetPct: 60, rank: 5 },
  { name: "Uche Obi", team: "Abuja", sales: 1_210_000, orders: 24, newCustomers: 10, targetPct: 55, rank: 6 },
  { name: "Tayo Ojo", team: "Abuja", sales: 940_000, orders: 17, newCustomers: 7, targetPct: 43, rank: 7 },
  { name: "Kelechi Ume", team: "Port Harcourt", sales: 330_000, orders: 6, newCustomers: 2, targetPct: 14, rank: 8 },
  { name: "Halima Sule", team: "Kano", sales: 880_000, orders: 15, newCustomers: 6, targetPct: 37, rank: 9 },
];

export const MOCK_WITHDRAWAL_EXTRAS = [
  { balance: 312_400, bank: "GTBank", accountName: "CHINEDU OKEKE", last4: "4471", requested: "20 min ago" },
  { balance: 204_000, bank: "Opay", accountName: "BISI ADEBAYO", last4: "9801", requested: "1 hr ago" },
  { balance: 77_300, bank: "Access Bank", accountName: "ZAINAB MUSA", last4: "2230", requested: "3 hrs ago" },
  { balance: 96_500, bank: "Kuda", accountName: "GRACE A. AKPAN", last4: "7712", requested: "5 hrs ago" },
  { balance: 118_000, bank: "First Bank", accountName: "YUSUF DANLADI", last4: "5521", requested: "Yesterday" },
  { balance: 81_800, bank: "GTBank", accountName: "UCHE OBI", last4: "1190", requested: "3 Nov" },
];

export type MockRepLink = {
  id: string;
  name: string;
  team: string;
  slug: string;
  clicks: number;
  installs: number;
  signups: number;
  firstOrders: number;
  status: "Active" | "Deactivated";
  market: string;
  created: string;
  referralCode: string;
};

export const MOCK_REP_LINKS: MockRepLink[] = [
  { id: "1", name: "Chinedu Okeke", team: "Port Harcourt", slug: "chinedu", clicks: 640, installs: 412, signups: 331, firstOrders: 184, status: "Active", market: "Mile 3 Market", created: "3 Sep 2026", referralCode: "CHINEDU24" },
  { id: "2", name: "Bisi Adebayo", team: "Abuja", slug: "bisi", clicks: 588, installs: 371, signups: 290, firstOrders: 151, status: "Active", market: "Wuse Market", created: "12 Aug 2026", referralCode: "BISI24" },
  { id: "3", name: "Grace Akpan", team: "Port Harcourt", slug: "grace", clicks: 512, installs: 330, signups: 262, firstOrders: 131, status: "Active", market: "Oil Mill Market", created: "4 Jul 2026", referralCode: "GRACE24" },
  { id: "4", name: "Yusuf Danladi", team: "Kano", slug: "yusuf", clicks: 470, installs: 289, signups: 221, firstOrders: 102, status: "Active", market: "Kwari Market", created: "21 Jun 2026", referralCode: "YUSUF24" },
  { id: "5", name: "Zainab Musa", team: "Kano", slug: "zainab", clicks: 431, installs: 262, signups: 198, firstOrders: 88, status: "Active", market: "Sabon Gari", created: "2 Jun 2026", referralCode: "ZAINAB24" },
  { id: "6", name: "Uche Obi", team: "Abuja", slug: "uche", clicks: 402, installs: 241, signups: 176, firstOrders: 70, status: "Active", market: "Garki Market", created: "18 May 2026", referralCode: "UCHE24" },
  { id: "7", name: "Tayo Ojo", team: "Abuja", slug: "tayo", clicks: 330, installs: 188, signups: 129, firstOrders: 41, status: "Active", market: "Utako", created: "9 Apr 2026", referralCode: "TAYO24" },
  { id: "8", name: "Kelechi Ume", team: "Port Harcourt", slug: "kelechi", clicks: 214, installs: 96, signups: 58, firstOrders: 12, status: "Active", market: "Mile 1 Market", created: "28 Mar 2026", referralCode: "KELECHI24" },
  { id: "9", name: "Emeka Dike", team: "Kano", slug: "emeka", clicks: 152, installs: 74, signups: 41, firstOrders: 9, status: "Deactivated", market: "Kurmi Market", created: "11 Feb 2026", referralCode: "EMEKA24" },
];

export const MOCK_REP_LINK_STATS = {
  links: 24,
  active: 22,
  deactivated: 2,
  clicks: 6214,
  installs: 3742,
  signups: 2816,
  firstOrders: 1296,
};

export const MOCK_ATTRIBUTION_ROWS = MOCK_REP_LINKS.filter((r) => r.status === "Active").map((r, i) => ({
  rank: i + 1,
  ...r,
  clickToInstall: Math.round((r.installs / r.clicks) * 100),
  installToSignup: Math.round((r.signups / r.installs) * 100),
  signupToOrder: Math.round((r.firstOrders / r.signups) * 100),
}));

export const MOCK_RECENT_ORDERS = [
  { id: "ORD-2851", customer: "Tolu Adewale", product: "Thermocool, Braburn", amount: 311_500, commission: 6_245, status: "In Transit" },
  { id: "ORD-2838", customer: "Mama Ebara Store", product: "6 items", amount: 212_000, commission: 4_250, status: "Delivered" },
  { id: "ORD-2829", customer: "Ikeja Clinic", product: "Nexus AC", amount: 412_000, commission: 8_250, status: "Delivered" },
  { id: "ORD-2817", customer: "Kato Garko", product: "Samsung A15", amount: 216_000, commission: 4_450, status: "Processing" },
  { id: "ORD-2808", customer: "Blessing Ama", product: "Hisense 43in x2", amount: 278_000, commission: 0, status: "Cancelled" },
];

export const MOCK_TARGET_HISTORY = [
  { month: "November", achieved: 2_740_000, target: 2_250_000, pct: 122 },
  { month: "October", achieved: 2_610_000, target: 2_250_000, pct: 98 },
  { month: "September", achieved: 2_030_000, target: 2_000_000, pct: 104 },
  { month: "August", achieved: 1_740_000, target: 2_000_000, pct: 87 },
];

export const MOCK_MEMBER_WITHDRAWALS = [
  { when: "Today", amount: 250_000, status: "Waiting" },
  { when: "14 Oct", amount: 180_000, status: "Paid" },
  { when: "12 Sep", amount: 150_000, status: "Paid" },
];

export const MOCK_MEMBER_PROFILE = {
  phone: "0803 112 4471",
  email: "chinedu.okeke@plenti.ng",
  location: "Rumukola, Port Harcourt",
  team: "Port Harcourt team",
  lead: "Ngozi Eze",
  joined: "March 2025",
  customersServed: 38,
  bonusUnlocked: 2_250_000,
};

export function downloadBlob(data: BlobPart, filename: string, mime = "application/octet-stream") {
  const blob = data instanceof Blob ? data : new Blob([data], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function unwrapList<T = any>(payload: any): T[] {
  if (Array.isArray(payload)) return payload as T[];
  if (Array.isArray(payload?.data)) return payload.data as T[];
  if (Array.isArray(payload?.data?.data)) return payload.data.data as T[];
  return [];
}

export function unwrapItem<T = any>(payload: any): T | null {
  if (!payload) return null;
  if (payload.data && !Array.isArray(payload.data)) return payload.data as T;
  return payload as T;
}

export function teamNameOf(source: any, fallback: string): string {
  const name =
    pickString(
      source?.team?.name,
      source?.team_name,
      typeof source?.team === "string" ? source.team : "",
      source?.department,
    ) || fallback;
  return name.replace(/ team$/i, "");
}

export function leaderNameOf(source: any, fallback: string): string {
  return (
    pickString(
      source?.leader?.name,
      source?.lead?.name,
      source?.manager?.name,
      source?.led_by,
      source?.leader_name,
    ) || fallback
  );
}

export function membersCountOf(source: any, fallback: number): number {
  if (Array.isArray(source?.members)) return source.members.length;
  return num(source?.members_count ?? source?.reps_count ?? source?.member_count, fallback);
}

export function payToDetails(payTo: any, fallback: {
  bank: string;
  accountName: string;
  last4: string;
}) {
  if (!payTo || typeof payTo !== "object") {
    return {
      bank: fallback.bank,
      accountName: fallback.accountName,
      last4: maskAccount(null, fallback.last4),
      masked: formatAccountMask(null, fallback.last4),
    };
  }
  const accountNumber = pickString(
    payTo.account_number,
    payTo.last4,
    payTo.account_last4,
  );
  return {
    bank: pickString(payTo.bank, payTo.bank_name, payTo.name) || fallback.bank,
    accountName:
      pickString(payTo.account_name, payTo.accountName, payTo.account_holder) ||
      fallback.accountName,
    last4: maskAccount(accountNumber, fallback.last4),
    masked: formatAccountMask(accountNumber, fallback.last4),
  };
}

export function maskAccount(value?: string | null, last4Fallback = "4471"): string {
  const digits = (value || "").replace(/\D/g, "");
  if (digits.length >= 4) return `***${digits.slice(-4)}`;
  return `***${last4Fallback}`;
}

export function formatAccountMask(
  value?: string | null,
  last4Fallback = "4471",
): string {
  const digits = (value || "").replace(/\D/g, "");
  if (digits.length >= 8) {
    return `${digits.slice(0, 4)} ••• ${digits.slice(-4)}`;
  }
  if (digits.length >= 4) {
    return `•••• ••• ${digits.slice(-4)}`;
  }
  return `•••• ••• ${last4Fallback}`;
}

export function withdrawalCheckLines(checks?: {
  delivered_orders_count?: number;
  since_date?: string;
  since_date_label?: string;
  open_refunds_count?: number;
  in_progress_orders_count?: number;
  pending_commission_amount?: number;
} | null): string[] | null {
  if (!checks) return null;
  const delivered = num(checks.delivered_orders_count);
  const refunds = num(checks.open_refunds_count);
  const inProgress = num(checks.in_progress_orders_count);
  const pending = num(checks.pending_commission_amount);
  const since = checks.since_date_label || checks.since_date || "-";
  return [
    `Commission comes from ${delivered} delivered order${delivered === 1 ? "" : "s"} since ${since}`,
    refunds === 0
      ? "No open refunds on his orders"
      : `${refunds} open refund${refunds === 1 ? "" : "s"} on his orders`,
    `${inProgress} order${inProgress === 1 ? "" : "s"} still in progress. ${formatNaira(pending)} commission is pending and not included`,
  ];
}

export function withdrawalStatusLabel(
  status: string,
  displayStatus?: string | null,
  exceedsBalance?: boolean,
): string {
  if (exceedsBalance) return "More than balance";
  const s = (displayStatus || status || "").toLowerCase();
  if (s === "pending" || s === "waiting") return "Waiting";
  if (s === "approved" || s === "paid" || s === "success") return "Paid";
  if (s === "rejected" || s === "declined") return "Declined";
  if (s.includes("balance")) return "More than balance";
  return status ? status[0].toUpperCase() + status.slice(1) : "Waiting";
}

export function orderStatusTone(status: string): { bg: string; text: string } {
  const s = status.toLowerCase();
  if (s.includes("deliver")) return { bg: "#ECFDF3", text: "#027A48" };
  if (s.includes("transit")) return { bg: "#EEF4FF", text: "#3538CD" };
  if (s.includes("process")) return { bg: "#FFFAEB", text: "#B54708" };
  if (s.includes("cancel") || s.includes("refund")) return { bg: "#FEF3F2", text: "#B42318" };
  return { bg: "#F2F4F7", text: "#344054" };
}

export function pct(achieved: number, target: number): number {
  if (!target) return 0;
  return Math.round((achieved / target) * 100);
}
