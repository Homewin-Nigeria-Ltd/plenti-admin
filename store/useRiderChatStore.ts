import api from "@/lib/api";
import { getApiErrorMessage } from "@/lib/apiError";
import {
  RIDER_CHAT_API,
  riderChatAcceptCallPath,
  riderChatCallSignalPath,
  riderChatEndCallPath,
  riderChatMarkReadPath,
  riderChatMessagesPath,
  riderChatSearchPath,
  riderChatStartCallPath,
} from "@/data/riders";
import { useAccountStore } from "@/store/useAccountStore";
import type {
  RiderChatCall,
  RiderChatConversation,
  RiderChatConversationsResponse,
  RiderChatMessage,
  RiderChatMessagesResponse,
  RiderChatStaffMember,
  RiderChatStaffResponse,
  RiderChatState,
  RiderChatThreadConversation,
} from "@/types/RiderChatTypes";
import axios from "axios";
import { create } from "zustand";

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object"
    ? (value as Record<string, unknown>)
    : null;
}

function extractCallFromPayload(
  payload: unknown,
  fallbackRiderId: number,
  rejoined = false,
): RiderChatCall | null {
  const root = asRecord(payload);
  const data = asRecord(root?.data);
  const rawCall =
    asRecord(data?.call) ??
    asRecord(root?.call) ??
    (data && typeof data.id === "number" ? data : null);
  if (!rawCall) return null;

  const id = Number(rawCall.id);
  if (!Number.isFinite(id) || id <= 0) return null;

  const status =
    typeof rawCall.status === "string" && rawCall.status.trim()
      ? rawCall.status.trim()
      : "ringing";
  const riderId =
    rawCall.rider_id != null && Number.isFinite(Number(rawCall.rider_id))
      ? Number(rawCall.rider_id)
      : fallbackRiderId;
  const expires =
    rawCall.expires_in_seconds != null &&
    Number.isFinite(Number(rawCall.expires_in_seconds))
      ? Number(rawCall.expires_in_seconds)
      : null;

  return {
    id,
    rider_id: riderId,
    status,
    expires_in_seconds:
      expires ?? (!rejoined && status.toLowerCase() === "ringing" ? 60 : null),
    started_at: Date.now(),
    rejoined,
  };
}

function upsertConversation(
  conversations: RiderChatConversation[],
  next: RiderChatConversation,
): RiderChatConversation[] {
  const riderId = next.rider?.id;
  const index = conversations.findIndex((c) => c.rider?.id === riderId);
  if (index === -1) return [next, ...conversations];
  const copy = [...conversations];
  copy[index] = { ...copy[index], ...next };
  return copy;
}

function upsertThreadConversation(
  riderId: number,
  thread: RiderChatThreadConversation,
  existing?: RiderChatConversation | null,
): RiderChatConversation {
  const rider = thread.rider?.id
    ? thread.rider
    : { ...(thread.rider ?? { name: "Rider" }), id: riderId };
  if (existing) {
    return {
      ...existing,
      plenti_delivery_id: thread.plenti_delivery_id ?? existing.plenti_delivery_id,
      order_id: thread.order_id ?? existing.order_id,
      order_number: thread.order_number ?? existing.order_number,
      order_status: thread.order_status ?? existing.order_status,
      delivery_address: thread.delivery_address ?? existing.delivery_address,
      items_count: thread.items_count ?? existing.items_count,
      total: thread.total ?? existing.total,
      payment_status: thread.payment_status ?? existing.payment_status,
      rider,
      customer: thread.customer ?? existing.customer,
    };
  }

  return {
    conversation_id: thread.plenti_delivery_id ?? riderId,
    plenti_delivery_id: thread.plenti_delivery_id ?? null,
    order_id: thread.order_id ?? null,
    order_number: thread.order_number ?? null,
    order_status: thread.order_status ?? null,
    delivery_address: thread.delivery_address ?? null,
    items_count: thread.items_count ?? null,
    total: thread.total ?? null,
    payment_status: thread.payment_status ?? null,
    rider,
    customer: thread.customer ?? null,
    last_message_preview: "-",
    last_message_at: "",
    unread_count: 0,
  };
}

function extractMessagesFromResponse(
  data?: RiderChatMessagesResponse,
): RiderChatMessage[] {
  const payload = data?.data;
  if (!payload) return [];
  if (Array.isArray(payload.messages)) return payload.messages;
  if (payload.messages && Array.isArray(payload.messages.data)) {
    return payload.messages.data;
  }
  if (Array.isArray(payload.items)) return payload.items;
  return [];
}

async function ensureAccountLoaded(): Promise<void> {
  const accountState = useAccountStore.getState();
  if (accountState.account || accountState.loadingAccount) return;
  await accountState.fetchAccountSettings();
}

function isStaffMember(value: unknown): value is RiderChatStaffMember {
  return (
    typeof value === "object" &&
    value !== null &&
    "staff_role" in value &&
    "role_label" in value
  );
}

function messageTypeFromFile(file: File): string {
  const mime = file.type.toLowerCase();
  const name = file.name.toLowerCase();
  if (mime.startsWith("image/")) return "image";
  if (mime === "application/pdf" || name.endsWith(".pdf")) return "pdf";
  if (
    mime.startsWith("audio/") ||
    mime === "video/mp4" ||
    /\.(m4a|mp3|wav|webm|ogg|aac)$/.test(name)
  ) {
    return "voice";
  }
  return "file";
}

function audioDurationSeconds(file: File): Promise<number | undefined> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const audio = document.createElement("audio");
    audio.preload = "metadata";
    const finish = (value?: number) => {
      URL.revokeObjectURL(url);
      resolve(value);
    };
    audio.onloadedmetadata = () => {
      finish(Number.isFinite(audio.duration) ? Math.round(audio.duration) : undefined);
    };
    audio.onerror = () => finish(undefined);
    audio.src = url;
  });
}

function getStaffFromResponse(data: RiderChatStaffResponse): RiderChatStaffMember[] {
  const raw = data.data;
  if (Array.isArray(raw)) return raw;
  if (!raw || !Array.isArray(raw.items) || raw.items.length === 0) return [];
  return isStaffMember(raw.items[0]) ? raw.items : [];
}

export const useRiderChatStore = create<RiderChatState>((set, get) => ({
  conversations: [],
  staff: [],
  threadByRiderId: {},
  messagesByRiderId: {},
  activeCallByRiderId: {},
  activeRiderId: null,
  loadingConversations: false,
  loadingStaff: false,
  loadingMessages: false,
  sendingMessage: false,
  callActionLoading: false,
  conversationsError: null,
  staffError: null,
  messagesError: null,

  fetchStaff: async (params) => {
    const page = params?.page ?? 1;
    const search = params?.search?.trim() ?? "";
    set({ loadingStaff: true, staffError: null });
    try {
      const query: Record<string, string | number> = { page, per_page: 8 };
      if (search) query.search = search;

      const { data } = await api.get<RiderChatStaffResponse>(RIDER_CHAT_API.staff, {
        params: query,
      });
      set({ staff: getStaffFromResponse(data) });
      return true;
    } catch (error) {
      console.error("Error fetching rider chat staff =>", error);
      set({
        staffError: "Failed to load staff",
        staff: [],
      });
      return false;
    } finally {
      set({ loadingStaff: false });
    }
  },

  fetchConversations: async (params) => {
    const search = params?.search?.trim() ?? "";
    const per_page = params?.per_page ?? 20;
    set({ loadingConversations: true, conversationsError: null });
    try {
      const query: Record<string, string | number> = { per_page };
      if (search) query.search = search;

      const { data } = await api.get<RiderChatConversationsResponse>(
        RIDER_CHAT_API.conversations,
        { params: query },
      );
      set({ conversations: data.data?.items ?? [] });
      return true;
    } catch (error) {
      console.error("Error fetching rider chat conversations =>", error);
      set({
        conversationsError: "Failed to load conversations",
        conversations: [],
      });
      return false;
    } finally {
      set({ loadingConversations: false });
    }
  },

  fetchMessages: async (riderId, search) => {
    set({ loadingMessages: true, messagesError: null });
    try {
      await ensureAccountLoaded();
      const query = search?.trim() ?? "";
      const { data } = await api.get<RiderChatMessagesResponse>(
        query ? riderChatSearchPath(riderId) : riderChatMessagesPath(riderId),
        query ? { params: { q: query, search: query, per_page: 20 } } : undefined,
      );
      const thread = data.data?.conversation ?? null;
      const messages = extractMessagesFromResponse(data);

      set((state) => {
        const existing = state.conversations.find(
          (c) => c.rider?.id === riderId,
        );
        const upserted = thread
          ? upsertConversation(
              state.conversations,
              upsertThreadConversation(riderId, thread, existing),
            )
          : state.conversations;
        const conversations = query
          ? upserted
          : upserted.map((c) =>
              c.rider?.id === riderId ? { ...c, unread_count: 0 } : c,
            );

        return {
          conversations,
          threadByRiderId: thread
            ? { ...state.threadByRiderId, [riderId]: thread }
            : state.threadByRiderId,
          messagesByRiderId: {
            ...state.messagesByRiderId,
            [riderId]: messages,
          },
        };
      });
      return true;
    } catch (error) {
      console.error("Error fetching rider chat messages =>", error);
      set({
        messagesError: getApiErrorMessage(error) ?? "Failed to load messages",
      });
      return false;
    } finally {
      set({ loadingMessages: false });
    }
  },

  openRiderChat: async (riderId) => {
    set({ activeRiderId: riderId, messagesError: null });
    return get().fetchMessages(riderId);
  },

  sendMessage: async (riderId, message, file, durationSeconds) => {
    const trimmed = message?.trim() ?? "";
    if (!file && !trimmed) return false;

    set({ sendingMessage: true });
    try {
      let data: RiderChatMessagesResponse | undefined;

      if (file) {
        const type = messageTypeFromFile(file);
        const form = new FormData();
        form.append("message_type", type);
        form.append("message", trimmed);
        form.append("file", file, file.name);
        if (type === "image") form.append("image", file, file.name);
        if (type === "voice") {
          form.append("audio", file, file.name);
          const duration =
            durationSeconds ?? (await audioDurationSeconds(file));
          if (duration != null) form.append("duration_seconds", String(duration));
        }

        const response = await fetch(
          `/api/proxy${riderChatMessagesPath(riderId)}`,
          { method: "POST", body: form },
        );
        data = (await response.json().catch(() => undefined)) as
          | RiderChatMessagesResponse
          | undefined;
        if (!response.ok || data?.status === "error") {
          throw new Error(data?.message ?? "Failed to send attachment");
        }
      } else {
        const posted = await api.post<RiderChatMessagesResponse>(
          riderChatMessagesPath(riderId),
          { message_type: "text", message: trimmed },
        );
        data = posted.data;
      }

      if (file) {
        await get().fetchMessages(riderId);
        return true;
      }

      const createdList = extractMessagesFromResponse(data);
      const created = createdList[0] ?? data?.data;
      const defaults: RiderChatMessage = {
        id: Date.now(),
        sender_type: "admin",
        sender_id: useAccountStore.getState().account?.id ?? null,
        sender_name: useAccountStore.getState().account?.name ?? "Admin",
        sent_by_admin: true,
        is_outgoing: true,
        message_type: "text",
        message: trimmed,
        image_url: null,
        is_read: false,
        read_at: null,
        sent_at: new Date().toISOString(),
      };
      const optimistic: RiderChatMessage =
        created && typeof created === "object" && "message" in created
          ? { ...defaults, ...(created as Partial<RiderChatMessage>) }
          : defaults;

      set((state) => {
        const existing = state.messagesByRiderId[riderId] ?? [];
        const conversations = state.conversations.map((conversation) =>
          conversation.rider?.id === riderId
            ? {
                ...conversation,
                last_message_preview: trimmed,
                last_message_at: optimistic.sent_at,
                unread_count: 0,
              }
            : conversation,
        );

        return {
          conversations,
          messagesByRiderId: {
            ...state.messagesByRiderId,
            [riderId]: [...existing, optimistic],
          },
        };
      });

      return true;
    } catch (error) {
      console.error("Error sending rider chat message =>", error);
      return false;
    } finally {
      set({ sendingMessage: false });
    }
  },

  markConversationRead: async (riderId) => {
    try {
      await api.post(riderChatMarkReadPath(riderId));
      set((state) => ({
        conversations: state.conversations.map((conversation) =>
          conversation.rider?.id === riderId
            ? { ...conversation, unread_count: 0 }
            : conversation,
        ),
      }));
      return true;
    } catch (error) {
      console.error("Error marking rider chat read =>", error);
      return false;
    }
  },

  startCall: async (riderId) => {
    set({ callActionLoading: true });
    try {
      const { data } = await api.post<Record<string, unknown>>(
        riderChatStartCallPath(riderId),
      );
      const call = extractCallFromPayload(data, riderId, false);
      if (call) {
        set((state) => ({
          activeCallByRiderId: { ...state.activeCallByRiderId, [riderId]: call },
        }));
      }
      return {
        ok: true,
        call,
        message:
          typeof data?.message === "string" ? data.message : "Call started",
      };
    } catch (error) {
      const responseData = axios.isAxiosError(error)
        ? error.response?.data
        : undefined;
      const status = axios.isAxiosError(error)
        ? error.response?.status
        : undefined;
      const existingCall = extractCallFromPayload(responseData, riderId, true);
      if (status === 422 && existingCall) {
        set((state) => ({
          activeCallByRiderId: {
            ...state.activeCallByRiderId,
            [riderId]: existingCall,
          },
        }));
        return {
          ok: false,
          alreadyInProgress: true,
          call: existingCall,
          message:
            getApiErrorMessage(error) ??
            "A voice call is already in progress for this conversation.",
        };
      }
      return {
        ok: false,
        message: getApiErrorMessage(error) ?? "Could not start call",
      };
    } finally {
      set({ callActionLoading: false });
    }
  },

  acceptCall: async (riderId, callId) => {
    set({ callActionLoading: true });
    try {
      const { data } = await api.post<Record<string, unknown>>(
        riderChatAcceptCallPath(riderId, callId),
      );
      const updated = extractCallFromPayload(data, riderId, false) ?? {
        id: callId,
        rider_id: riderId,
        status: "connected",
      };
      set((state) => ({
        activeCallByRiderId: {
          ...state.activeCallByRiderId,
          [riderId]: updated,
        },
      }));
      return {
        ok: true,
        call: updated,
        message:
          typeof data?.message === "string" ? data.message : "Call accepted",
      };
    } catch (error) {
      const status = axios.isAxiosError(error)
        ? error.response?.status
        : undefined;
      if (status === 404) {
        set((state) => ({
          activeCallByRiderId: { ...state.activeCallByRiderId, [riderId]: null },
        }));
      }
      return {
        ok: false,
        message: getApiErrorMessage(error) ?? "Could not accept call",
      };
    } finally {
      set({ callActionLoading: false });
    }
  },

  endCall: async (riderId, callId) => {
    set({ callActionLoading: true });
    try {
      const { data } = await api.post<Record<string, unknown>>(
        riderChatEndCallPath(riderId, callId),
      );
      set((state) => ({
        activeCallByRiderId: { ...state.activeCallByRiderId, [riderId]: null },
      }));
      return {
        ok: true,
        message:
          typeof data?.message === "string" ? data.message : "Call ended",
      };
    } catch (error) {
      const status = axios.isAxiosError(error)
        ? error.response?.status
        : undefined;
      if (status === 404) {
        set((state) => ({
          activeCallByRiderId: { ...state.activeCallByRiderId, [riderId]: null },
        }));
        return {
          ok: true,
          message: "Call already ended",
        };
      }
      return {
        ok: false,
        message: getApiErrorMessage(error) ?? "Could not end call",
      };
    } finally {
      set({ callActionLoading: false });
    }
  },

  sendCallSignal: async (riderId, callId, payload) => {
    try {
      await api.post(riderChatCallSignalPath(riderId, callId), {
        type: payload.type,
        data: payload.data,
      });
      return true;
    } catch (error) {
      console.error("Error sending rider call signal =>", error);
      return false;
    }
  },

  clearActiveCall: (riderId) =>
    set((state) => ({
      activeCallByRiderId: { ...state.activeCallByRiderId, [riderId]: null },
    })),

  setActiveRiderId: (riderId) => set({ activeRiderId: riderId }),

  clearChat: () =>
    set({
      conversations: [],
      staff: [],
      threadByRiderId: {},
      messagesByRiderId: {},
      activeCallByRiderId: {},
      activeRiderId: null,
      loadingConversations: false,
      loadingStaff: false,
      loadingMessages: false,
      sendingMessage: false,
      callActionLoading: false,
      conversationsError: null,
      staffError: null,
      messagesError: null,
    }),
}));
