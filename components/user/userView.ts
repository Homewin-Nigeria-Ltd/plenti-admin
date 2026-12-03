import type {
  AdminUser,
  CustomerProfile,
  DeactivatePreview,
  UserRoleOption,
  UsersOptions,
  UserTransferTarget,
  UserWarehouseOption,
} from "@/types/UserTypes";

export const MOCK_ROLE_OPTIONS: UserRoleOption[] = [
  {
    id: null,
    name: "Inventory Manager",
    slug: "inventory-manager",
    description: "Stock, transfers and approvals for their warehouses",
    permissions: [],
  },
  {
    id: null,
    name: "Sales Manager",
    slug: "sales-manager",
    description: "Their team, targets and withdrawal requests",
    permissions: [],
  },
  {
    id: null,
    name: "Support",
    slug: "support",
    description: "Tickets, orders and refund requests",
    permissions: [],
  },
  {
    id: null,
    name: "Finance",
    slug: "finance",
    description: "Refunds, payouts and reports",
    permissions: [],
  },
  {
    id: null,
    name: "Super Admin",
    slug: "super-admin",
    description: "Everything, including settings and users",
    permissions: [],
  },
];

export const MOCK_WAREHOUSES: UserWarehouseOption[] = [
  { id: 1, name: "Abuja North" },
  { id: 2, name: "Port Harcourt" },
  { id: 3, name: "Kano Main" },
];

/** `role_filter` query values for the Admin Users tab. */
export const ADMIN_ROLE_FILTERS = [
  { id: "all", label: "All roles" },
  { id: "super_admin", label: "Super Admin" },
  { id: "managers", label: "Managers" },
  { id: "sales_reps", label: "Sales Reps" },
  { id: "support", label: "Support" },
] as const;

/** `segment` query values for the Customers tab. */
export const CUSTOMER_FILTERS = [
  { id: "all", label: "All" },
  { id: "new_this_month", label: "New this month" },
  { id: "with_wallet_balance", label: "With wallet balance" },
  { id: "pay_later_approved", label: "Pay later approved" },
  { id: "blocked", label: "Blocked" },
] as const;

const AVATAR_PALETTE = [
  { bg: "#D1FADF", text: "#027A48" },
  { bg: "#FCE7F6", text: "#C11574" },
  { bg: "#CFFAFE", text: "#0E7490" },
  { bg: "#E0E7FF", text: "#3538CD" },
  { bg: "#FEF0C7", text: "#B54708" },
  { bg: "#E9D7FE", text: "#6941C6" },
  { bg: "#FEE4E2", text: "#B42318" },
  { bg: "#D1E9FF", text: "#175CD3" },
] as const;

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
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

export function unwrapUsersList(payload: unknown): unknown[] {
  if (Array.isArray(payload)) return payload;
  if (!isRecord(payload)) return [];
  const data = payload.data;
  if (Array.isArray(data)) return data;
  if (isRecord(data)) {
    if (Array.isArray(data.items)) return data.items;
    if (Array.isArray(data.data)) return data.data;
  }
  if (Array.isArray(payload.items)) return payload.items;
  return [];
}

export function unwrapUsersPaging(
  payload: unknown,
  fallback: { page: number; perPage: number; total: number },
) {
  const root = isRecord(payload) ? payload : {};
  const meta = isRecord(root.meta)
    ? root.meta
    : isRecord(root.pagination)
      ? root.pagination
      : {};
  return {
    current_page: num(meta.current_page, fallback.page),
    per_page: num(meta.per_page, fallback.perPage),
    total: num(meta.total, fallback.total),
    last_page: num(meta.last_page, 1),
  };
}

export function nullableNum(value: unknown): number | null {
  if (value == null || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

export function userInitials(name: string): string {
  const parts = (name || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "U";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
}

export function userAvatarTone(name: string) {
  const str = name || "?";
  let hash = 0;
  for (let i = 0; i < str.length; i += 1) {
    hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
  }
  return AVATAR_PALETTE[hash % AVATAR_PALETTE.length];
}

function warehousesOf(raw: Record<string, unknown>): string | null {
  const label = pickString(raw.warehouses_label);
  if (label) return label;
  const list = raw.warehouses;
  if (Array.isArray(list) && list.length > 0) {
    const names = list
      .map((item) =>
        typeof item === "string"
          ? item
          : isRecord(item)
            ? pickString(item.name, item.label)
            : "",
      )
      .filter(Boolean);
    return names.length > 0 ? names.join(", ") : null;
  }
  return null;
}

export function mapAdminUser(raw: unknown): AdminUser | null {
  if (!isRecord(raw) || raw.id == null) return null;
  const name = pickString(raw.name, raw.full_name) || "User";
  const twoStep = raw.two_step_enabled ?? raw.two_factor_enabled ?? raw.two_step_login;
  const spent = raw.spent ?? raw.amount_spent ?? 0;
  return {
    id: num(raw.id),
    name,
    email: pickString(raw.email),
    phone: pickString(raw.phone, raw.phone_number) || null,
    masked_phone: pickString(raw.masked_phone) || null,
    role: pickString(raw.role_label, raw.role, raw.role_name) || null,
    role_label: pickString(raw.role_label) || null,
    role_slug: pickString(raw.role_slug) || null,
    is_admin: Boolean(raw.is_admin),
    status: pickString(raw.status) || "active",
    status_badge: pickString(raw.status_badge) || null,
    is_verified: Boolean(raw.is_verified),
    avatar_url: pickString(raw.avatar_url, raw.avatar) || null,
    department: pickString(raw.department) || null,
    position: pickString(raw.position) || null,
    created_by_name: pickString(raw.created_by_name, raw.created_by) || null,
    total_orders: num(raw.orders_count ?? raw.total_orders),
    amount_spent: String(spent),
    spent_formatted: pickString(raw.spent_formatted) || null,
    location: pickString(raw.location) || null,
    address: pickString(raw.address) || null,
    city: pickString(raw.city) || null,
    warehouses: warehousesOf(raw),
    last_active_at: pickString(raw.last_active_at) || null,
    last_active_label: pickString(raw.last_active_label) || null,
    two_step_login: twoStep == null ? null : Boolean(twoStep),
    two_step_label: pickString(raw.two_step_label) || null,
    wallet_balance: num(raw.wallet_balance),
    wallet_balance_formatted: pickString(raw.wallet_balance_formatted) || null,
    team_name: pickString(raw.team_name) || null,
    first_order_at: pickString(raw.first_order_at) || null,
    latest_order_at: pickString(raw.latest_order_at) || null,
    first_order_date: pickString(raw.first_order_date) || null,
    latest_order_date: pickString(raw.latest_order_date) || null,
    joined_label: pickString(raw.joined_label) || null,
    joined_date: pickString(raw.joined_date, raw.created_at) || "",
    last_updated: pickString(raw.last_updated, raw.updated_at) || "",
  };
}

export function mapRoleOption(raw: unknown): UserRoleOption | null {
  if (!isRecord(raw)) return null;
  const name = pickString(raw.name, raw.label);
  if (!name) return null;
  const permissions = Array.isArray(raw.permissions)
    ? raw.permissions
        .filter(isRecord)
        .map((item) => ({
          id: item.id == null ? undefined : num(item.id),
          name: pickString(item.name, item.slug),
          slug: pickString(item.slug) || undefined,
        }))
        .filter((item) => item.name)
    : [];
  return {
    id: raw.id == null ? null : num(raw.id),
    name,
    slug: pickString(raw.slug) || slugify(name),
    description: pickString(raw.description),
    permissions,
  };
}

export function mapWarehouseOption(raw: unknown): UserWarehouseOption | null {
  if (!isRecord(raw) || raw.id == null) return null;
  const name = pickString(raw.name, raw.label);
  if (!name) return null;
  return { id: num(raw.id), name, location: pickString(raw.location) || null };
}

function asMapped<T>(raw: unknown, map: (item: unknown) => T | null): T[] {
  const list = Array.isArray(raw) ? raw : [];
  return list.map(map).filter((item): item is T => item != null);
}

export function mapUsersOptions(raw: unknown): UsersOptions {
  const payload = isRecord(raw) && isRecord(raw.data) ? raw.data : {};
  return {
    roles: asMapped(payload.roles, mapRoleOption),
    warehouses: asMapped(payload.warehouses, mapWarehouseOption),
  };
}

function mapTransferTarget(raw: unknown): UserTransferTarget | null {
  if (!isRecord(raw) || raw.id == null) return null;
  const name = pickString(raw.name);
  if (!name) return null;
  return {
    id: num(raw.id),
    name,
    team: pickString(raw.role_label, raw.team_name) || null,
  };
}

export function mapDeactivatePreview(
  raw: unknown,
  fallback: AdminUser,
): DeactivatePreview {
  const payload = isRecord(raw) && isRecord(raw.data) ? raw.data : {};
  const user = isRecord(payload.user) ? payload.user : {};
  const impact = isRecord(payload.impact) ? payload.impact : {};
  return {
    name: pickString(user.name) || fallback.name,
    role: pickString(user.role_label) || fallback.role,
    team: pickString(user.team_name) || fallback.team_name || null,
    subtitle: pickString(user.subtitle) || null,
    customers_count: num(impact.customers_count),
    open_orders_count: num(impact.open_orders_count),
    commission_amount: num(impact.pending_commission_amount),
    commission_formatted: pickString(impact.pending_commission_formatted) || null,
    will_revoke_sessions: impact.will_revoke_sessions !== false,
    requires_reassignment: Boolean(impact.requires_reassignment),
    transfer_targets: asMapped(payload.reassign_candidates, mapTransferTarget),
  };
}

function str(value: unknown, fallback = ""): string {
  return pickString(value) || fallback;
}

export function mapCustomerProfile(raw: unknown): CustomerProfile | null {
  if (!isRecord(raw)) return null;
  const user = mapAdminUser(raw.data);
  if (!user) return null;
  const kpis = isRecord(raw.kpis) ? raw.kpis : {};
  const orders = isRecord(kpis.orders) ? kpis.orders : {};
  const spent = isRecord(kpis.spent) ? kpis.spent : {};
  const wallet = isRecord(kpis.wallet) ? kpis.wallet : {};
  const refunds = isRecord(kpis.refunds) ? kpis.refunds : {};
  const payLater = isRecord(raw.pay_later) ? raw.pay_later : null;
  return {
    header_subtitle: pickString(raw.header_subtitle) || null,
    user,
    kpis: {
      orders: { count: num(orders.count), subtitle: str(orders.subtitle, "-") },
      spent: {
        total_formatted: str(spent.total_formatted, "₦0"),
        subtitle: str(spent.subtitle, "-"),
      },
      wallet: {
        balance_formatted: str(wallet.balance_formatted, "₦0"),
        subtitle: str(wallet.subtitle, "-"),
      },
      refunds: { count: num(refunds.count), subtitle: str(refunds.subtitle, "-") },
    },
    orders: (Array.isArray(raw.orders) ? raw.orders : []).filter(isRecord).map((o) => ({
      id: num(o.id),
      order_number: str(o.order_number, "-"),
      items_summary: str(o.items_summary, "-"),
      total_formatted: str(o.total_formatted, "₦0"),
      status: str(o.status),
      status_label: str(o.status_label, "-"),
    })),
    addresses: (Array.isArray(raw.addresses) ? raw.addresses : [])
      .filter(isRecord)
      .map((a) => ({
        id: num(a.id),
        label: str(a.label, "Address"),
        is_default: Boolean(a.is_default),
        formatted_address: str(a.formatted_address, "-"),
      })),
    pay_later: payLater
      ? {
          status: str(payLater.status),
          status_label: str(payLater.status_label, "-"),
          limit_formatted: str(payLater.limit_formatted, "₦0"),
          in_use_formatted: str(payLater.in_use_formatted, "₦0"),
          active_agreement_reference: pickString(payLater.active_agreement_reference) || null,
          next_payment_label: pickString(payLater.next_payment_label) || null,
          paid_on_time_label: pickString(payLater.paid_on_time_label) || null,
        }
      : null,
    support_tickets: (Array.isArray(raw.support_tickets) ? raw.support_tickets : [])
      .filter(isRecord)
      .map((t) => ({
        id: num(t.id),
        ticket_number: str(t.ticket_number, "-"),
        subject: str(t.subject, "-"),
        status: str(t.status),
        status_label: str(t.status_label, "-"),
      })),
  };
}

function slugify(value: string): string {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export function splitName(fullName: string): { first_name: string; last_name: string } {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  return {
    first_name: parts[0] ?? "",
    last_name: parts.slice(1).join(" "),
  };
}

export function formatCount(value: number | null | undefined): string {
  if (value == null) return "-";
  return value.toLocaleString("en-US");
}

export function roleTone(role?: string | null): {
  className: string;
  pill: boolean;
} {
  const raw = (role ?? "").toLowerCase();
  if (raw.includes("super")) {
    return { className: "bg-[#101828] text-white", pill: true };
  }
  if (raw.includes("inventory")) {
    return { className: "bg-[#EEF4FF] text-[#2E5CDB]", pill: true };
  }
  if (raw.includes("manager")) {
    return { className: "bg-[#FFFAEB] text-[#B54708]", pill: true };
  }
  if (raw.includes("support")) {
    return { className: "bg-[#FFFAEB] text-[#B54708]", pill: true };
  }
  if (raw.includes("finance")) {
    return { className: "bg-[#ECFDF3] text-[#027A48]", pill: true };
  }
  return { className: "bg-[#F2F4F7] text-[#344054]", pill: true };
}

export function statusMeta(
  status?: string | null,
  badge?: string | null,
): {
  label: string;
  tone: "success" | "warning" | "danger" | "neutral" | "info";
} {
  const raw = (status ?? "active").toLowerCase();
  const label = badge?.trim();
  if (raw.includes("block") || raw.includes("reject")) {
    return { label: label || "Blocked", tone: "danger" };
  }
  if (raw.includes("suspend") || raw.includes("inactive") || raw.includes("deactiv")) {
    return { label: label || "Suspended", tone: "danger" };
  }
  if (raw.includes("pending") || raw.includes("invite")) {
    return { label: label || "Pending", tone: "warning" };
  }
  if (raw.includes("new")) return { label: label || "New", tone: "info" };
  return { label: label || "Active", tone: "success" };
}

export function isDeactivated(status?: string | null): boolean {
  const raw = (status ?? "").toLowerCase();
  return (
    raw.includes("inactive") ||
    raw.includes("deactiv") ||
    raw.includes("suspend") ||
    raw.includes("block")
  );
}

export function isDeleted(status?: string | null): boolean {
  return (status ?? "").toLowerCase().includes("delete");
}

export const EMPTY_USER_OPTIONS: UsersOptions = {
  roles: [],
  warehouses: [],
};
