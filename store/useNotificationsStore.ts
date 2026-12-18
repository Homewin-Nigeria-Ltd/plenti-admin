import { create } from "zustand";
import { toast } from "sonner";
import api from "@/lib/api";
import type {
  AudienceEstimate,
  AudienceEstimateRequest,
  AudienceOptions,
  AuditLogEntry,
  Campaign,
  CampaignKpis,
  CreateCampaignPayload,
  CreateTemplateRequest,
  NotificationApiEntry,
  NotificationData,
  NotificationPreferenceSettings,
  NotificationsResponse,
  NotificationStatsResponse,
  NotificationTemplate,
  QuickSendItem,
  QuickSendRecipientsResult,
  SendNotificationPayload,
  TemplateOptions,
} from "@/types/NotificationTypes";
import {
  getNotificationPaginationMeta,
  getNotificationRows,
  getUnreadNotificationCount,
  NOTIFICATION_SETTINGS_ENDPOINT,
  NOTIFICATIONS_ENDPOINT,
  NOTIFICATIONS_UNREAD_ENDPOINT,
} from "@/lib/notification";
import { AxiosError } from "axios";

export type NotificationTab = "all" | "unread";

type NotificationsStore = {
  activeTab: NotificationTab;
  notifications: NotificationApiEntry[];
  loading: boolean;
  loadingMore: boolean;
  page: number;
  lastPage: number;
  unreadCount: number;
  notificationStats: NotificationData | null;
  isFetchingStats: boolean;
  creatingTemplate: boolean;
  templates: NotificationTemplate[];
  templateOptions: TemplateOptions | null;
  campaigns: Campaign[] | null;
  campaignKpis: CampaignKpis | null;
  audienceOptions: AudienceOptions | null;
  auditLog: AuditLogEntry[];
  auditLoading: boolean;
  quickSendHistory: QuickSendItem[];
  quickSendHistoryLoading: boolean;
  notificationSettings: NotificationPreferenceSettings | null;
  loadingNotificationSettings: boolean;
  savingNotificationSettings: boolean;
  notificationSettingsError: string | null;

  setActiveTab: (tab: NotificationTab) => void;
  fetchNotifications: (options?: {
    tab?: NotificationTab;
    page?: number;
    append?: boolean;
  }) => Promise<void>;
  markAsRead: (notificationId: number) => Promise<void>;
  refreshUnreadCount: () => Promise<void>;
  getNotificationStats: () => Promise<void>;
  createTemplate: (body: CreateTemplateRequest) => Promise<boolean>;
  editTemplate: (id: number, body: CreateTemplateRequest) => Promise<boolean>;
  deleteTemplate: (id: string) => Promise<boolean>;
  getTemplates: (params?: {
    type?: string;
    channel?: string;
    active?: boolean;
    search?: string;
  }) => Promise<void>;
  getTemplateOptions: () => Promise<TemplateOptions | null>;
  testSendTemplate: (payload: {
    channel: string;
    title: string;
    message: string;
    variables?: Record<string, string>;
  }) => Promise<boolean>;
  toggleTemplate: (id: number) => Promise<boolean>;
  createCampaign: (payload: CreateCampaignPayload) => Promise<boolean>;
  deleteCampaign: (campaignId: string) => Promise<boolean>;
  getCampaigns: (params?: {
    status?: string;
    channel?: string;
    search?: string;
  }) => Promise<void>;
  getAudienceOptions: () => Promise<AudienceOptions | null>;
  estimateAudience: (
    payload: AudienceEstimateRequest,
  ) => Promise<AudienceEstimate | null>;
  getAuditLog: (params?: {
    channel?: string;
    status?: string;
    search?: string;
    range?: string;
    per_page?: number;
  }) => Promise<void>;
  searchQuickSendRecipients: (params?: {
    search?: string;
    role?: string;
  }) => Promise<QuickSendRecipientsResult>;
  getQuickSends: () => Promise<void>;
  sendNotification: (payload: SendNotificationPayload) => Promise<boolean>;
  fetchNotificationSettings: () => Promise<boolean>;
  updateNotificationSettings: (
    payload: NotificationPreferenceSettings,
  ) => Promise<boolean>;
};

export const useNotificationsStore = create<NotificationsStore>((set, get) => ({
  activeTab: "all",
  notifications: [],
  loading: false,
  loadingMore: false,
  page: 1,
  lastPage: 1,
  unreadCount: 0,
  notificationStats: null,
  isFetchingStats: false,
  creatingTemplate: false,
  templates: [] as NotificationTemplate[],
  templateOptions: null,
  campaigns: null,
  campaignKpis: null,
  audienceOptions: null,
  auditLog: [],
  auditLoading: false,
  quickSendHistory: [],
  quickSendHistoryLoading: false,
  notificationSettings: null,
  loadingNotificationSettings: false,
  savingNotificationSettings: false,
  notificationSettingsError: null,

  setActiveTab: (tab) => {
    set({ activeTab: tab });
  },

  fetchNotifications: async (options) => {
    const tab = options?.tab ?? get().activeTab;
    const page = options?.page ?? 1;
    const append = options?.append ?? false;

    if (append) set({ loadingMore: true });
    else set({ loading: true });

    try {
      const endpoint =
        tab === "unread"
          ? NOTIFICATIONS_UNREAD_ENDPOINT
          : NOTIFICATIONS_ENDPOINT;
      const { data } = await api.get<NotificationsResponse>(endpoint, {
        params: { page, per_page: 20 },
      });

      const rows = getNotificationRows(data);
      const meta = getNotificationPaginationMeta(data);
      const nextUnread =
        tab === "all" ? getUnreadNotificationCount(data) : get().unreadCount;

      set((state) => {
        const notifications = append
          ? (() => {
              const seen = new Set(state.notifications.map((n) => n.id));
              const merged = [...state.notifications];
              for (const row of rows) {
                if (!seen.has(row.id)) merged.push(row);
              }
              return merged;
            })()
          : rows;

        return {
          notifications,
          page: meta.currentPage,
          lastPage: meta.lastPage,
          unreadCount: nextUnread,
        };
      });
    } catch (err) {
      console.error("Notifications fetch error:", err);
      if (!append) {
        set({ notifications: [], page: 1, lastPage: 1 });
      }
    } finally {
      if (append) set({ loadingMore: false });
      else set({ loading: false });
    }
  },

  markAsRead: async (notificationId) => {
    const { activeTab } = get();
    let wasUnread = false;
    set((state) => {
      const target = state.notifications.find((n) => n.id === notificationId);
      wasUnread = target
        ? typeof target.is_read === "boolean"
          ? !target.is_read
          : target.read_at === null
        : false;
      const unreadCount = wasUnread
        ? Math.max(0, state.unreadCount - 1)
        : state.unreadCount;
      const notifications =
        activeTab === "unread"
          ? state.notifications.filter((n) => n.id !== notificationId)
          : state.notifications.map((n) =>
              n.id === notificationId
                ? {
                    ...n,
                    is_read: true,
                    read_at: n.read_at ?? new Date().toISOString(),
                  }
                : n,
            );
      return { notifications, unreadCount };
    });

    try {
      await api.post(
        `/api/admin/notifications/${notificationId}/mark-read`,
        {},
      );
    } catch (err) {
      console.error("Failed to mark notification as read:", err);
      toast.error("Failed to mark notification as read");
    }
  },

  refreshUnreadCount: async () => {
    try {
      const { data } = await api.get<{
        data?: { unread_count?: number };
      }>("/api/admin/notifications/unread-count");
      const count = data?.data?.unread_count;
      if (typeof count === "number") {
        set({ unreadCount: count });
        return;
      }
      const fallback = await api.get<NotificationsResponse>(
        NOTIFICATIONS_ENDPOINT,
        { params: { page: 1, per_page: 1 } },
      );
      set({ unreadCount: getUnreadNotificationCount(fallback.data) });
    } catch (err) {
      console.error("Unread notification count fetch error:", err);
    }
  },

  getNotificationStats: async () => {
    const { notificationStats, isFetchingStats } = get();

    if (notificationStats || isFetchingStats) return;
    try {
      set({ isFetchingStats: true });
      const res = await api.get<NotificationStatsResponse>(
        "/api/admin/notifications/stats",
      );

      if (res.data) {
        set({ notificationStats: res.data.data });
      }
    } catch (err) {
      console.error("Error getting notification stats:", err);
    } finally {
      set({ isFetchingStats: false });
    }
  },

  createTemplate: async (body: CreateTemplateRequest) => {
    try {
      set({ creatingTemplate: true });
      const response = await api.post<{ success: boolean; message?: string }>(
        "/api/admin/notifications/templates",
        body,
      );

      if (response.data.success || response.status === 201) {
        toast.success("New Template Created");
        return true;
      }
      return true;
    } catch (error) {
      console.log(error);
      const axiosError = error as AxiosError<{
        message: string;
        errors: Record<string, string[]>;
      }>;

      if (axiosError.response) {
        if (axiosError.response.status === 422) {
          const validationErrors = axiosError.response.data.errors;
          const firstError = Object.values(validationErrors)[0];

          console.error("Validation failed:", validationErrors);
          toast.error(firstError);
        } else {
          const message =
            axiosError.response.data.message || "An un expected error occured";
          toast.error(message);
        }
      } else {
        console.error("Network error:", axiosError.message);
        toast.error("Check your internet connection");
      }

      return false;
    } finally {
      set({ creatingTemplate: false });
    }
  },

  editTemplate: async (id: number, body: CreateTemplateRequest) => {
    try {
      set({ creatingTemplate: true });

      const response = await api.put<{
        success: boolean;
        data: NotificationTemplate;
      }>(`/api/admin/notifications/templates/${id}`, body);

      if (response.data.success || response.status === 200) {
        // 2. Update the local state array
        set((state) => ({
          templates: state.templates.map((t) =>
            t.id.toString() === id.toString()
              ? { ...t, ...body, ...response.data.data }
              : t,
          ),
        }));

        toast.success("Template updated successfully");
        return true;
      }
      return false;
    } catch (error) {
      console.log(error);
      const axiosError = error as AxiosError<{
        message: string;
        errors: Record<string, string[]>;
      }>;

      if (axiosError.response) {
        if (axiosError.response.status === 422) {
          const validationErrors = axiosError.response.data.errors;
          const firstError = Object.values(validationErrors)[0];

          console.error("Validation failed:", validationErrors);
          toast.error(firstError);
        } else {
          const message =
            axiosError.response.data.message || "An un expected error occured";
          toast.error(message);
        }
      } else {
        console.error("Network error:", axiosError.message);
        toast.error("Check your internet connection");
      }

      return false;
    } finally {
      set({ creatingTemplate: false });
    }
  },

  getTemplates: async (params) => {
    try {
      const { data } = await api.get("/api/admin/notifications/templates", {
        params,
      });
      const rows = Array.isArray(data?.data)
        ? data.data
        : Array.isArray(data?.data?.data)
          ? data.data.data
          : Array.isArray(data)
            ? data
            : [];
      set({ templates: rows });
    } catch (error) {
      console.error("Error fetching templates:", error);
      set({ templates: [] });
    }
  },

  getTemplateOptions: async () => {
    try {
      const { data } = await api.get<{
        success?: boolean;
        data?: TemplateOptions;
      }>("/api/admin/notifications/templates/options");
      const options = data?.data ?? null;
      if (options) set({ templateOptions: options });
      return options;
    } catch (error) {
      console.error("Error fetching template options:", error);
      return get().templateOptions;
    }
  },

  testSendTemplate: async (payload) => {
    try {
      const { data } = await api.post<{
        success?: boolean;
        message?: string;
      }>("/api/admin/notifications/templates/test-send", payload);
      toast.success(data?.message || "Test notification sent");
      return true;
    } catch (error) {
      console.error("Test send error:", error);
      if (error instanceof AxiosError) {
        toast.error(
          error.response?.data?.message || "Failed to send test notification",
        );
      } else {
        toast.error("Failed to send test notification");
      }
      return false;
    }
  },

  toggleTemplate: async (id: number) => {
    try {
      const response = await api.patch<{
        success: boolean;
        data: { is_active: boolean };
      }>(`/api/admin/notifications/templates/${id}/toggle`);

      if (response.data.success) {
        set((state) => ({
          templates: state.templates.map((t) =>
            t.id === id ? { ...t, is_active: response.data.data.is_active } : t,
          ),
        }));

        toast.success(
          response.data.data.is_active
            ? "Template Enabled"
            : "Template Disabled",
        );
        return true;
      }
      return false;
    } catch (error: any) {
      const errorMessage =
        error.response?.data?.message || "Failed to toggle template";
      toast.error(errorMessage);
      console.error("Toggle error:", error);
      return false;
    }
  },

  deleteTemplate: async (id: string) => {
    try {
      const response = await api.delete<{ success: boolean }>(
        `/api/admin/notifications/templates/${id}`,
      );

      if (response.data.success || response.status === 200) {
        set((state) => ({
          templates: state.templates.filter((t) => t.id.toString() !== id),
        }));
        toast.success("Template deleted successfully");
        return true;
      }
      return false;
    } catch (error) {
      console.error("Delete error:", error);
      toast.error("Failed to delete template");
      return false;
    }
  },

  createCampaign: async (payload: CreateCampaignPayload) => {
    try {
      const response = await api.post<{
        success: boolean;
        message: string;
        data: any;
      }>(`/api/admin/notifications/campaigns`, payload);

      toast.success(response.data.message || "Campaign created successfully");
      return true;
    } catch (error) {
      console.error("create campaign:", error);
      const message =
        error instanceof AxiosError &&
        typeof error.response?.data?.message === "string" &&
        error.response.data.message.trim()
          ? error.response.data.message.trim()
          : "Failed to create campaign";
      toast.error(message);
      return false;
    }
  },

  deleteCampaign: async (campaignId: string) => {
    const { campaigns } = get();
    try {
      const response = await api.delete<{
        success: boolean;
        message: string;
        data: any;
      }>(`/api/admin/notifications/campaigns/${campaignId}`);

      toast.success(response.data.message || "Campaign delete successfully");
      const newCampaigns = campaigns?.filter(
        (c) => c.id !== Number(campaignId),
      );
      set({ campaigns: newCampaigns });
      return true;
    } catch (error) {
      console.error("delete campaign:", error);
      if (error instanceof AxiosError) {
        toast.error(
          error?.response?.data.message || "Failed to delete campaign",
        );
      } else {
        toast.error("Failed to delete campaign");
      }
      return false;
    }
  },

  getCampaigns: async (params) => {
    try {
      const response = await api.get<{
        status?: boolean | string;
        success?: boolean;
        data?:
          | {
              summary?: CampaignKpis;
              kpis?: CampaignKpis;
              items?: Campaign[];
              data?: Campaign[];
            }
          | Campaign[];
      }>("/api/admin/notifications/campaigns", {
        params: { per_page: 15, ...params },
      });

      const payload = response.data?.data;
      if (Array.isArray(payload)) {
        set({ campaigns: payload, campaignKpis: null });
        return;
      }
      const items = payload?.data ?? payload?.items ?? [];
      set({
        campaigns: Array.isArray(items) ? items : [],
        campaignKpis: payload?.summary ?? payload?.kpis ?? null,
      });
    } catch (error) {
      console.error("Get campaigns error:", error);
      set({ campaigns: [], campaignKpis: null });
    }
  },

  getAudienceOptions: async () => {
    try {
      const { data } = await api.get<{
        status?: boolean;
        data?: AudienceOptions;
      }>("/api/admin/notifications/campaigns/audience-options");
      const options = data?.data ?? null;
      if (options) set({ audienceOptions: options });
      return options;
    } catch (error) {
      console.error("Audience options error:", error);
      return get().audienceOptions;
    }
  },

  estimateAudience: async (payload) => {
    try {
      const { data } = await api.post<{
        status?: boolean;
        data?: AudienceEstimate;
      }>("/api/admin/notifications/campaigns/audience-estimate", payload);
      return data?.data ?? null;
    } catch (error) {
      console.error("Audience estimate error:", error);
      return null;
    }
  },

  getAuditLog: async (params) => {
    set({ auditLoading: true });
    try {
      const { data } = await api.get<{
        status?: boolean | string;
        data?: {
          range?: string;
          status?: string;
          items?: AuditLogEntry[];
          data?: AuditLogEntry[];
        };
      }>("/api/admin/notifications/audit-log", {
        params: { per_page: 20, ...params },
      });
      const items = data?.data?.data ?? data?.data?.items ?? [];
      set({ auditLog: Array.isArray(items) ? items : [] });
    } catch (error) {
      console.error("Audit log error:", error);
      set({ auditLog: [] });
    } finally {
      set({ auditLoading: false });
    }
  },

  searchQuickSendRecipients: async (params) => {
    try {
      const { data } = await api.get<{
        status?: boolean | string;
        data?: {
          recipients?: QuickSendRecipientsResult["users"];
          users?: QuickSendRecipientsResult["users"];
          groups?: QuickSendRecipientsResult["groups"];
          placeholders?: string[];
          sms_pricing?: QuickSendRecipientsResult["sms_pricing"];
        };
      }>("/api/admin/notifications/quick-send/recipients", { params });
      return {
        users: data?.data?.recipients ?? data?.data?.users ?? [],
        groups: data?.data?.groups ?? [],
        placeholders: data?.data?.placeholders,
        sms_pricing: data?.data?.sms_pricing ?? null,
      };
    } catch (error) {
      console.error("Quick send recipients error:", error);
      return { users: [], groups: [] };
    }
  },

  getQuickSends: async () => {
    set({ quickSendHistoryLoading: true });
    try {
      const { data } = await api.get<{
        status?: boolean;
        data?: { items?: QuickSendItem[] };
      }>("/api/admin/notifications/quick-sends", {
        params: { per_page: 15 },
      });
      set({ quickSendHistory: data?.data?.items ?? [] });
    } catch (error) {
      console.error("Quick sends history error:", error);
      set({ quickSendHistory: [] });
    } finally {
      set({ quickSendHistoryLoading: false });
    }
  },

  sendNotification: async (payload: SendNotificationPayload) => {
    try {
      const response = await api.post<{
        status?: boolean;
        success?: boolean;
        data: unknown;
        message: string;
        code?: number;
      }>("/api/admin/notifications/send", payload);

      toast.success(response.data.message || "Notification sent successfully");
      void get().getQuickSends();
      return true;
    } catch (error) {
      console.error("Send notification error:", error);
      if (error instanceof AxiosError) {
        toast.error(
          error.response?.data?.message || "Failed to send notification",
        );
      } else {
        toast.error("Failed to send notification");
      }
      return false;
    }
  },

  fetchNotificationSettings: async () => {
    set({
      loadingNotificationSettings: true,
      notificationSettingsError: null,
    });
    try {
      const { data } = await api.get<{
        status?: string;
        success?: boolean;
        message?: string;
        data?: NotificationPreferenceSettings;
      }>(NOTIFICATION_SETTINGS_ENDPOINT);

      if (data?.status && data.status !== "success") {
        const message =
          typeof data.message === "string"
            ? data.message
            : "Failed to load notification settings";
        set({ notificationSettingsError: message });
        return false;
      }

      const settings = parseNotificationSettings(data?.data ?? data);
      if (!settings) {
        set({
          notificationSettingsError: "Failed to load notification settings",
        });
        return false;
      }

      set({ notificationSettings: settings });
      return true;
    } catch (error: unknown) {
      const message =
        getNotificationSettingsError(error) ??
        "Failed to load notification settings";
      console.error("Error fetching notification settings =>", error);
      set({ notificationSettingsError: message });
      return false;
    } finally {
      set({ loadingNotificationSettings: false });
    }
  },

  updateNotificationSettings: async (payload) => {
    set({ savingNotificationSettings: true, notificationSettingsError: null });
    try {
      const { data } = await api.put<{
        status?: string;
        success?: boolean;
        message?: string;
        data?: NotificationPreferenceSettings;
      }>(NOTIFICATION_SETTINGS_ENDPOINT, payload);

      if (data?.status && data.status !== "success") {
        const message =
          typeof data.message === "string"
            ? data.message
            : "Failed to save notification settings";
        toast.error(message);
        set({ notificationSettingsError: message });
        return false;
      }

      const settings =
        parseNotificationSettings(data?.data ?? data) ?? payload;
      set({ notificationSettings: settings });
      return true;
    } catch (error: unknown) {
      const message =
        getNotificationSettingsError(error) ??
        "Failed to save notification settings";
      console.error("Error updating notification settings =>", error);
      toast.error(message);
      set({ notificationSettingsError: message });
      return false;
    } finally {
      set({ savingNotificationSettings: false });
    }
  },
}));

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function asBoolean(value: unknown, fallback = false): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function parseNotificationSettings(
  raw: unknown
): NotificationPreferenceSettings | null {
  if (!isRecord(raw)) return null;
  const login = raw.login_attempts;
  const push = raw.push_notifications;
  const reminders = raw.reminders;
  if (!isRecord(login) || !isRecord(push) || !isRecord(reminders)) return null;
  return {
    login_attempts: {
      email: asBoolean(login.email),
      push: asBoolean(login.push),
      sms: asBoolean(login.sms),
    },
    push_notifications: {
      do_not_notify: asBoolean(push.do_not_notify),
      all_reminders: asBoolean(push.all_reminders),
    },
    reminders: {
      do_not_notify: asBoolean(reminders.do_not_notify),
      important_reminders_only: asBoolean(reminders.important_reminders_only),
      all_reminders: asBoolean(reminders.all_reminders),
    },
  };
}

function getNotificationSettingsError(err: unknown): string | null {
  if (!isRecord(err)) return null;
  const response = err.response;
  if (!isRecord(response)) return null;
  const data = response.data;
  if (!isRecord(data)) return null;
  return typeof data.message === "string" ? data.message : null;
}
