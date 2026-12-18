import api from "@/lib/api";
import { PAGE_SIZE } from "@/lib/constant";
import {
  adminUserDeactivatePath,
  adminUserDeactivatePreviewPath,
  adminUserDetailsPath,
  adminUserOptionsPath,
  adminUserPath,
  adminUserReactivatePath,
  adminUserRestorePath,
  adminUsersPath,
  userManagementDetailPath,
} from "@/data/userManagement";
import { create } from "zustand";
import type {
  AdminDetailsResponse,
  AdminRoleTab,
  AdminUser,
  ApiValidationError,
  CreateUserRequest,
  CreateUserResponse,
  CustomerProfile,
  UserState,
} from "@/types/UserTypes";
import { AxiosError } from "axios";
import {
  EMPTY_USER_OPTIONS,
  isRecord,
  mapAdminUser,
  mapCustomerProfile,
  mapDeactivatePreview,
  mapUsersOptions,
  nullableNum,
  pickString,
  splitName,
  unwrapUsersList,
  unwrapUsersPaging,
} from "@/components/user/userView";

function apiMessage(error: unknown, fallback: string): string {
  if (error instanceof AxiosError) {
    const apiData = error.response?.data as
      | (Partial<ApiValidationError> & { error?: unknown })
      | undefined;
    if (typeof apiData?.message === "string" && apiData.message.trim()) {
      return apiData.message.trim();
    }
    if (typeof apiData?.error === "string" && apiData.error.trim()) {
      return apiData.error.trim();
    }
    if (apiData?.errors && typeof apiData.errors === "object") {
      const firstErr = Object.values(apiData.errors)
        .flat()
        .find((item): item is string => typeof item === "string" && item.trim().length > 0);
      if (firstErr) return firstErr.trim();
    }
  } else if (error instanceof Error && error.message.trim()) {
    return error.message.trim();
  }
  return fallback;
}

function unwrapRoleTabs(payload: unknown): AdminRoleTab[] | null {
  if (!isRecord(payload)) return null;
  const raw = Array.isArray(payload.role_tabs)
    ? payload.role_tabs
    : isRecord(payload.data) && Array.isArray(payload.data.role_tabs)
      ? payload.data.role_tabs
      : null;
  if (!raw) return null;
  const tabs: AdminRoleTab[] = [];
  for (const item of raw) {
    if (!isRecord(item)) continue;
    const key = pickString(item.key, item.slug, item.id);
    const label = pickString(item.label, item.name, key);
    if (!key) continue;
    tabs.push({
      key,
      label: label || key,
      count: nullableNum(item.count),
    });
  }
  return tabs;
}

function apiErrors(error: unknown): Record<string, string[]> | undefined {
  if (!(error instanceof AxiosError)) return undefined;
  const apiData = error.response?.data as Partial<ApiValidationError> | undefined;
  return apiData?.errors && typeof apiData.errors === "object"
    ? apiData.errors
    : undefined;
}

function responseMessage(data: unknown): string | null {
  if (!isRecord(data)) return null;
  return pickString(data.toast_message, data.message) || null;
}

export const useUserStore = create<UserState>((set, get) => ({
  users: [],
  loadingUsers: false,
  loadingSingleUser: false,
  creatingUser: false,
  actingUser: false,
  error: null,
  currentPage: 1,
  lastPage: 1,
  perPage: PAGE_SIZE,
  totalItems: 0,
  tabCounts: { customers: null, admin_users: null },
  roleTabs: [],
  lastQuery: {
    page: 1,
    search: "",
    role: "customer",
    role_filter: "all",
    segment: "all",
  },
  singleUser: null,
  customerProfile: null,
  adminDetails: null,
  loadingAdminDetails: false,
  adminDetailsError: null,
  options: EMPTY_USER_OPTIONS,
  loadingOptions: false,
  undoTokens: {},

  fetchUsers: async (params) => {
    const prev = get().lastQuery;
    const role = params?.role ?? prev.role;
    const query = {
      page: params?.page ?? 1,
      search: params?.search?.trim() ?? "",
      role,
      role_filter: params?.role_filter ?? (role === "admin" ? prev.role_filter : "all"),
      segment: params?.segment ?? (role === "customer" ? prev.segment : "all"),
    };
    set({ loadingUsers: true, error: null, lastQuery: query });

    try {
      const requestParams: Record<string, string | number> = {
        role,
        page: query.page,
        per_page: PAGE_SIZE,
      };
      if (query.search) requestParams.search = query.search;
      if (role === "admin" && query.role_filter !== "all") {
        requestParams.role_filter = query.role_filter;
      }
      if (role === "customer" && query.segment !== "all") {
        requestParams.segment = query.segment;
      }

      const { data } = await api.get(adminUsersPath(), { params: requestParams });
      const list = unwrapUsersList(data)
        .map(mapAdminUser)
        .filter((item): item is AdminUser => item != null);
      const paging = unwrapUsersPaging(data, {
        page: query.page,
        perPage: PAGE_SIZE,
        total: list.length,
      });

      const counts = isRecord(data) && isRecord(data.tab_counts) ? data.tab_counts : null;
      const roleTabs = unwrapRoleTabs(data);
      set({
        users: list,
        currentPage: paging.current_page,
        lastPage: paging.last_page,
        perPage: paging.per_page,
        totalItems: paging.total,
        ...(roleTabs ? { roleTabs } : {}),
        ...(counts
          ? {
              tabCounts: {
                customers: nullableNum(counts.customers),
                admin_users: nullableNum(counts.admin_users),
              },
            }
          : {}),
      });

      return true;
    } catch (error) {
      console.error("Error fetching users =>", error);
      set({ error: "Failed to fetch users", users: [] });
      return false;
    } finally {
      set({ loadingUsers: false });
    }
  },

  fetchUserOptions: async () => {
    set({ loadingOptions: true });
    try {
      const { data } = await api.get(adminUserOptionsPath());
      set({ options: mapUsersOptions(data), loadingOptions: false });
      return true;
    } catch (error) {
      console.error("Error fetching user options =>", error);
      set({ loadingOptions: false });
      return false;
    }
  },

  fetchSingleUser: async (id) => {
    set({ loadingSingleUser: true, error: null });
    try {
      let profile: CustomerProfile | null = null;
      try {
        const { data } = await api.get(userManagementDetailPath(id));
        profile = mapCustomerProfile(data);
      } catch {
        const { data } = await api.get(adminUserPath(id));
        profile = mapCustomerProfile(data);
      }
      if (!profile) throw new Error("Empty profile");
      set({ customerProfile: profile, singleUser: profile.user });
      return true;
    } catch (error) {
      console.error("Error fetching single user =>", error);
      set({ error: "Failed to fetch user" });
      return false;
    } finally {
      set({ loadingSingleUser: false });
    }
  },

  fetchAdminDetails: async (id) => {
    set({ loadingAdminDetails: true, adminDetailsError: null });
    try {
      const res = await api.get<AdminDetailsResponse>(adminUserDetailsPath(id));
      const mapped = mapAdminUser(res.data?.data) ?? res.data?.data ?? null;
      set({ adminDetails: mapped });
      return true;
    } catch (error) {
      console.error("Error fetching admin details =>", error);
      set({ adminDetailsError: "Failed to fetch admin details" });
      return false;
    } finally {
      set({ loadingAdminDetails: false });
    }
  },

  fetchDeactivatePreview: async (id) => {
    const fallback: AdminUser = get().users.find((user) => user.id === id) ?? {
      id,
      name: "User",
      email: "",
      phone: null,
      role: null,
      is_admin: true,
      status: "active",
      is_verified: false,
      avatar_url: null,
      department: null,
      position: null,
      created_by_name: null,
      total_orders: 0,
      amount_spent: "0",
      joined_date: "",
      last_updated: "",
    };
    try {
      const { data } = await api.get(adminUserDeactivatePreviewPath(id));
      return mapDeactivatePreview(data, fallback);
    } catch (error) {
      console.error("Error fetching deactivate preview =>", error);
      return mapDeactivatePreview({}, fallback);
    }
  },

  deactivateUser: async (id, payload) => {
    set({ actingUser: true, error: null });
    try {
      const body: Record<string, unknown> = {};
      if (payload.reassign_to_user_id != null) {
        body.reassign_to_user_id = payload.reassign_to_user_id;
      }
      if (payload.reason?.trim()) body.reason = payload.reason.trim();

      const { data } = await api.post(adminUserDeactivatePath(id), body);
      const undo = isRecord(data) ? pickString(data.undo_token) : "";
      if (undo) set({ undoTokens: { ...get().undoTokens, [id]: undo } });
      await get().fetchUsers(get().lastQuery);
      set({ actingUser: false });
      return { message: responseMessage(data), undo_token: undo || null };
    } catch (error) {
      const message = apiMessage(error, "Failed to deactivate user");
      set({ actingUser: false, error: message });
      throw new Error(message);
    }
  },

  reactivateUser: async (id) => {
    set({ actingUser: true, error: null });
    try {
      const undo = get().undoTokens[id];
      const { data } = await api.post(
        adminUserReactivatePath(id),
        undo ? { undo_token: undo } : {},
      );
      const { [id]: _removed, ...rest } = get().undoTokens;
      void _removed;
      set({ undoTokens: rest });
      await get().fetchUsers(get().lastQuery);
      set({ actingUser: false });
      return responseMessage(data);
    } catch (error) {
      set({ actingUser: false });
      throw new Error(apiMessage(error, "Failed to reactivate user"));
    }
  },

  restoreUser: async (id) => {
    set({ actingUser: true, error: null });
    try {
      await api.post(adminUserRestorePath(id));
      await get().fetchUsers(get().lastQuery);
      set({ actingUser: false });
      return true;
    } catch (error) {
      set({ actingUser: false });
      throw new Error(apiMessage(error, "Failed to restore user"));
    }
  },

  updateUserStatus: async (id, status) => {
    set({ actingUser: true, error: null });
    try {
      await api.patch(adminUserPath(id), { status });
      await get().fetchSingleUser(id);
      set({ actingUser: false });
      return true;
    } catch (error) {
      set({ actingUser: false });
      throw new Error(apiMessage(error, "Failed to update user"));
    }
  },

  clearSingleUser: () => {
    set({
      singleUser: null,
      customerProfile: null,
      adminDetails: null,
      adminDetailsError: null,
    });
  },

  createUser: async (payload: CreateUserRequest) => {
    set({ creatingUser: true, error: null });
    try {
      const names = splitName(payload.full_name);
      const body: Record<string, unknown> = {
        full_name: payload.full_name.trim(),
        first_name: names.first_name,
        last_name: names.last_name,
        email: payload.email.trim(),
        all_warehouses: payload.all_warehouses,
        send_invite: true,
      };
      if (payload.phone?.trim()) body.phone = payload.phone.trim();
      if (payload.role_slug) body.role_slug = payload.role_slug;
      if (payload.role) body.role = payload.role;
      if (payload.role_id != null) body.role_id = payload.role_id;
      if (!payload.all_warehouses && payload.warehouse_ids?.length) {
        body.warehouse_ids = payload.warehouse_ids;
      }

      const { data } = await api.post<CreateUserResponse>(adminUsersPath(), body);
      const { lastQuery } = get();
      await get().fetchUsers({
        ...lastQuery,
        page: lastQuery.role === "admin" ? 1 : lastQuery.page,
      });
      return { ok: true, data };
    } catch (error) {
      console.error("Error creating user =>", error);
      const message = apiMessage(error, "Failed to create user");
      set({ error: message });
      return { ok: false, message, errors: apiErrors(error) };
    } finally {
      set({ creatingUser: false });
    }
  },
}));
