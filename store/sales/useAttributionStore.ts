import { create } from "zustand";
import api from "@/lib/api";
import {
  MOCK_ATTRIBUTION_ROWS,
  MOCK_REP_LINK_STATS,
  downloadBlob,
  monthRange,
  num,
  pickString,
  teamNameOf,
  toIsoDate,
  unwrapList,
} from "@/components/sales/salesView";

export type AttributionGrain = "daily" | "weekly" | "monthly";
export type AttributionRankBy = "installs" | "sign_ups" | "first_orders";
export type AttributionDatePreset = "this_month" | "last_30";

export type AttributionRow = {
  id: string;
  rank: number;
  name: string;
  team: string;
  clicks: number;
  installs: number;
  signups: number;
  firstOrders: number;
  clickToInstall: number;
  installToSignup: number;
  signupToOrder: number;
};

export type AttributionFunnel = {
  clicks: number;
  installs: number;
  signups: number;
  firstOrders: number;
};

export type AttributionOption = {
  id: string;
  name: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function unwrapPayload(res: unknown): Record<string, unknown> {
  if (!isRecord(res)) return {};
  const data = res.data;
  if (isRecord(data) && !Array.isArray(data)) return data;
  return res;
}

function pct(part: number, whole: number): number {
  if (!whole) return 0;
  return Math.round((part / whole) * 100);
}

function kpiCount(raw: unknown): number {
  if (isRecord(raw)) return num(raw.count ?? raw.value);
  return num(raw);
}

function mapRow(raw: unknown, index: number): AttributionRow {
  const record = isRecord(raw) ? raw : {};
  const user = isRecord(record.user) ? record.user : isRecord(record.rep) ? record.rep : {};
  const clicks = kpiCount(record.clicks ?? record.link_clicks);
  const installs = kpiCount(record.installs ?? record.app_installs);
  const signups = kpiCount(record.signups ?? record.sign_ups);
  const firstOrders = kpiCount(record.first_orders ?? record.first_order_count);
  return {
    id: String(record.id ?? user.id ?? index + 1),
    rank: num(record.rank, index + 1),
    name: pickString(record.name, user.name) || "Sales rep",
    team: teamNameOf(record, "-") || "-",
    clicks,
    installs,
    signups,
    firstOrders,
    clickToInstall: num(record.click_to_install_pct, pct(installs, clicks)),
    installToSignup: num(record.install_to_signup_pct, pct(signups, installs)),
    signupToOrder: num(record.signup_to_order_pct, pct(firstOrders, signups)),
  };
}

function mapOptions(raw: unknown): AttributionOption[] {
  return unwrapList(raw)
    .map((item) => {
      if (typeof item === "string" && item.trim()) {
        return { id: item, name: item };
      }
      const row = isRecord(item) ? item : {};
      const id = pickString(row.id, row.value, row.slug);
      const name = pickString(row.name, row.label, row.market, row.location);
      if (!id && !name) return null;
      return { id: id || name, name: name || id };
    })
    .filter((row): row is AttributionOption => row != null);
}

export function datesFromPreset(preset: AttributionDatePreset): {
  start_date: string;
  end_date: string;
} {
  if (preset === "last_30") {
    const end = new Date();
    const start = new Date();
    start.setDate(start.getDate() - 29);
    return { start_date: toIsoDate(start), end_date: toIsoDate(end) };
  }
  const range = monthRange();
  return { start_date: range.start, end_date: range.end };
}

export type AttributionQuery = {
  startDate?: string;
  endDate?: string;
  datePreset?: AttributionDatePreset;
  granularity?: AttributionGrain;
  rankBy?: AttributionRankBy;
  repId?: string;
  teamId?: string;
  market?: string;
  page?: number;
  perPage?: number;
};

export function attributionParams(
  query: AttributionQuery = {},
): Record<string, string> {
  const dates = datesFromPreset(query.datePreset ?? "this_month");
  const start = query.startDate || dates.start_date;
  const end = query.endDate || dates.end_date;
  const teamId = query.teamId && query.teamId !== "all" ? query.teamId : "all";
  const repId = query.repId && query.repId !== "all" ? query.repId : "all";
  const market =
    query.market && query.market !== "all" && query.market !== "All markets"
      ? query.market
      : "all";
  return {
    start_date: start,
    end_date: end,
    rep_id: repId,
    team_id: teamId,
    market,
    granularity: query.granularity ?? "weekly",
    rank_by: query.rankBy ?? "installs",
    per_page: String(query.perPage ?? 8),
    page: String(query.page ?? 1),
  };
}

interface AttributionStore {
  funnel: AttributionFunnel;
  trend: Array<{ label: string; value: number }>;
  rows: AttributionRow[];
  teams: AttributionOption[];
  markets: AttributionOption[];
  reps: AttributionOption[];
  lastQuery: AttributionQuery;
  pagination: {
    current_page: number;
    last_page: number;
    total: number;
    per_page: number;
  } | null;
  loading: boolean;
  error: string | null;
  exporting: boolean;
  fetchAttribution: (params?: AttributionQuery) => Promise<void>;
  exportAttribution: (params?: Record<string, string>) => Promise<boolean>;
}

export const useAttributionStore = create<AttributionStore>((set, get) => ({
  funnel: {
    clicks: 0,
    installs: 0,
    signups: 0,
    firstOrders: 0,
  },
  trend: [],
  rows: [],
  teams: [],
  markets: [],
  reps: [],
  lastQuery: {},
  pagination: null,
  loading: false,
  error: null,
  exporting: false,
  fetchAttribution: async (params = {}) => {
    const merged = { ...get().lastQuery, ...params };
    set({ loading: true, error: null, lastQuery: merged });
    try {
      const query = new URLSearchParams(attributionParams(merged));
      const res = await api.get(
        `/api/admin/sales/attribution?${query.toString()}`,
      );
      const payload = unwrapPayload(res.data);
      const funnelRaw = isRecord(payload.funnel)
        ? payload.funnel
        : isRecord(payload.kpis)
          ? payload.kpis
          : payload;
      const steps = unwrapList(funnelRaw.steps);
      const stepCount = (...keys: string[]) => {
        const step = steps.find(
          (item) => isRecord(item) && keys.includes(String(item.key)),
        );
        return isRecord(step) ? num(step.count) : 0;
      };
      const trendRaw = unwrapList(
        payload.trend ??
          payload.activity ??
          payload.activity_by_day ??
          payload.daily ??
          payload.weekly ??
          payload.chart,
      );
      const rowsSource =
        payload.leaderboard ?? payload.ranked ?? payload.rows ?? payload.data;
      const rowsRaw = unwrapList(rowsSource);
      const nested =
        isRecord(payload.data) && !Array.isArray(payload.data)
          ? payload.data
          : payload;
      const pageSource =
        isRecord(rowsSource) && !Array.isArray(rowsSource)
          ? rowsSource
          : nested;
      const nextTeams = mapOptions(payload.teams);
      const nextMarkets = mapOptions(
        payload.markets ?? payload.market_locations,
      );
      const nextReps = mapOptions(payload.reps ?? payload.sales_reps);
      set({
        funnel: {
          clicks:
            funnelRaw.clicks != null || funnelRaw.link_clicks != null
              ? kpiCount(funnelRaw.clicks ?? funnelRaw.link_clicks)
              : stepCount("clicks", "link_clicks"),
          installs:
            funnelRaw.installs != null || funnelRaw.app_installs != null
              ? kpiCount(funnelRaw.installs ?? funnelRaw.app_installs)
              : stepCount("installs", "app_installs"),
          signups:
            funnelRaw.signups != null || funnelRaw.sign_ups != null
              ? kpiCount(funnelRaw.signups ?? funnelRaw.sign_ups)
              : stepCount("signups", "sign_ups"),
          firstOrders:
            funnelRaw.first_orders != null
              ? kpiCount(funnelRaw.first_orders)
              : stepCount("first_orders"),
        },
        trend: trendRaw.map((item, index) => {
          const row = isRecord(item) ? item : {};
          return {
            label:
              pickString(row.label, row.date, row.period, row.day, row.week) ||
              `${index + 1}`,
            value: num(row.value ?? row.installs ?? row.count ?? row.total),
          };
        }),
        rows: rowsRaw.map(mapRow),
        teams: nextTeams.length ? nextTeams : get().teams,
        markets: nextMarkets.length ? nextMarkets : get().markets,
        reps: nextReps.length ? nextReps : get().reps,
        pagination: {
          current_page: num(
            pageSource.current_page ??
              nested.current_page ??
              payload.current_page,
            merged.page ?? 1,
          ),
          last_page: num(
            pageSource.last_page ?? nested.last_page ?? payload.last_page,
            1,
          ),
          total: num(
            pageSource.total ?? nested.total ?? payload.total,
            rowsRaw.length,
          ),
          per_page: num(
            pageSource.per_page ?? nested.per_page ?? payload.per_page,
            merged.perPage ?? 8,
          ),
        },
        loading: false,
      });
    } catch (error: unknown) {
      set({
        error:
          error instanceof Error
            ? error.message
            : "Failed to fetch attribution",
        funnel: {
          clicks: MOCK_REP_LINK_STATS.clicks,
          installs: MOCK_REP_LINK_STATS.installs,
          signups: MOCK_REP_LINK_STATS.signups,
          firstOrders: MOCK_REP_LINK_STATS.firstOrders,
        },
        rows: MOCK_ATTRIBUTION_ROWS.map((row, index) => ({
          id: row.id,
          rank: index + 1,
          name: row.name,
          team: row.team,
          clicks: row.clicks,
          installs: row.installs,
          signups: row.signups,
          firstOrders: row.firstOrders,
          clickToInstall: row.clickToInstall,
          installToSignup: row.installToSignup,
          signupToOrder: row.signupToOrder,
        })),
        trend: [
          { label: "27 Oct", value: 42 },
          { label: "3 Nov", value: 58 },
          { label: "10 Nov", value: 71 },
          { label: "17 Nov", value: 64 },
        ],
        pagination: {
          current_page: 1,
          last_page: 1,
          total: MOCK_ATTRIBUTION_ROWS.length,
          per_page: 8,
        },
        loading: false,
      });
    }
  },
  exportAttribution: async (params) => {
    set({ exporting: true });
    try {
      const filters = params ?? attributionParams(get().lastQuery);
      const res = await api.get("/api/admin/sales/attribution/export", {
        params: filters,
        responseType: "blob",
        headers: { Accept: "text/csv, application/octet-stream, */*" },
      });
      const blob =
        res.data instanceof Blob
          ? res.data
          : new Blob([res.data], { type: "text/csv" });
      if (blob.type.includes("application/json")) {
        set({ exporting: false });
        return false;
      }
      downloadBlob(blob, "attribution.csv", blob.type || "text/csv");
      set({ exporting: false });
      return true;
    } catch {
      set({ exporting: false });
      return false;
    }
  },
}));
