import { create } from "zustand";
import api from "@/lib/api";
import {
  MOCK_REP_LINK_STATS,
  MOCK_REP_LINKS,
  type MockRepLink,
  num,
  pickString,
  relativeTime,
  teamNameOf,
  unwrapItem,
  unwrapList,
  downloadBlob,
} from "@/components/sales/salesView";
import { PAGE_SIZE } from "@/lib/constant";

export type RepLinkRow = MockRepLink & {
  userId?: number | null;
  teamId?: number | null;
  avatarUrl?: string | null;
  href?: string | null;
};

export type RepLinkOptionRep = {
  id: number;
  name: string;
  email?: string | null;
};

export type RepLinkTeamOption = {
  id: number;
  name: string;
};

export type RepLinkOptions = {
  reps: RepLinkOptionRep[];
  teams: RepLinkTeamOption[];
  markets: string[];
};

export type CreateRepLinkPayload = {
  user_id: number;
  slug: string;
  sales_team_id?: number;
  market_location?: string;
  code?: string;
  is_active: boolean;
};

export type UpdateRepLinkPayload = {
  slug?: string;
  sales_team_id?: number;
  market_location?: string;
  is_active?: boolean;
};

export type BulkUploadOptions = {
  dryRun?: boolean;
  skipErrors?: boolean;
};

export type BulkUploadResult = {
  ok: boolean;
  dryRun: boolean;
  created: number;
  skipped: number;
  failed: number;
  message: string;
  errors: string[];
};

export type RepLinkFunnelStep = {
  key: string;
  label: string;
  count: number;
  pct: number | null;
};

export type RepLinkDetail = {
  link: RepLinkRow;
  position: string;
  funnel: {
    clicks: number;
    installs: number;
    signups: number;
    firstOrders: number;
    rangeLabel: string;
    steps: RepLinkFunnelStep[];
  };
  kpiHints: {
    clicks: string;
    installs: string;
    signups: string;
    firstOrders: string;
  };
  activity: Array<{ label: string; value: number; peak?: boolean }>;
  attributions: Array<{
    name: string;
    event: string;
    via: string;
    when: string;
  }>;
  ownerHistory: string;
  lastClick: string;
  deactivatedAtLabel: string | null;
  referralTypedCount: number;
};

type RepLinkSummary = {
  links: number;
  active: number;
  deactivated: number;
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

function isActiveStatus(raw: Record<string, unknown>): boolean {
  if (raw.is_active === false || raw.is_active === 0) return false;
  const status = String(raw.status ?? raw.state ?? "").toLowerCase();
  if (status === "deactivated" || status === "inactive" || status === "disabled") {
    return false;
  }
  return true;
}

function mapMarket(raw: unknown): string {
  if (typeof raw === "string") return raw.trim();
  if (isRecord(raw)) {
    return pickString(raw.name, raw.label, raw.market, raw.location);
  }
  return "";
}

export function mapRepLink(raw: unknown, fallback?: MockRepLink): RepLinkRow {
  const record = isRecord(raw) ? raw : {};
  const user = isRecord(record.user) ? record.user : isRecord(record.rep) ? record.rep : {};
  const id = record.id ?? user.id ?? fallback?.id ?? "";
  const slug =
    pickString(record.slug, record.link_name, fallback?.slug) || String(id);
  const active = isActiveStatus(record);
  const createdRaw = pickString(
    record.created_at_label,
    record.created_label,
    record.created_at,
    record.created,
  );
  return {
    id: String(id),
    userId: num(record.user_id ?? user.id, NaN) || null,
    name:
      pickString(record.name, user.name, record.rep_name, fallback?.name) ||
      "Sales rep",
    avatarUrl:
      (typeof record.avatar_url === "string" && record.avatar_url) ||
      (typeof user.avatar_url === "string" && user.avatar_url) ||
      null,
    team: teamNameOf(record, "-") || "-",
    teamId:
      num(
        record.sales_team_id ??
          record.team_id ??
          (isRecord(record.team) ? record.team.id : null),
        NaN,
      ) || null,
    slug,
    href:
      pickString(record.url, record.link, record.download_link) ||
      `plenti.link/${slug}`,
    clicks: num(record.clicks ?? record.link_clicks, fallback?.clicks ?? 0),
    installs: num(
      record.installs ?? record.app_installs,
      fallback?.installs ?? 0,
    ),
    signups: num(
      record.signups ?? record.sign_ups,
      fallback?.signups ?? 0,
    ),
    firstOrders: num(
      record.first_orders ?? record.first_order_count,
      fallback?.firstOrders ?? 0,
    ),
    status: active ? "Active" : "Deactivated",
    market:
      pickString(
        record.market,
        record.market_location,
        record.location,
        fallback?.market,
      ) || "-",
    created: createdRaw
      ? relativeTime(createdRaw) === "-"
        ? createdRaw
        : relativeTime(createdRaw)
      : fallback?.created || "-",
    referralCode:
      pickString(
        record.code,
        isRecord(record.referral_code) ? record.referral_code.code : record.referral_code,
        fallback?.referralCode,
      ) || slug.toUpperCase(),
  };
}

function kpiCount(raw: unknown): number {
  if (isRecord(raw)) return num(raw.count ?? raw.value);
  return num(raw);
}

function kpiPct(raw: unknown): number {
  if (isRecord(raw)) return num(raw.conversion_pct ?? raw.pct);
  return num(raw);
}

function mapSummary(raw: unknown, rows: RepLinkRow[]): RepLinkSummary {
  const record = isRecord(raw) ? raw : {};
  const funnel = isRecord(record.funnel) ? record.funnel : record;
  const kpis = isRecord(record.kpis) ? record.kpis : funnel;
  const source = { ...record, ...funnel, ...kpis };
  const links =
    source.links == null && source.total == null
      ? rows.length
      : num(source.links ?? source.total, rows.length);
  const active =
    source.active == null
      ? rows.filter((row) => row.status === "Active").length
      : num(source.active);
  const deactivated =
    source.deactivated == null
      ? rows.filter((row) => row.status === "Deactivated").length
      : num(source.deactivated);
  return {
    links,
    active,
    deactivated,
    clicks: num(source.clicks ?? source.link_clicks),
    installs: num(source.installs ?? source.app_installs),
    signups: num(source.signups ?? source.sign_ups),
    firstOrders: num(source.first_orders ?? source.first_order_count),
  };
}

function mapOptions(raw: unknown): RepLinkOptions {
  const record = isRecord(raw) ? raw : {};
  const repsRaw = unwrapList(
    record.reps ?? record.eligible_reps ?? record.sales_reps ?? record.users,
  );
  const teamsRaw = unwrapList(record.teams);
  const marketsRaw = Array.isArray(record.markets)
    ? record.markets
    : Array.isArray(record.market_locations)
      ? record.market_locations
      : [];
  return {
    reps: repsRaw
      .map((item): RepLinkOptionRep | null => {
        const row = isRecord(item) ? item : {};
        const id = num(row.id, NaN);
        const name = pickString(row.name, row.full_name);
        if (!id || !name) return null;
        return {
          id,
          name,
          email: pickString(row.email) || null,
        };
      })
      .filter((row): row is RepLinkOptionRep => row != null),
    teams: teamsRaw
      .map((item) => {
        const row = isRecord(item) ? item : {};
        const id = num(row.id, NaN);
        const name = pickString(row.name);
        if (!id || !name) return null;
        return { id, name };
      })
      .filter((row): row is RepLinkTeamOption => row != null),
    markets: marketsRaw.map(mapMarket).filter(Boolean),
  };
}

function mapDetail(raw: unknown, fallbackId: string): RepLinkDetail {
  const payload = unwrapPayload(raw);
  const nested = isRecord(payload.data) && !Array.isArray(payload.data)
    ? payload.data
    : payload;
  const details = isRecord(nested.details) ? nested.details : {};
  const referral = isRecord(nested.referral_code)
    ? nested.referral_code
    : {};
  const kpis = isRecord(nested.kpis) ? nested.kpis : {};
  const funnelRaw = isRecord(nested.funnel) ? nested.funnel : {};
  const rep = isRecord(nested.rep) ? nested.rep : {};
  const link = mapRepLink({
    ...nested,
    team: nested.team ?? details.team,
    market_location:
      nested.market_location ?? details.market_location,
    created_at: details.created_at_label ?? details.created_at,
    code: pickString(referral.code, nested.code),
  });
  const steps = unwrapList(funnelRaw.steps).map((item): RepLinkFunnelStep => {
    const row = isRecord(item) ? item : {};
    return {
      key: pickString(row.key) || "step",
      label: pickString(row.label) || "Step",
      count: num(row.count),
      pct: row.pct == null ? null : num(row.pct),
    };
  });
  const stepOf = (key: string) => steps.find((step) => step.key === key);
  const clicks =
    kpis.link_clicks != null || kpis.clicks != null
      ? kpiCount(kpis.link_clicks ?? kpis.clicks)
      : (stepOf("clicks")?.count ?? 0);
  const installs =
    kpis.app_installs != null || kpis.installs != null
      ? kpiCount(kpis.app_installs ?? kpis.installs)
      : (stepOf("installs")?.count ?? 0);
  const signups =
    kpis.sign_ups != null || kpis.signups != null
      ? kpiCount(kpis.sign_ups ?? kpis.signups)
      : (stepOf("sign_ups")?.count ?? 0);
  const firstOrders =
    kpis.first_orders != null
      ? kpiCount(kpis.first_orders)
      : (stepOf("first_orders")?.count ?? 0);
  const clicksRange =
    pickString(
      isRecord(kpis.link_clicks) ? kpis.link_clicks.range_label : "",
      funnelRaw.range_label,
    ) || "Funnel";
  const activityRaw = unwrapList(
    nested.activity_by_day ??
      nested.activity ??
      nested.daily_activity ??
      nested.trend,
  );
  const attributionsRaw = unwrapList(
    nested.recent_attributions ??
      nested.attributions ??
      nested.recent_events,
  );
  return {
    link: {
      ...link,
      id: link.id || fallbackId,
      created:
        pickString(details.created_at_label) || link.created || "-",
    },
    position: pickString(rep.position, nested.position) || "Sales-rep",
    funnel: {
      clicks,
      installs,
      signups,
      firstOrders,
      rangeLabel: pickString(funnelRaw.range_label, clicksRange) || "Clicks to first order",
      steps,
    },
    kpiHints: {
      clicks: clicksRange,
      installs: `${kpiPct(kpis.app_installs)}% of clicks`,
      signups: `${kpiPct(kpis.sign_ups)}% of installs`,
      firstOrders: `${kpiPct(kpis.first_orders)}% of sign-ups`,
    },
    activity: activityRaw.map((item, index) => {
      const row = isRecord(item) ? item : {};
      return {
        label: pickString(row.label, row.date, row.day) || `Day ${index + 1}`,
        value: num(row.total ?? row.value ?? row.installs ?? row.count),
        peak: Boolean(row.is_peak),
      };
    }),
    attributions: attributionsRaw.map((item) => {
      const row = isRecord(item) ? item : {};
      const user = isRecord(row.user) ? row.user : {};
      return {
        name: pickString(row.name, user.name, row.customer) || "Customer",
        event: pickString(row.event, row.type, row.status) || "Signed up",
        via: pickString(row.via, row.source) || "Link",
        when:
          pickString(row.when, row.time_ago) ||
          relativeTime(pickString(row.created_at, row.occurred_at)),
      };
    }),
    ownerHistory:
      pickString(
        details.owner_history_label,
        nested.owner_history_label,
        nested.owner_history,
      ) || `${link.name.split(" ")[0] || "Rep"} only`,
    lastClick:
      pickString(
        details.last_click_label,
        details.last_click_at,
        nested.last_click_label,
        nested.last_click_at,
      ) || "-",
    deactivatedAtLabel:
      pickString(nested.deactivated_at_label, nested.deactivated_at) || null,
    referralTypedCount: num(
      referral.typed_this_month_count ?? nested.typed_this_month_count,
    ),
  };
}

type RepLinkQuery = {
  page?: number;
  perPage?: number;
  search?: string;
  teamId?: number | string;
  status?: string;
};

interface RepLinksStore {
  links: RepLinkRow[];
  summary: RepLinkSummary;
  teams: RepLinkTeamOption[];
  options: RepLinkOptions;
  pagination: {
    current_page: number;
    last_page: number;
    total: number;
    per_page: number;
  } | null;
  lastQuery: RepLinkQuery;
  loading: boolean;
  error: string | null;
  saving: boolean;
  optionsLoading: boolean;
  detail: RepLinkDetail | null;
  detailLoading: boolean;
  fetchLinks: (params?: RepLinkQuery) => Promise<void>;
  fetchOptions: () => Promise<void>;
  fetchLink: (id: string | number) => Promise<RepLinkDetail | null>;
  createLink: (payload: CreateRepLinkPayload) => Promise<RepLinkRow | null>;
  bulkUpload: (
    file: File,
    options?: BulkUploadOptions,
  ) => Promise<BulkUploadResult | null>;
  downloadBulkTemplate: () => Promise<boolean>;
  toggleLink: (id: string | number) => Promise<boolean>;
  reassignLink: (id: string | number, userId: number) => Promise<boolean>;
  updateLink: (
    id: string | number,
    payload: UpdateRepLinkPayload,
  ) => Promise<boolean>;
}

function paginationOf(
  payload: Record<string, unknown>,
  page: number,
  perPage: number,
  totalFallback: number,
) {
  const nested =
    isRecord(payload.data) && !Array.isArray(payload.data)
      ? payload.data
      : payload;
  const meta = isRecord(payload.meta)
    ? payload.meta
    : isRecord(nested.meta)
      ? nested.meta
      : {};
  return {
    current_page: num(
      nested.current_page ?? payload.current_page ?? meta.current_page,
      page,
    ),
    last_page: num(
      nested.last_page ?? payload.last_page ?? meta.last_page,
      1,
    ),
    total: num(nested.total ?? payload.total ?? meta.total, totalFallback),
    per_page: num(
      nested.per_page ?? payload.per_page ?? meta.per_page,
      perPage,
    ),
  };
}

function axiosBody(error: unknown): unknown {
  if (typeof error !== "object" || error == null || !("response" in error)) {
    return null;
  }
  const response = (error as { response?: { data?: unknown } }).response;
  return response?.data ?? null;
}

function formDataForCsv(file: File, dryRun: boolean, skipErrors: boolean) {
  const form = new FormData();
  form.append("file", file);
  form.append("dry_run", dryRun ? "1" : "0");
  form.append("skip_errors", skipErrors ? "1" : "0");
  return form;
}

function isJsonUpload(file: File): boolean {
  const name = file.name.toLowerCase();
  return name.endsWith(".json") || file.type.includes("application/json");
}

async function jsonArrayFromFile(file: File): Promise<unknown[]> {
  const parsed: unknown = JSON.parse(await file.text());
  if (Array.isArray(parsed)) return parsed;
  if (isRecord(parsed)) {
    const rows = unwrapList(
      parsed.links ?? parsed.data ?? parsed.rows ?? parsed.items,
    );
    if (rows.length) return rows;
  }
  throw new Error("JSON must be an array of rep links");
}

function mapBulkError(item: unknown): string {
  if (typeof item === "string" && item.trim()) return item.trim();
  if (!isRecord(item)) return "";
  const row = pickString(item.row, item.line, item.index);
  const message =
    pickString(item.message, item.error, item.reason, item.detail) ||
    "Invalid row";
  return row ? `Row ${row}: ${message}` : message;
}

function mapBulkResult(
  raw: unknown,
  dryRun: boolean,
  ok: boolean,
): BulkUploadResult {
  const envelope = isRecord(raw) ? raw : {};
  const payload = unwrapPayload(raw);
  const errorsRaw = unwrapList(
    payload.errors ?? payload.failed_rows ?? payload.invalid_rows,
  );
  const errors = errorsRaw.map(mapBulkError).filter(Boolean);
  return {
    ok,
    dryRun,
    created: num(
      payload.created ??
        payload.created_count ??
        payload.success_count ??
        payload.valid ??
        payload.valid_count ??
        payload.would_create,
    ),
    skipped: num(payload.skipped ?? payload.skipped_count),
    failed: num(
      payload.failed ??
        payload.failed_count ??
        payload.error_count ??
        payload.invalid ??
        payload.invalid_count,
      errors.length,
    ),
    message:
      pickString(payload.message, envelope.message) ||
      (ok
        ? dryRun
          ? "Dry run complete"
          : "Upload complete"
        : "Could not upload rep links"),
    errors,
  };
}

const EMPTY_SUMMARY: RepLinkSummary = {
  links: 0,
  active: 0,
  deactivated: 0,
  clicks: 0,
  installs: 0,
  signups: 0,
  firstOrders: 0,
};

export const useRepLinksStore = create<RepLinksStore>((set, get) => ({
  links: [],
  summary: EMPTY_SUMMARY,
  teams: [],
  options: { reps: [], teams: [], markets: [] },
  pagination: null,
  lastQuery: {},
  loading: false,
  error: null,
  saving: false,
  optionsLoading: false,
  detail: null,
  detailLoading: false,
  fetchLinks: async (params = {}) => {
    const merged = { ...get().lastQuery, ...params };
    const page = merged.page ?? 1;
    const perPage = merged.perPage ?? PAGE_SIZE;
    set({ loading: true, error: null, lastQuery: merged });
    try {
      const query = new URLSearchParams({
        page: String(page),
        per_page: String(perPage),
      });
      if (merged.search?.trim()) query.set("search", merged.search.trim());
      if (merged.teamId && merged.teamId !== "all") {
        query.set("team_id", String(merged.teamId));
      }
      if (merged.status && merged.status !== "all") {
        query.set("status", merged.status);
      }
      const res = await api.get(`/api/admin/sales/rep-links?${query.toString()}`);
      const payload = unwrapPayload(res.data);
      const rows = unwrapList(payload.data ?? payload.items ?? payload).map(
        (item) => mapRepLink(item),
      );
      const teamsRaw = unwrapList(payload.teams);
      const mappedTeams = teamsRaw
        .map((item) => {
          const row = isRecord(item) ? item : {};
          const id = num(row.id, NaN);
          const name = pickString(row.name);
          if (!id || !name) return null;
          return { id, name };
        })
        .filter((row): row is RepLinkTeamOption => row != null);
      set({
        links: rows,
        summary: mapSummary(
          payload.summary ?? payload.kpis ?? payload.funnel ?? payload,
          rows,
        ),
        teams: mappedTeams.length ? mappedTeams : get().teams,
        pagination: paginationOf(payload, page, perPage, rows.length),
        loading: false,
      });
    } catch (error: unknown) {
      set({
        error:
          error instanceof Error ? error.message : "Failed to fetch rep links",
        links: MOCK_REP_LINKS,
        summary: MOCK_REP_LINK_STATS,
        pagination: {
          current_page: 1,
          last_page: 1,
          total: MOCK_REP_LINKS.length,
          per_page: perPage,
        },
        loading: false,
      });
    }
  },
  fetchOptions: async () => {
    set({ optionsLoading: true });
    try {
      const res = await api.get("/api/admin/sales/rep-links/options");
      const payload = unwrapPayload(res.data);
      const options = mapOptions(payload);
      set({
        options,
        teams: options.teams.length ? options.teams : get().teams,
        optionsLoading: false,
      });
    } catch {
      set({ optionsLoading: false });
    }
  },
  fetchLink: async (id) => {
    set({ detailLoading: true });
    try {
      const res = await api.get(`/api/admin/sales/rep-links/${id}`);
      const detail = mapDetail(res.data, String(id));
      set({ detail, detailLoading: false });
      return detail;
    } catch {
      const existing = get().links.find((row) => row.id === String(id) || row.slug === String(id));
      const fallback = existing ?? MOCK_REP_LINKS[0];
      const detail: RepLinkDetail = {
        link: existing ?? { ...fallback, slug: String(id), id: String(id) },
        position: "Sales-rep",
        funnel: {
          clicks: fallback.clicks,
          installs: fallback.installs,
          signups: fallback.signups,
          firstOrders: fallback.firstOrders,
          rangeLabel: "Clicks to first order",
          steps: [],
        },
        kpiHints: {
          clicks: "Funnel",
          installs: "0% of clicks",
          signups: "0% of installs",
          firstOrders: "0% of sign-ups",
        },
        activity: [],
        attributions: [],
        ownerHistory: `${fallback.name.split(" ")[0]} only`,
        lastClick: "-",
        deactivatedAtLabel: null,
        referralTypedCount: 0,
      };
      set({ detail, detailLoading: false });
      return detail;
    }
  },
  createLink: async (payload) => {
    set({ saving: true });
    try {
      const body: CreateRepLinkPayload = {
        user_id: payload.user_id,
        slug: payload.slug,
        is_active: payload.is_active,
      };
      if (payload.sales_team_id) body.sales_team_id = payload.sales_team_id;
      if (payload.market_location?.trim()) {
        body.market_location = payload.market_location.trim();
      }
      if (payload.code?.trim()) body.code = payload.code.trim();
      const res = await api.post("/api/admin/sales/rep-links", body);
      const created = mapRepLink(unwrapItem(res.data) ?? unwrapPayload(res.data));
      await get().fetchLinks();
      set({ saving: false });
      return created;
    } catch {
      set({ saving: false });
      return null;
    }
  },
  bulkUpload: async (file, options = {}) => {
    set({ saving: true });
    const dryRun = Boolean(options.dryRun);
    const skipErrors = Boolean(options.skipErrors);
    try {
      const query = new URLSearchParams();
      if (dryRun) query.set("dry_run", "1");
      if (skipErrors) query.set("skip_errors", "1");
      const url = `/api/admin/sales/rep-links/bulk-upload${
        query.toString() ? `?${query.toString()}` : ""
      }`;
      const res = isJsonUpload(file)
        ? await api.post(url, await jsonArrayFromFile(file))
        : await api.post(url, formDataForCsv(file, dryRun, skipErrors), {
            headers: { "Content-Type": undefined as unknown as string },
          });
      const result = mapBulkResult(res.data, dryRun, true);
      if (!dryRun) await get().fetchLinks();
      set({ saving: false });
      return result;
    } catch (error: unknown) {
      const result = mapBulkResult(axiosBody(error), dryRun, false);
      set({ saving: false });
      return result.message || result.errors.length ? result : null;
    }
  },
  downloadBulkTemplate: async () => {
    try {
      const res = await api.get(
        "/api/admin/sales/rep-links/bulk-upload/template",
        {
          responseType: "blob",
          headers: { Accept: "text/csv, application/octet-stream, */*" },
        },
      );
      const blob =
        res.data instanceof Blob
          ? res.data
          : new Blob([res.data], { type: "text/csv" });
      if (blob.type.includes("application/json")) return false;
      const disposition = res.headers["content-disposition"];
      const match =
        typeof disposition === "string"
          ? disposition.match(/filename\*?=(?:UTF-8''|"?)([^";]+)/i)
          : null;
      const filename = match?.[1]
        ? decodeURIComponent(match[1].replace(/"/g, ""))
        : "rep-links-template.csv";
      downloadBlob(blob, filename, blob.type || "text/csv");
      return true;
    } catch {
      return false;
    }
  },
  toggleLink: async (id) => {
    set({ saving: true });
    try {
      await api.patch(`/api/admin/sales/rep-links/${id}/toggle`);
      await get().fetchLinks();
      set({ saving: false });
      return true;
    } catch {
      set({ saving: false });
      return false;
    }
  },
  reassignLink: async (id, userId) => {
    set({ saving: true });
    try {
      await api.patch(`/api/admin/sales/rep-links/${id}/reassign`, {
        user_id: userId,
      });
      await get().fetchLinks();
      set({ saving: false });
      return true;
    } catch {
      set({ saving: false });
      return false;
    }
  },
  updateLink: async (id, payload) => {
    set({ saving: true });
    try {
      const body: UpdateRepLinkPayload = {};
      if (payload.slug?.trim()) body.slug = payload.slug.trim();
      if (payload.sales_team_id) body.sales_team_id = payload.sales_team_id;
      if (payload.market_location != null) {
        body.market_location = payload.market_location.trim();
      }
      if (payload.is_active != null) body.is_active = payload.is_active;
      await api.patch(`/api/admin/sales/rep-links/${id}`, body);
      await get().fetchLinks();
      if (get().detail?.link.id === String(id)) {
        await get().fetchLink(id);
      }
      set({ saving: false });
      return true;
    } catch {
      set({ saving: false });
      return false;
    }
  },
}));
