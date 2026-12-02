import api from "@/lib/api";
import type {
  AccountBusinessSettings,
  AccountSession,
  AccountSettingsUser,
  SaveAccountSettingsRequest,
  UpdatePasswordRequest,
  UpdateProfileRequest,
} from "@/types/UserTypes";
import { create } from "zustand";

const SESSIONS_PATH = "/api/admin/account-settings/sessions";
const SESSIONS_PAGE_SIZE = 20;

export type UploadAvatarResult =
  | { ok: true; avatar_url: string }
  | { ok: false; message: string };

type AccountState = {
  account: AccountSettingsUser | null;
  businessSettings: AccountBusinessSettings | null;
  loadingAccount: boolean;
  accountError: string | null;
  updatingProfile: boolean;
  updateProfileError: string | null;
  updatingPassword: boolean;
  updatePasswordError: string | null;
  uploadingAvatar: boolean;
  deletingAvatar: boolean;
  sessions: AccountSession[];
  loadingSessions: boolean;
  sessionsError: string | null;
  deletingSessionId: number | null;
  fetchAccountSettings: () => Promise<boolean>;
  fetchSessions: () => Promise<boolean>;
  deleteSession: (id: number) => Promise<boolean>;
  saveAccountSettings: (payload: SaveAccountSettingsRequest) => Promise<boolean>;
  updateProfile: (payload: UpdateProfileRequest) => Promise<boolean>;
  updatePassword: (payload: UpdatePasswordRequest) => Promise<boolean>;
  uploadAvatar: (file: File) => Promise<UploadAvatarResult>;
  deleteAvatar: () => Promise<boolean>;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function getApiErrorMessage(err: unknown): string | null {
  if (!isRecord(err)) return null;
  const response = isRecord(err.response) ? err.response : null;
  const data = response && isRecord(response.data) ? response.data : null;
  if (!data) return null;
  if (typeof data.message === "string" && data.message.trim()) {
    return data.message;
  }
  if (isRecord(data.errors)) {
    for (const value of Object.values(data.errors)) {
      if (Array.isArray(value) && typeof value[0] === "string") return value[0];
      if (typeof value === "string") return value;
    }
  }
  return null;
}

function unwrapSessions(payload: unknown): AccountSession[] {
  const list = Array.isArray(payload)
    ? payload
    : isRecord(payload) && Array.isArray(payload.items)
      ? payload.items
      : isRecord(payload) && Array.isArray(payload.data)
        ? payload.data
        : isRecord(payload) && isRecord(payload.data) && Array.isArray(payload.data.items)
          ? payload.data.items
          : [];
  return list
    .map((item) => mapSession(item))
    .filter((item): item is AccountSession => item != null)
    .sort((a, b) => Number(b.is_current) - Number(a.is_current));
}

function pickString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function mapBusiness(raw: unknown): AccountBusinessSettings | null {
  if (!isRecord(raw)) return null;
  return {
    logo_url: typeof raw.logo_url === "string" ? raw.logo_url : null,
    business_name: pickString(raw.business_name),
    display_name: pickString(raw.display_name),
    support_phone: pickString(raw.support_phone),
    support_email: pickString(raw.support_email),
    head_office: pickString(raw.head_office),
    currency: pickString(raw.currency) || "NGN",
    time_zone: pickString(raw.time_zone) || "Africa/Lagos",
    date_format: pickString(raw.date_format) || "j M Y",
  };
}

function pickAvatarUrl(raw: unknown): string | null {
  if (!isRecord(raw)) return null;
  if (typeof raw.avatar_url === "string" && raw.avatar_url.trim()) {
    return raw.avatar_url.trim();
  }
  if (
    typeof raw.avatar_storage_url === "string" &&
    raw.avatar_storage_url.trim()
  ) {
    return raw.avatar_storage_url.trim();
  }
  if (typeof raw.avatar === "string" && raw.avatar.trim()) {
    return raw.avatar.trim();
  }
  if (typeof raw.url === "string" && raw.url.trim()) return raw.url.trim();
  if (isRecord(raw.data)) return pickAvatarUrl(raw.data);
  if (isRecord(raw.account)) return pickAvatarUrl(raw.account);
  if (isRecord(raw.user)) return pickAvatarUrl(raw.user);
  return null;
}

function mapAccountUser(raw: unknown): AccountSettingsUser | null {
  if (!isRecord(raw)) return null;
  const source = isRecord(raw.account)
    ? raw.account
    : isRecord(raw.user)
      ? raw.user
      : isRecord(raw.profile)
        ? raw.profile
        : raw;
  if (!isRecord(source)) return null;
  const email = pickString(source.email);
  const name =
    pickString(source.name) ||
    pickString(source.full_name) ||
    [pickString(source.first_name), pickString(source.last_name)].filter(Boolean).join(" ");
  if (!email && !name) return null;
  return {
    ...(source as unknown as AccountSettingsUser),
    name: name || email,
    email,
    avatar_url: pickAvatarUrl(source) ?? pickAvatarUrl(raw),
  };
}

function mapSession(raw: unknown): AccountSession | null {
  if (!isRecord(raw)) return null;
  const id = Number(raw.id);
  if (!Number.isFinite(id) || id <= 0) return null;
  return {
    id,
    device: typeof raw.device === "string" && raw.device.trim() ? raw.device.trim() : null,
    ip_address:
      typeof raw.ip_address === "string" && raw.ip_address.trim()
        ? raw.ip_address.trim()
        : null,
    last_used_at:
      typeof raw.last_used_at === "string" && raw.last_used_at.trim()
        ? raw.last_used_at
        : null,
    signed_in_at:
      typeof raw.signed_in_at === "string" ? raw.signed_in_at : "",
    is_current: raw.is_current === true || raw.is_current === 1,
  };
}

export const useAccountStore = create<AccountState>((set, get) => ({
  account: null,
  businessSettings: null,
  loadingAccount: false,
  accountError: null,
  updatingProfile: false,
  updateProfileError: null,
  updatingPassword: false,
  updatePasswordError: null,
  uploadingAvatar: false,
  deletingAvatar: false,
  sessions: [],
  loadingSessions: true,
  sessionsError: null,
  deletingSessionId: null,

  fetchAccountSettings: async () => {
    set({ loadingAccount: true, accountError: null });
    try {
      const { data } = await api.get<{
        status?: string;
        message?: string;
        data?: AccountSettingsUser & {
          account?: unknown;
          user?: unknown;
          business?: unknown;
        };
      }>("/api/admin/account-settings");

      const ok =
        data?.status === "success" ||
        (data as { success?: boolean } | undefined)?.success === true;
      if (!ok) {
        const message =
          typeof data?.message === "string"
            ? data.message
            : "Failed to load account settings";
        set({ accountError: message });
        return false;
      }

      const payload: Record<string, unknown> | null = isRecord(data?.data)
        ? (data.data as Record<string, unknown>)
        : isRecord(data)
          ? (data as Record<string, unknown>)
          : null;
      const account =
        mapAccountUser(payload) ??
        (payload ? mapAccountUser(payload.account) : null) ??
        (payload ? mapAccountUser(payload.user) : null) ??
        null;
      const businessSettings =
        (payload ? mapBusiness(payload.business) : null) ??
        (payload && ("business_name" in payload || "display_name" in payload)
          ? mapBusiness(payload)
          : null);
      set({ account, businessSettings });
      return true;
    } catch (error: unknown) {
      const message =
        getApiErrorMessage(error) ?? "Failed to load account settings";
      console.error("Error fetching account settings =>", error);
      set({ accountError: message });
      const status = isRecord(error) && isRecord(error.response) ? Number(error.response.status) : 0;
      if (status === 401 && typeof window !== "undefined") {
        window.location.href = "/login";
      }
      return false;
    } finally {
      set({ loadingAccount: false });
    }
  },

  fetchSessions: async () => {
    set({ loadingSessions: true, sessionsError: null });
    try {
      const { data } = await api.get(SESSIONS_PATH, {
        params: { page: 1, per_page: SESSIONS_PAGE_SIZE },
      });
      set({
        sessions: unwrapSessions(data),
        loadingSessions: false,
      });
      return true;
    } catch (error: unknown) {
      const message = getApiErrorMessage(error) ?? "Failed to load sign-ins";
      set({
        sessions: [],
        loadingSessions: false,
        sessionsError: message,
      });
      return false;
    }
  },

  deleteSession: async (id) => {
    set({ deletingSessionId: id });
    try {
      await api.delete(`${SESSIONS_PATH}/${id}`);
      set({
        sessions: get().sessions.filter((session) => session.id !== id),
        deletingSessionId: null,
      });
      return true;
    } catch (error: unknown) {
      set({ deletingSessionId: null });
      console.error("Error signing out session =>", error);
      return false;
    }
  },

  saveAccountSettings: async (payload) => {
    set({ updatingProfile: true, updateProfileError: null });
    try {
      const { data } = await api.put<{
        status?: string;
        message?: string;
        data?: unknown;
      }>("/api/admin/account-settings", payload);

      if (data?.status !== "success") {
        const message =
          typeof data?.message === "string"
            ? data.message
            : "Failed to save account settings";
        set({ updateProfileError: message });
        return false;
      }

      const inner = isRecord(data.data) ? data.data : null;
      if (inner) {
        const nextAccount =
          mapAccountUser(inner.account) ?? mapAccountUser(inner);
        const nextBusiness = mapBusiness(inner.business);
        set({
          ...(nextAccount ? { account: nextAccount } : {}),
          ...(nextBusiness ? { businessSettings: nextBusiness } : {}),
        });
      } else {
        await get().fetchAccountSettings();
      }
      return true;
    } catch (error: unknown) {
      const message =
        getApiErrorMessage(error) ?? "Failed to save account settings";
      console.error("Error saving account settings =>", error);
      set({ updateProfileError: message });
      return false;
    } finally {
      set({ updatingProfile: false });
    }
  },

  updateProfile: async (payload: UpdateProfileRequest) => {
    set({ updatingProfile: true, updateProfileError: null });
    try {
      const { data } = await api.put<{
        status?: string;
        message?: string;
        data?: AccountSettingsUser;
      }>("/api/admin/account-settings/profile", payload);

      if (data?.status !== "success") {
        const message =
          typeof data?.message === "string"
            ? data.message
            : "Failed to update profile";
        set({ updateProfileError: message });
        return false;
      }

      const updated = data?.data;
      if (updated) set({ account: updated });
      else await get().fetchAccountSettings();
      return true;
    } catch (error: unknown) {
      const message = getApiErrorMessage(error) ?? "Failed to update profile";
      console.error("Error updating profile =>", error);
      set({ updateProfileError: message });
      return false;
    } finally {
      set({ updatingProfile: false });
    }
  },

  updatePassword: async (payload: UpdatePasswordRequest) => {
    set({ updatingPassword: true, updatePasswordError: null });
    try {
      const { data } = await api.put<{
        status?: string;
        message?: string;
        data?: null;
      }>("/api/admin/account-settings/password", payload);

      if (data?.status !== "success") {
        const message =
          typeof data?.message === "string"
            ? data.message
            : "Failed to update password";
        set({ updatePasswordError: message });
        return false;
      }
      return true;
    } catch (error: unknown) {
      const message = getApiErrorMessage(error) ?? "Failed to update password";
      console.error("Error updating password =>", error);
      set({ updatePasswordError: message });
      return false;
    } finally {
      set({ updatingPassword: false });
    }
  },

  uploadAvatar: async (file: File): Promise<UploadAvatarResult> => {
    set({ uploadingAvatar: true });
    try {
      const formData = new FormData();
      formData.set("avatar", file);
      const res = await fetch("/api/proxy/api/admin/account-settings/avatar", {
        method: "POST",
        body: formData,
      });
      const data = (await res.json().catch(() => null)) as Record<
        string,
        unknown
      > | null;
      if (res.status === 401 && typeof window !== "undefined") {
        window.location.href = "/login";
        return { ok: false, message: "Unauthorized" };
      }
      const ok =
        res.ok &&
        (data == null ||
          data.status === "success" ||
          data.success === true ||
          pickAvatarUrl(data) != null);
      const avatar_url = pickAvatarUrl(data);
      if (!ok) {
        return {
          ok: false,
          message:
            (typeof data?.message === "string" && data.message) ||
            "Failed to upload avatar",
        };
      }
      if (avatar_url) {
        const account = get().account;
        if (account) set({ account: { ...account, avatar_url } });
        return { ok: true, avatar_url };
      }
      await get().fetchAccountSettings();
      const refreshed = get().account?.avatar_url;
      if (refreshed) return { ok: true, avatar_url: refreshed };
      return {
        ok: false,
        message:
          (typeof data?.message === "string" && data.message) ||
          "Failed to upload avatar",
      };
    } catch (error: unknown) {
      const message = getApiErrorMessage(error) ?? "Failed to upload avatar";
      console.error("Error uploading avatar =>", error);
      return { ok: false, message };
    } finally {
      set({ uploadingAvatar: false });
    }
  },

  deleteAvatar: async () => {
    set({ deletingAvatar: true });
    try {
      const { data } = await api.delete<{
        status?: string;
        success?: boolean;
        message?: string;
      }>("/api/admin/account-settings/avatar");
      const ok =
        data?.status === "success" ||
        data?.success === true ||
        data == null;
      if (!ok) return false;
      const account = get().account;
      if (account) set({ account: { ...account, avatar_url: null } });
      return true;
    } catch (error: unknown) {
      console.error("Error deleting avatar =>", error);
      return false;
    } finally {
      set({ deletingAvatar: false });
    }
  },
}));
