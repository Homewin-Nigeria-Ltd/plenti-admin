import { create } from "zustand";
import api from "@/lib/api";

const ALERT_SETTINGS_PATH = "/api/admin/notifications/alert-settings";

export type AlertEventKey =
  | "new_order"
  | "order_waiting"
  | "low_stock"
  | "transfer_approval"
  | "refund_over_limit"
  | "vendor_application"
  | "vendor_listing_waiting"
  | "vendor_settlement_failed"
  | "pay_later_missed"
  | "withdrawal_request";

export type AlertChannels = {
  in_dashboard: boolean;
  sound: boolean;
  email: boolean;
  sms: boolean;
};

export type AlertSettingRow = {
  event: AlertEventKey;
  title: string;
  audience: string;
  available: boolean;
} & AlertChannels;

type AlertChannelPut = {
  dashboard?: boolean;
  sound?: boolean;
  email?: boolean;
  sms?: boolean;
};

const EVENT_META: Array<{
  event: AlertEventKey;
  title: string;
  audience: string;
  defaults: AlertChannels;
}> = [
  {
    event: "new_order",
    title: "New order",
    audience: "Everyone on orders",
    defaults: { in_dashboard: true, sound: true, email: true, sms: true },
  },
  {
    event: "order_waiting",
    title: "Order waiting over 5 minutes",
    audience: "Super Admin, Sales Managers",
    defaults: { in_dashboard: true, sound: true, email: true, sms: false },
  },
  {
    event: "low_stock",
    title: "Low or out of stock",
    audience: "Inventory Managers",
    defaults: { in_dashboard: true, sound: false, email: true, sms: false },
  },
  {
    event: "transfer_approval",
    title: "Transfer needs approval",
    audience: "Managers at the sending warehouse",
    defaults: { in_dashboard: true, sound: false, email: true, sms: false },
  },
  {
    event: "refund_over_limit",
    title: "Refund over ₦250,000",
    audience: "Super Admin",
    defaults: { in_dashboard: true, sound: false, email: true, sms: true },
  },
  {
    event: "vendor_application",
    title: "New vendor application",
    audience: "Super Admin, Operations",
    defaults: { in_dashboard: true, sound: false, email: true, sms: false },
  },
  {
    event: "vendor_listing_waiting",
    title: "Vendor listing waiting over 24 hours",
    audience: "Product Managers",
    defaults: { in_dashboard: true, sound: false, email: true, sms: false },
  },
  {
    event: "vendor_settlement_failed",
    title: "Vendor settlement failed",
    audience: "Finance",
    defaults: { in_dashboard: true, sound: false, email: true, sms: false },
  },
  {
    event: "pay_later_missed",
    title: "Pay later payment missed",
    audience: "Finance, Collections",
    defaults: { in_dashboard: true, sound: false, email: true, sms: false },
  },
  {
    event: "withdrawal_request",
    title: "Withdrawal request",
    audience: "Sales Managers, Finance",
    defaults: { in_dashboard: true, sound: true, email: true, sms: false },
  },
];

const EVENT_KEYS = new Set(EVENT_META.map((item) => item.event));

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function asBool(value: unknown, fallback: boolean): boolean {
  if (typeof value === "boolean") return value;
  if (value === 1 || value === "1" || value === "true") return true;
  if (value === 0 || value === "0" || value === "false") return false;
  return fallback;
}

function getApiErrorMessage(err: unknown): string {
  if (!isRecord(err)) return "Request failed";
  const response = isRecord(err.response) ? err.response : null;
  const data = response && isRecord(response.data) ? response.data : null;
  if (data && typeof data.message === "string" && data.message.trim()) {
    return data.message;
  }
  return "Request failed";
}

function unwrapPayload(payload: unknown): unknown {
  if (Array.isArray(payload) || !isRecord(payload)) return payload;
  if (Object.keys(payload).some((key) => EVENT_KEYS.has(key as AlertEventKey))) {
    return payload;
  }
  const nested =
    payload.data ??
    payload.alerts ??
    payload.alert_settings ??
    payload.settings ??
    payload.events;
  if (nested !== undefined && nested !== payload) {
    return unwrapPayload(nested);
  }
  return payload;
}

function channelsOf(
  raw: Record<string, unknown>,
  fallback: AlertChannels,
): AlertChannels {
  return {
    in_dashboard: asBool(
      raw.in_dashboard ?? raw.dashboard ?? raw.in_app,
      fallback.in_dashboard,
    ),
    sound: asBool(raw.sound ?? raw.play_sound, fallback.sound),
    email: asBool(raw.email, fallback.email),
    sms: asBool(raw.sms, fallback.sms),
  };
}

function mapRows(payload: unknown): AlertSettingRow[] {
  const source = unwrapPayload(payload);
  const byEvent = new Map<string, Record<string, unknown>>();

  if (Array.isArray(source)) {
    for (const item of source) {
      if (!isRecord(item)) continue;
      const event = String(item.event ?? item.key ?? item.type ?? "");
      if (!event) continue;
      byEvent.set(event, item);
    }
  } else if (isRecord(source)) {
    const nested =
      Object.keys(source).some((key) => EVENT_KEYS.has(key as AlertEventKey))
        ? source
        : isRecord(source.settings)
          ? source.settings
          : source;
    for (const [event, value] of Object.entries(nested)) {
      if (isRecord(value)) byEvent.set(event, value);
    }
  }

  return EVENT_META.map((meta) => {
    const raw = byEvent.get(meta.event) ?? {};
    const label = typeof raw.label === "string" ? raw.label.trim() : "";
    return {
      event: meta.event,
      title: label || meta.title,
      audience: meta.audience,
      available: asBool(raw.available, true),
      ...channelsOf(raw, meta.defaults),
    };
  });
}

export function defaultAlertRows(): AlertSettingRow[] {
  return EVENT_META.map((meta) => ({
    event: meta.event,
    title: meta.title,
    audience: meta.audience,
    available: true,
    ...meta.defaults,
  }));
}

function payloadHasEvents(payload: unknown): boolean {
  const source = unwrapPayload(payload);
  if (Array.isArray(source)) {
    return source.some(
      (item) =>
        isRecord(item) && EVENT_KEYS.has(String(item.event ?? item.key ?? item.type) as AlertEventKey),
    );
  }
  if (!isRecord(source)) return false;
  const nested = isRecord(source.settings) ? source.settings : source;
  return Object.keys(nested).some((key) => EVENT_KEYS.has(key as AlertEventKey));
}

function toPutBody(
  rows: AlertSettingRow[],
  previous: AlertSettingRow[],
): { alerts: Record<string, AlertChannelPut> } {
  const prevByEvent = new Map(previous.map((row) => [row.event, row]));
  const alerts: Record<string, AlertChannelPut> = {};

  for (const row of rows) {
    if (!EVENT_KEYS.has(row.event)) continue;
    const prev = prevByEvent.get(row.event);
    const channels: AlertChannelPut = {};
    if (!prev || prev.in_dashboard !== row.in_dashboard) {
      channels.dashboard = row.in_dashboard;
    }
    if (!prev || prev.sound !== row.sound) channels.sound = row.sound;
    if (!prev || prev.email !== row.email) channels.email = row.email;
    if (!prev || prev.sms !== row.sms) channels.sms = row.sms;
    if (Object.keys(channels).length > 0) {
      alerts[row.event] = channels;
    }
  }

  return { alerts };
}

type AlertSettingsStore = {
  rows: AlertSettingRow[];
  loading: boolean;
  saving: boolean;
  error: string | null;
  fetchAlertSettings: () => Promise<void>;
  saveAlertSettings: (rows: AlertSettingRow[]) => Promise<boolean>;
};

export const useAlertSettingsStore = create<AlertSettingsStore>((set, get) => ({
  rows: defaultAlertRows(),
  loading: true,
  saving: false,
  error: null,

  fetchAlertSettings: async () => {
    set({ loading: true, error: null });
    try {
      const res = await api.get(ALERT_SETTINGS_PATH);
      set({
        rows: mapRows(res.data),
        loading: false,
      });
    } catch (error) {
      set({
        rows: defaultAlertRows(),
        loading: false,
        error: getApiErrorMessage(error),
      });
    }
  },

  saveAlertSettings: async (rows) => {
    const body = toPutBody(rows, get().rows);
    if (Object.keys(body.alerts).length === 0) return true;
    set({ saving: true, error: null });
    try {
      const res = await api.put(ALERT_SETTINGS_PATH, body);
      set({
        rows: payloadHasEvents(res.data) ? mapRows(res.data) : rows,
        saving: false,
      });
      return true;
    } catch (error) {
      set({ saving: false, error: getApiErrorMessage(error) });
      return false;
    }
  },
}));
