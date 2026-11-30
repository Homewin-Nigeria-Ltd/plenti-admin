import { create } from "zustand";
import api from "@/lib/api";
import {
  MOCK_ATTRIBUTION_ROWS,
  MOCK_REP_LINK_STATS,
  downloadBlob,
  num,
  pickString,
  teamNameOf,
  unwrapList,
} from "@/components/sales/salesView";

export type AttributionGrain = "daily" | "weekly" | "monthly";
export type AttributionRankBy = "installs" | "signups" | "orders";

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

function mapRow(raw: unknown, index: number): AttributionRow {
  const record = isRecord(raw) ? raw : {};
  const user = isRecord(record.user) ? record.user : {};
  const clicks = num(record.clicks ?? record.link_clicks);
  const installs = num(record.installs ?? record.app_installs);
  const signups = num(record.signups ?? record.sign_ups);
  const firstOrders = num(record.first_orders ?? record.first_order_count);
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

type AttributionQuery = {
  period?: AttributionGrain;
  rankBy?: AttributionRankBy;
  team?: string;
  market?: string;
  range?: string;
};

interface AttributionStore {
  funnel: AttributionFunnel;
  trend: Array<{ label: string; value: number }>;
  rows: AttributionRow[];
  teams: string[];
  markets: string[];
  lastQuery: AttributionQuery;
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
  lastQuery: {},
  loading: false,
  error: null,
  exporting: false,
  fetchAttribution: async (params = {}) => {
    set({ loading: true, error: null, lastQuery: params });
    try {
      const query = new URLSearchParams();
      if (params.period) query.set("period", params.period);
      if (params.rankBy) query.set("rank_by", params.rankBy);
      if (params.team && params.team !== "All teams") {
        query.set("team", params.team);
      }
      if (params.market && params.market !== "All markets") {
        query.set("market", params.market);
      }
      if (params.range && params.range !== "All reps") {
        query.set("range", params.range);
      }
      const suffix = query.toString() ? `?${query.toString()}` : "";
      const res = await api.get(`/api/admin/sales/attribution${suffix}`);
      const payload = unwrapPayload(res.data);
      const funnelRaw = isRecord(payload.funnel)
        ? payload.funnel
        : isRecord(payload.kpis)
          ? payload.kpis
          : payload;
      const trendRaw = unwrapList(
        payload.trend ?? payload.daily ?? payload.weekly ?? payload.chart,
      );
      const rowsRaw = unwrapList(
        payload.leaderboard ?? payload.rows ?? payload.data,
      );
      const teams = unwrapList(payload.teams).map((item) =>
        typeof item === "string"
          ? item
          : pickString(isRecord(item) ? item.name : ""),
      );
      const markets = unwrapList(
        payload.markets ?? payload.market_locations,
      ).map((item) =>
        typeof item === "string"
          ? item
          : pickString(isRecord(item) ? item.name : ""),
      );
      set({
        funnel: {
          clicks: num(funnelRaw.clicks ?? funnelRaw.link_clicks),
          installs: num(funnelRaw.installs ?? funnelRaw.app_installs),
          signups: num(funnelRaw.signups ?? funnelRaw.sign_ups),
          firstOrders: num(
            funnelRaw.first_orders ?? funnelRaw.first_order_count,
          ),
        },
        trend: trendRaw.map((item, index) => {
          const row = isRecord(item) ? item : {};
          return {
            label: pickString(row.label, row.date, row.period) || `${index + 1}`,
            value: num(row.value ?? row.installs ?? row.count),
          };
        }),
        rows: rowsRaw.map(mapRow),
        teams: teams.filter(Boolean),
        markets: markets.filter(Boolean),
        loading: false,
      });
    } catch (error: unknown) {
      set({
        error:
          error instanceof Error
            ? error.message
            : "Failed to fetch attribution",
        funnel: MOCK_REP_LINK_STATS,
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
        loading: false,
      });
    }
  },
  exportAttribution: async (params) => {
    set({ exporting: true });
    try {
      const query = get().lastQuery;
      const filters = params ?? {
        ...(query.period ? { period: query.period } : {}),
        ...(query.rankBy ? { rank_by: query.rankBy } : {}),
        ...(query.team && query.team !== "All teams" ? { team: query.team } : {}),
        ...(query.market && query.market !== "All markets"
          ? { market: query.market }
          : {}),
        ...(query.range && query.range !== "All reps" ? { range: query.range } : {}),
      };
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
