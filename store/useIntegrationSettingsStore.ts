import { create } from "zustand";
import api from "@/lib/api";

export type IntegrationStatus =
  | "connected"
  | "not_connected"
  | "needs_attention";

export type IntegrationCard = {
  key: string;
  name: string;
  category: string;
  description: string;
  status: IntegrationStatus;
  summary: string;
  editable: boolean;
  details: Record<string, unknown>;
  last_changed: {
    by_name: string;
    at: string;
  } | null;
};

const EDITABLE_KEYS = new Set(["paystack", "google_maps", "email"]);

const DISPLAY_ORDER = [
  "paystack",
  "monnify",
  "termii",
  "google_maps",
  "firebase",
  "email",
] as const;

export const MOCK_INTEGRATION_CARDS: IntegrationCard[] = [
  {
    key: "paystack",
    name: "Paystack",
    category: "Payments",
    description:
      "Cards, bank transfer and USSD at checkout. Refunds and vendor payouts go out through it.",
    status: "connected",
    summary: "Live mode · last payment 2 min ago",
    editable: true,
    details: {},
    last_changed: null,
  },
  {
    key: "monnify",
    name: "Monnify",
    category: "Payments",
    description:
      "Bank transfers and collections. Settings are managed on the server.",
    status: "connected",
    summary: "Managed on the server",
    editable: false,
    details: {},
    last_changed: null,
  },
  {
    key: "termii",
    name: "Termii",
    category: "SMS",
    description: "Order updates and delivery codes by SMS.",
    status: "connected",
    summary: "Balance ₦48,200 · about 12,000 SMS",
    editable: false,
    details: {},
    last_changed: null,
  },
  {
    key: "google_maps",
    name: "Google Maps",
    category: "Maps and distance",
    description: "Rider tracking, delivery distance and the 10 m broadcast radius.",
    status: "connected",
    summary: "41,280 calls this month",
    editable: true,
    details: {},
    last_changed: null,
  },
  {
    key: "firebase",
    name: "Firebase",
    category: "Push notifications",
    description: "Push to the customer, rider and sales rep apps.",
    status: "connected",
    summary: "3 apps linked",
    editable: false,
    details: {},
    last_changed: null,
  },
  {
    key: "email",
    name: "Email",
    category: "Email",
    description: "Receipts, invoices and admin emails. You can update the sending address.",
    status: "connected",
    summary: "Sending from mail.plenti.ng",
    editable: true,
    details: {},
    last_changed: null,
  },
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function pickString(...values: unknown[]): string {
  for (const value of values) {
    if (typeof value === "string" && value.trim()) return value.trim();
    if (typeof value === "number" && Number.isFinite(value)) return String(value);
  }
  return "";
}

function unwrapList(payload: unknown): unknown[] {
  if (Array.isArray(payload)) return payload;
  if (!isRecord(payload)) return [];
  if (Array.isArray(payload.data)) return payload.data;
  if (isRecord(payload.data) && Array.isArray(payload.data.data)) {
    return payload.data.data;
  }
  return [];
}

function unwrapItem(payload: unknown): Record<string, unknown> {
  if (!isRecord(payload)) return {};
  if (isRecord(payload.data) && !Array.isArray(payload.data)) return payload.data;
  return payload;
}

export function getApiErrorMessage(err: unknown): string {
  if (!isRecord(err)) return "Request failed";
  const response = isRecord(err.response) ? err.response : null;
  const data = response && isRecord(response.data) ? response.data : null;
  if (data && typeof data.message === "string" && data.message.trim()) {
    return data.message;
  }
  if (data && isRecord(data.errors)) {
    const first = Object.values(data.errors)[0];
    if (Array.isArray(first) && typeof first[0] === "string") return first[0];
  }
  return "Request failed";
}

function mapStatus(raw: unknown): IntegrationStatus {
  const value = pickString(raw).toLowerCase().replace(/[\s-]+/g, "_");
  if (value === "connected" || value === "live" || value === "active") {
    return "connected";
  }
  if (
    value === "needs_attention" ||
    value === "error" ||
    value === "expired" ||
    value === "attention"
  ) {
    return "needs_attention";
  }
  return "not_connected";
}

function mapCard(raw: unknown, fallback?: IntegrationCard): IntegrationCard {
  const row = isRecord(raw) ? raw : {};
  const key = pickString(row.key, row.id, fallback?.key) || "integration";
  const mock = MOCK_INTEGRATION_CARDS.find((item) => item.key === key);
  const base = fallback ?? mock;
  const details = isRecord(row.details) ? row.details : (base?.details ?? {});
  const lastRaw = row.last_changed;
  const lastChanged = isRecord(lastRaw)
    ? {
        by_name: pickString(lastRaw.by_name, lastRaw.by, lastRaw.name),
        at: pickString(lastRaw.at, lastRaw.updated_at, lastRaw.date),
      }
    : lastRaw === null || "last_changed" in row
      ? null
      : (base?.last_changed ?? null);
  return {
    key,
    name: pickString(row.name, base?.name) || key,
    category: pickString(row.category, base?.category) || "Integration",
    description: pickString(row.description, base?.description),
    status: row.status != null ? mapStatus(row.status) : (base?.status ?? "not_connected"),
    summary: pickString(row.summary, base?.summary) || "Not set up",
    editable: EDITABLE_KEYS.has(key),
    details,
    last_changed: lastChanged,
  };
}

function mergeCards(apiCards: IntegrationCard[]): IntegrationCard[] {
  const byKey = new Map(apiCards.map((card) => [card.key, card]));
  return DISPLAY_ORDER.map((key) => {
    const mock = MOCK_INTEGRATION_CARDS.find((item) => item.key === key);
    return byKey.get(key) ?? mock!;
  });
}

type IntegrationStore = {
  cards: IntegrationCard[];
  status: Record<string, unknown> | null;
  loading: boolean;
  saving: boolean;
  testing: boolean;
  error: string | null;
  fetchOverview: () => Promise<void>;
  updatePaystack: (payload: {
    public_key: string;
    secret_key: string;
    password: string;
  }) => Promise<IntegrationCard>;
  testPaystack: () => Promise<string>;
  updateGoogleMaps: (payload: {
    api_key: string;
    password: string;
  }) => Promise<IntegrationCard>;
  updateEmailSender: (payload: {
    from_address: string;
    password: string;
  }) => Promise<IntegrationCard>;
  testEmail: (test_email: string) => Promise<string>;
  testTermii: () => Promise<string>;
  fetchTermiiMessageStatus: (
    message_id: string,
    phone?: string,
  ) => Promise<Record<string, unknown>>;
};

function replaceCard(cards: IntegrationCard[], next: IntegrationCard) {
  const exists = cards.some((card) => card.key === next.key);
  if (!exists) return mergeCards([...cards, next]);
  return cards.map((card) => (card.key === next.key ? next : card));
}

export function isMaskedSecret(value: string): boolean {
  return value.includes("*");
}

export function integrationTopUpUrl(details: Record<string, unknown>): string {
  const url = details.top_up_url;
  return typeof url === "string" && /^https?:\/\//i.test(url) ? url : "";
}

export const useIntegrationSettingsStore = create<IntegrationStore>((set, get) => ({
  cards: [],
  status: null,
  loading: true,
  saving: false,
  testing: false,
  error: null,

  fetchOverview: async () => {
    set({ loading: true, error: null });
    try {
      const [overviewRes, statusRes] = await Promise.allSettled([
        api.get("/api/admin/integration-settings/overview"),
        api.get("/api/admin/integration-settings/status"),
      ]);
      const apiCards =
        overviewRes.status === "fulfilled"
          ? unwrapList(overviewRes.value.data).map((item) => mapCard(item))
          : [];
      const status =
        statusRes.status === "fulfilled"
          ? unwrapItem(statusRes.value.data)
          : null;
      set({
        cards: mergeCards(apiCards),
        status,
        loading: false,
        error:
          overviewRes.status === "rejected"
            ? getApiErrorMessage(overviewRes.reason)
            : null,
      });
    } catch (error) {
      set({
        cards: MOCK_INTEGRATION_CARDS,
        loading: false,
        error: getApiErrorMessage(error),
      });
    }
  },

  updatePaystack: async (payload) => {
    set({ saving: true });
    try {
      const res = await api.put(
        "/api/admin/integration-settings/paystack",
        payload,
      );
      const card = mapCard(unwrapItem(res.data), get().cards.find((c) => c.key === "paystack"));
      set({ cards: replaceCard(get().cards, card), saving: false });
      return card;
    } catch (error) {
      set({ saving: false });
      throw new Error(getApiErrorMessage(error));
    }
  },

  testPaystack: async () => {
    set({ testing: true });
    try {
      const res = await api.post("/api/admin/integration-settings/paystack/test");
      const payload = unwrapItem(res.data);
      set({ testing: false });
      return pickString(payload.message) || "Connection test succeeded";
    } catch (error) {
      set({ testing: false });
      throw new Error(getApiErrorMessage(error));
    }
  },

  updateGoogleMaps: async (payload) => {
    set({ saving: true });
    try {
      const res = await api.put(
        "/api/admin/integration-settings/google-maps",
        payload,
      );
      const card = mapCard(
        unwrapItem(res.data),
        get().cards.find((c) => c.key === "google_maps"),
      );
      set({ cards: replaceCard(get().cards, card), saving: false });
      return card;
    } catch (error) {
      set({ saving: false });
      throw new Error(getApiErrorMessage(error));
    }
  },

  updateEmailSender: async (payload) => {
    set({ saving: true });
    try {
      const res = await api.put(
        "/api/admin/integration-settings/email/sender",
        payload,
      );
      const card = mapCard(unwrapItem(res.data), get().cards.find((c) => c.key === "email"));
      set({ cards: replaceCard(get().cards, card), saving: false });
      return card;
    } catch (error) {
      set({ saving: false });
      throw new Error(getApiErrorMessage(error));
    }
  },

  testEmail: async (test_email) => {
    set({ testing: true });
    try {
      const res = await api.post("/api/admin/integration-settings/email/test", {
        test_email,
      });
      const payload = unwrapItem(res.data);
      set({ testing: false });
      return pickString(payload.message) || "Test email sent";
    } catch (error) {
      set({ testing: false });
      throw new Error(getApiErrorMessage(error));
    }
  },

  testTermii: async () => {
    set({ testing: true });
    try {
      const res = await api.post("/api/admin/integration-settings/termii/test");
      const payload = unwrapItem(res.data);
      set({ testing: false });
      return pickString(payload.message) || "SMS connection test succeeded";
    } catch (error) {
      set({ testing: false });
      throw new Error(getApiErrorMessage(error));
    }
  },

  fetchTermiiMessageStatus: async (message_id, phone) => {
    const res = await api.get(
      "/api/admin/integration-settings/termii/message-status",
      { params: { message_id, ...(phone ? { phone } : {}) } },
    );
    return unwrapItem(res.data);
  },
}));
