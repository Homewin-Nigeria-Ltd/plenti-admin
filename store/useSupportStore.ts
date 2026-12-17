import api from "@/lib/api";
import type {
  CategoryStatistics,
  CreateTicketRequest,
  CreateTicketResult,
  ResolutionPeriod,
  ResolutionStatistics,
  SupportAgentOption,
  SupportOptionItem,
  SupportState,
  SupportStatistics,
  SupportTicketApi,
  SupportTicketDetail,
  SupportTicketOptions,
  SupportTicketsPagination,
} from "@/types/SupportTypes";
import { create } from "zustand";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function getApiErrorMessage(err: unknown): string | null {
  if (!isRecord(err)) return null;
  const response = (err as { response?: unknown }).response;
  if (!isRecord(response)) return null;
  const data = (response as { data?: unknown }).data;
  if (!isRecord(data)) return null;
  const message = data.message;
  return typeof message === "string" ? message : null;
}

/** Parse Laravel-style 422 field errors from `data` / `errors`. */
function getApiFieldErrors(
  err: unknown,
): Record<string, string[]> | undefined {
  if (!isRecord(err)) return undefined;
  const response = isRecord(err.response) ? err.response : null;
  const body = response && isRecord(response.data) ? response.data : null;
  if (!body) return undefined;

  const source = isRecord(body.data)
    ? body.data
    : isRecord(body.errors)
      ? body.errors
      : null;
  if (!source) return undefined;

  const out: Record<string, string[]> = {};
  for (const [key, value] of Object.entries(source)) {
    if (Array.isArray(value) && value.every((v) => typeof v === "string")) {
      out[key] = value as string[];
    } else if (typeof value === "string" && value.trim()) {
      out[key] = [value];
    }
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

function asOptionList(value: unknown): SupportOptionItem[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(isRecord)
    .map((row) => {
      const rawValue = row.value ?? row.slug ?? row.id;
      const valueStr =
        typeof rawValue === "string" || typeof rawValue === "number"
          ? String(rawValue)
          : "";
      const label =
        typeof row.label === "string" && row.label.trim()
          ? row.label.trim()
          : typeof row.name === "string" && row.name.trim()
            ? row.name.trim()
            : valueStr;
      return { value: valueStr, label };
    })
    .filter((item) => item.value !== "");
}

function asAgentList(value: unknown): SupportAgentOption[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(isRecord)
    .map((row) => {
      const id = Number(row.id ?? row.value);
      const name =
        typeof row.name === "string" && row.name.trim()
          ? row.name.trim()
          : typeof row.label === "string" && row.label.trim()
            ? row.label.trim()
            : `Admin ${id}`;
      const email =
        typeof row.email === "string" ? row.email : null;
      return { id, name, email };
    })
    .filter((agent) => Number.isFinite(agent.id) && agent.id > 0);
}

function parseTicketOptions(payload: unknown): SupportTicketOptions {
  const root = isRecord(payload) ? payload : {};
  const data = isRecord(root.data) ? root.data : root;
  return {
    channels: asOptionList(data.channels),
    categories: asOptionList(data.categories),
    priorities: asOptionList(data.priorities),
    agents: asAgentList(data.agents ?? data.admins ?? data.assignees),
  };
}

export const useSupportStore = create<SupportState>((set, get) => ({
  tickets: [],
  pagination: null,
  loadingTickets: false,
  ticketsError: null,

  singleTicket: null,
  loadingSingleTicket: false,
  singleTicketError: null,

  updatingPriority: false,
  updatingStatus: false,
  addingReply: false,
  creatingTicket: false,
  assigningTicket: false,
  uploadingAttachment: false,
  metricTickets: [],
  ticketOptions: null,
  loadingTicketOptions: false,

  statistics: null,
  loadingStatistics: false,
  statisticsError: null,

  resolutionStatistics: null,
  loadingResolutionStatistics: false,
  resolutionStatisticsError: null,

  categoryStatistics: null,
  loadingCategoryStatistics: false,
  categoryStatisticsError: null,

  fetchTickets: async (page = 1, perPage = 10, options) => {
    set({ loadingTickets: true, ticketsError: null });
    try {
      const { data } = await api.get<{
        status?: string;
        data?: {
          tickets?: SupportTicketApi[];
          pagination?: SupportTicketsPagination;
        };
      }>("/api/admin/support/tickets", {
        params: {
          page,
          per_page: perPage,
          ...(options?.search?.trim() && { search: options.search.trim() }),
          ...(options?.status && { status: options.status }),
          ...(options?.category && { category: options.category }),
          ...(options?.priority && { priority: options.priority }),
          ...(options?.channel && { channel: options.channel }),
          ...(options?.assigned_to && { assigned_to: options.assigned_to }),
        },
      });

      const payload = data?.data;
      const incoming = Array.isArray(payload?.tickets) ? payload.tickets : [];
      const pagination = payload?.pagination ?? null;
      if (options?.append) {
        const known = new Set(get().tickets.map((t) => t.id));
        set({
          tickets: [...get().tickets, ...incoming.filter((t) => !known.has(t.id))],
          pagination,
        });
      } else {
        set({ tickets: incoming, pagination });
      }
      return true;
    } catch (error: unknown) {
      const message =
        getApiErrorMessage(error) ?? "Failed to fetch support tickets";
      console.error("Error fetching support tickets =>", error);
      if (options?.append) {
        set({ ticketsError: message });
      } else {
        set({ ticketsError: message, tickets: [], pagination: null });
      }
      return false;
    } finally {
      set({ loadingTickets: false });
    }
  },

  fetchMetricTickets: async () => {
    try {
      const { data } = await api.get<{
        data?: { tickets?: SupportTicketApi[] };
      }>("/api/admin/support/tickets", {
        params: { page: 1, per_page: 100 },
      });
      const list = data?.data?.tickets;
      set({ metricTickets: Array.isArray(list) ? list : [] });
    } catch (error: unknown) {
      console.error("Error fetching ticket metrics =>", error);
    }
  },

  assignTicket: async (ticketId: string | number, assignedTo: number) => {
    const id = String(ticketId);
    set({ assigningTicket: true });
    try {
      const { data } = await api.post<{ status?: string }>(
        `/api/admin/support/tickets/${id}/assign`,
        { assigned_to: assignedTo },
      );
      if (data?.status !== "success") return false;
      await get().fetchSingleTicket(id);
      return true;
    } catch (error: unknown) {
      console.error("Error assigning ticket =>", error);
      return false;
    } finally {
      set({ assigningTicket: false });
    }
  },

  uploadTicketAttachment: async (ticketId: string | number, file: File) => {
    set({ uploadingAttachment: true });
    try {
      const form = new FormData();
      form.append("ticket_id", String(ticketId));
      form.append("file", file, file.name);
      const response = await fetch("/api/proxy/api/admin/support/upload-attachment", {
        method: "POST",
        body: form,
      });
      const body = (await response.json().catch(() => null)) as {
        status?: string;
        message?: string;
      } | null;
      if (!response.ok || (body?.status && body.status !== "success")) {
        return { ok: false as const, message: body?.message ?? "Failed to upload attachment" };
      }
      return { ok: true as const };
    } catch (error: unknown) {
      console.error("Error uploading ticket attachment =>", error);
      return { ok: false as const, message: "Failed to upload attachment" };
    } finally {
      set({ uploadingAttachment: false });
    }
  },

  fetchSingleTicket: async (id: string | number) => {
    const ticketId = String(id);
    set({ loadingSingleTicket: true, singleTicketError: null });
    try {
      const { data } = await api.get<{
        status?: string;
        data?: SupportTicketDetail;
      }>(`/api/admin/support/tickets/${ticketId}`);

      const ticket = data?.data ?? null;
      set({ singleTicket: ticket });
      return !!ticket;
    } catch (error: unknown) {
      const message =
        getApiErrorMessage(error) ?? "Failed to fetch ticket details";
      console.error("Error fetching single ticket =>", error);
      set({ singleTicketError: message, singleTicket: null });
      return false;
    } finally {
      set({ loadingSingleTicket: false });
    }
  },

  clearSingleTicket: () => {
    set({ singleTicket: null, singleTicketError: null });
  },

  updateTicketPriority: async (ticketId: string | number, priority: string) => {
    const id = String(ticketId);
    set({ updatingPriority: true });
    try {
      const { data } = await api.patch<{
        status?: string;
        data?: Partial<SupportTicketDetail>;
      }>(`/api/admin/support/tickets/${id}/priority`, { priority });

      if (data?.status !== "success" || !data?.data) {
        return false;
      }
      const current = get().singleTicket;
      const updated =
        current != null
          ? { ...current, ...data.data }
          : (data.data as SupportTicketDetail);
      const idNum = Number(id);
      set({
        singleTicket: updated,
        tickets: get().tickets.map((t) =>
          t.id === idNum ? { ...t, priority: data.data!.priority ?? t.priority } : t
        ),
      });
      return true;
    } catch (error: unknown) {
      console.error("Error updating ticket priority =>", error);
      return false;
    } finally {
      set({ updatingPriority: false });
    }
  },

  updateTicketStatus: async (ticketId: string | number, status: string) => {
    const id = String(ticketId);
    set({ updatingStatus: true });
    try {
      const { data } = await api.patch<{
        status?: string;
        data?: Partial<SupportTicketDetail>;
      }>(`/api/admin/support/tickets/${id}/status`, { status });

      if (data?.status !== "success" || !data?.data) {
        return false;
      }
      const current = get().singleTicket;
      const updated =
        current != null
          ? { ...current, ...data.data }
          : (data.data as SupportTicketDetail);
      const idNum = Number(id);
      set({
        singleTicket: updated,
        tickets: get().tickets.map((t) =>
          t.id === idNum ? { ...t, status: (data.data!.status ?? t.status) as SupportTicketApi["status"] } : t
        ),
      });
      return true;
    } catch (error: unknown) {
      console.error("Error updating ticket status =>", error);
      return false;
    } finally {
      set({ updatingStatus: false });
    }
  },

  addTicketReply: async (
    ticketId: string | number,
    message: string,
    isInternalNote = false,
  ) => {
    const id = String(ticketId);
    set({ addingReply: true });
    try {
      const { data } = await api.post<{
        status?: string;
        message?: string;
        data?: unknown;
      }>(`/api/admin/support/tickets/${id}/reply`, {
        message,
        is_internal_note: isInternalNote,
      });

      if (data?.status !== "success") {
        return false;
      }
      await get().fetchSingleTicket(id);
      return true;
    } catch (error: unknown) {
      console.error("Error adding ticket reply =>", error);
      return false;
    } finally {
      set({ addingReply: false });
    }
  },

  fetchTicketOptions: async () => {
    set({ loadingTicketOptions: true });
    try {
      const { data } = await api.get<{
        status?: string | boolean;
        data?: unknown;
      }>("/api/admin/support/tickets/options");
      set({ ticketOptions: parseTicketOptions(data) });
      return true;
    } catch (error: unknown) {
      console.error("Error fetching ticket options =>", error);
      return false;
    } finally {
      set({ loadingTicketOptions: false });
    }
  },

  createTicket: async (
    payload: CreateTicketRequest
  ): Promise<CreateTicketResult> => {
    set({ creatingTicket: true });
    try {
      const form = new FormData();
      form.append("user_id", String(payload.user_id));
      form.append("subject", payload.subject);
      form.append("category", payload.category);
      form.append("assigned_to", String(payload.assigned_to));
      if (payload.description != null) {
        form.append("description", payload.description);
      }
      if (payload.priority) form.append("priority", payload.priority);
      if (payload.channel) form.append("channel", payload.channel);
      if (payload.order_id != null && payload.order_id !== "") {
        form.append("order_id", String(payload.order_id));
      }
      if (payload.send_sms != null) {
        form.append("send_sms", payload.send_sms ? "1" : "0");
      }
      const files = (payload.attachments ?? []).slice(0, 5);
      files.forEach((file) => {
        form.append("attachments[]", file, file.name);
      });

      const response = await fetch("/api/proxy/api/admin/support/tickets", {
        method: "POST",
        body: form,
      });
      const body = (await response.json().catch(() => null)) as {
        status?: string;
        message?: string;
        data?: unknown;
      } | null;

      const okStatus =
        body?.status === "success" ||
        body?.status === "true" ||
        (body as { status?: boolean } | null)?.status === true;

      if (!response.ok || !okStatus) {
        const fieldErrors =
          body?.data && typeof body.data === "object" && body.data !== null
            ? Object.fromEntries(
                Object.entries(body.data as Record<string, unknown>).filter(
                  (entry): entry is [string, string[]] =>
                    Array.isArray(entry[1]) &&
                    entry[1].every((v) => typeof v === "string"),
                ),
              )
            : undefined;
        return {
          ok: false,
          message:
            (typeof body?.message === "string" && body.message) ||
            "Failed to create ticket",
          ...(fieldErrors && Object.keys(fieldErrors).length > 0
            ? { errors: fieldErrors }
            : {}),
        };
      }

      void get().fetchSupportStatistics();
      return { ok: true, data: body?.data };
    } catch (error: unknown) {
      const message =
        getApiErrorMessage(error) ?? "Failed to create ticket";
      const fieldErrors = getApiFieldErrors(error);
      console.error("Error creating ticket =>", error);
      return {
        ok: false,
        message,
        ...(fieldErrors ? { errors: fieldErrors } : {}),
      };
    } finally {
      set({ creatingTicket: false });
    }
  },

  fetchSupportStatistics: async () => {
    set({ loadingStatistics: true, statisticsError: null });
    try {
      const { data } = await api.get<{
        status?: string;
        data?: SupportStatistics;
      }>("/api/admin/support/tickets/statistics", {
        params: { period: "all" },
      });

      const statistics = data?.data ?? null;
      set({ statistics });
      return true;
    } catch (error: unknown) {
      const message =
        getApiErrorMessage(error) ?? "Failed to fetch support statistics";
      console.error("Error fetching support statistics =>", error);
      set({ statisticsError: message, statistics: null });
      return false;
    } finally {
      set({ loadingStatistics: false });
    }
  },

  fetchResolutionStatistics: async (period: ResolutionPeriod = "monthly") => {
    set({ loadingResolutionStatistics: true, resolutionStatisticsError: null });
    try {
      const { data } = await api.get<{
        status?: string;
        data?: ResolutionStatistics;
      }>("/api/admin/support/tickets/statistics/resolution", {
        params: { period },
      });

      const resolutionStatistics = data?.data ?? null;
      set({ resolutionStatistics });
      return true;
    } catch (error: unknown) {
      const message =
        getApiErrorMessage(error) ??
        "Failed to fetch resolution statistics";
      console.error("Error fetching resolution statistics =>", error);
      set({
        resolutionStatisticsError: message,
        resolutionStatistics: null,
      });
      return false;
    } finally {
      set({ loadingResolutionStatistics: false });
    }
  },

  fetchCategoryStatistics: async (period: ResolutionPeriod = "monthly") => {
    set({ loadingCategoryStatistics: true, categoryStatisticsError: null });
    try {
      const { data } = await api.get<{
        status?: string;
        data?: CategoryStatistics;
      }>("/api/admin/support/tickets/statistics/categories", {
        params: { period },
      });

      const categoryStatistics = data?.data ?? null;
      set({ categoryStatistics });
      return true;
    } catch (error: unknown) {
      const message =
        getApiErrorMessage(error) ?? "Failed to fetch category statistics";
      console.error("Error fetching category statistics =>", error);
      set({
        categoryStatisticsError: message,
        categoryStatistics: null,
      });
      return false;
    } finally {
      set({ loadingCategoryStatistics: false });
    }
  },
}));
