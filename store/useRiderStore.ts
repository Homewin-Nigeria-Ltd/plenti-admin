import api from "@/lib/api";
import { PAGE_SIZE } from "@/lib/constant";
import {
  RIDERS_API,
  orderAssignmentReassignPath,
  riderApprovePath,
  riderApplicationReviewPath,
  riderDetailPath,
  riderDocumentReviewPath,
  riderDocumentsPath,
  riderRejectPath,
  riderRemindPath,
  riderRequestDocumentsPath,
  riderSendOnboardingSmsPath,
  riderSuspendPath,
  riderUnsuspendPath,
} from "@/data/riders";
import { isApiOk } from "@/components/rider/riderView";
import type {
  AdminRider,
  CreateRiderPayload,
  CreateRiderResponse,
  OnboardingListResponse,
  OrderAssignmentsResponse,
  RiderApplicationReviewResponse,
  RiderDetailResponse,
  RiderDocumentsChecklist,
  RiderListSlice,
  RiderRejectPayload,
  RiderState,
  RidersListResponse,
} from "@/types/RiderTypes";
import { AxiosError } from "axios";
import { create } from "zustand";

function parseListSlice(data: {
  items?: AdminRider[];
  pagination?: {
    current_page?: number;
    last_page?: number;
    per_page?: number;
    total?: number;
  };
}): Omit<RiderListSlice, "loading" | "error" | "lastQuery"> {
  const items = data.items ?? [];
  const pagination = data.pagination ?? {};
  return {
    riders: items,
    currentPage: pagination.current_page ?? 1,
    lastPage: pagination.last_page ?? 1,
    perPage: pagination.per_page ?? PAGE_SIZE,
    totalItems: pagination.total ?? items.length,
  };
}

function metaFrom(data?: {
  summary?: RiderState["summary"];
  tab_counts?: RiderState["tabCounts"];
  warehouses?: RiderState["warehouses"];
}) {
  return {
    ...(data?.summary ? { summary: data.summary } : {}),
    ...(data?.tab_counts ? { tabCounts: data.tab_counts } : {}),
    ...(data?.warehouses?.length ? { warehouses: data.warehouses } : {}),
  };
}

function apiMessage(error: unknown, fallback: string): string {
  if (error instanceof AxiosError) {
    const data = error.response?.data as { message?: string } | undefined;
    if (typeof data?.message === "string" && data.message.trim()) return data.message;
  }
  return fallback;
}

const emptyListSlice = (): RiderListSlice => ({
  riders: [],
  loading: false,
  error: null,
  currentPage: 1,
  lastPage: 1,
  perPage: PAGE_SIZE,
  totalItems: 0,
  lastQuery: { page: 1, search: "" },
});

export const useRiderStore = create<RiderState>((set, get) => ({
  ...emptyListSlice(),
  onboarding: emptyListSlice(),
  summary: null,
  tabCounts: null,
  warehouses: [],
  onboardingStages: [],
  assignments: [],
  warehouseReadiness: [],
  broadcastRules: null,
  assignmentsLoading: false,
  assignmentsPage: 1,
  assignmentsLastPage: 1,
  assignmentsTotal: 0,
  singleRider: null,
  currentDelivery: null,
  riderKpis: null,
  todaysTrips: null,
  riderDocuments: [],
  latestReviews: [],
  applicationReview: null,
  loadingSingle: false,
  suspending: false,
  creatingRider: false,
  reviewingApplication: false,

  fetchRiders: async (params) => {
    const page = params?.page ?? 1;
    const search = params?.search?.trim() ?? "";
    const rider_status = params?.rider_status?.trim() ?? "";
    const warehouse_id = params?.warehouse_id;
    const status = params?.status?.trim() ?? "";
    set({
      loading: true,
      error: null,
      lastQuery: { page, search, rider_status, warehouse_id, status },
    });

    try {
      const query: Record<string, string | number> = { page, per_page: PAGE_SIZE };
      if (search) query.search = search;
      if (warehouse_id) query.warehouse_id = warehouse_id;
      if (status && status !== "any") query.status = status;
      else if (rider_status) query.rider_status = rider_status;

      const { data } = await api.get<RidersListResponse>(RIDERS_API.list, { params: query });
      const payload = data.data;
      if (payload && (isApiOk(data) || payload.items)) {
        const parsed = parseListSlice(payload);
        set({
          ...parsed,
          ...metaFrom(payload),
        });
        return true;
      }

      set({ error: "Failed to fetch riders", riders: [] });
      return false;
    } catch (error) {
      console.error("Error fetching riders =>", error);
      set({ error: "Failed to fetch riders", riders: [] });
      return false;
    } finally {
      set({ loading: false });
    }
  },

  fetchOnboardingRiders: async (params) => {
    const page = params?.page ?? 1;
    const search = params?.search?.trim() ?? "";
    const stage = params?.stage?.trim() ?? "";
    set((state) => ({
      onboarding: {
        ...state.onboarding,
        loading: true,
        error: null,
        lastQuery: { page, search, stage },
      },
    }));

    try {
      const query: Record<string, string | number> = { page, per_page: PAGE_SIZE };
      if (search) query.search = search;
      if (stage) query.stage = stage;

      const { data } = await api.get<OnboardingListResponse>(RIDERS_API.onboarding, {
        params: query,
      });
      const payload = data.data;
      if (payload) {
        const parsed = parseListSlice(payload);
        set((state) => ({
          onboarding: {
            ...state.onboarding,
            ...parsed,
          },
          onboardingStages: payload.stages ?? state.onboardingStages,
          ...metaFrom(payload),
        }));
        return true;
      }
      return false;
    } catch (error) {
      console.error("Error fetching onboarding riders =>", error);
      set((state) => ({
        onboarding: {
          ...state.onboarding,
          error: "Failed to fetch onboarding riders",
          riders: [],
        },
      }));
      return false;
    } finally {
      set((state) => ({
        onboarding: { ...state.onboarding, loading: false },
      }));
    }
  },

  fetchOrderAssignments: async (params) => {
    const page = params?.page ?? 1;
    const search = params?.search?.trim() ?? "";
    const warehouse_id = params?.warehouse_id;
    set({ assignmentsLoading: true });
    try {
      const query: Record<string, string | number> = { page, per_page: PAGE_SIZE };
      if (search) query.search = search;
      if (warehouse_id) query.warehouse_id = warehouse_id;
      const { data } = await api.get<OrderAssignmentsResponse>(RIDERS_API.assignments, {
        params: query,
      });
      const payload = data.data;
      if (payload) {
        const pagination = payload.pagination ?? {};
        set({
          assignments: payload.items ?? [],
          warehouseReadiness: payload.warehouse_readiness ?? [],
          broadcastRules: payload.broadcast_rules ?? null,
          assignmentsPage: pagination.current_page ?? page,
          assignmentsLastPage: pagination.last_page ?? 1,
          assignmentsTotal: pagination.total ?? payload.items?.length ?? 0,
          ...metaFrom(payload),
          assignmentsLoading: false,
        });
        return true;
      }
      set({ assignments: [], assignmentsLoading: false });
      return false;
    } catch (error) {
      console.error("Error fetching order assignments =>", error);
      set({
        assignments: [],
        warehouseReadiness: [],
        assignmentsLoading: false,
      });
      return false;
    }
  },

  fetchRiderDetail: async (id) => {
    set({
      loadingSingle: true,
      singleRider: null,
      currentDelivery: null,
      riderKpis: null,
      todaysTrips: null,
      riderDocuments: [],
      latestReviews: [],
      applicationReview: null,
    });
    try {
      const { data } = await api.get<RiderDetailResponse>(riderDetailPath(id));
      if (data?.data?.rider) {
        set({
          singleRider: data.data.rider,
          currentDelivery: data.data.current_delivery ?? null,
          riderKpis: data.data.kpis ?? null,
          todaysTrips: data.data.todays_trips ?? null,
          riderDocuments: data.data.documents ?? [],
          latestReviews: data.data.latest_reviews ?? [],
        });
        return true;
      }
      return false;
    } catch (error) {
      console.error("Error fetching rider profile =>", error);
      const fromList =
        get().riders.find((r) => r.id === id) ??
        get().onboarding.riders.find((r) => r.id === id) ??
        null;
      if (fromList) {
        set({ singleRider: fromList, currentDelivery: null });
        return true;
      }
      set({ singleRider: null, currentDelivery: null });
      return false;
    } finally {
      set({ loadingSingle: false });
    }
  },

  fetchApplicationReview: async (id) => {
    set({
      loadingSingle: true,
      applicationReview: null,
    });
    try {
      const { data } = await api.get<RiderApplicationReviewResponse>(
        riderApplicationReviewPath(id),
      );
      if (data?.data) {
        set({ applicationReview: data.data });
        return true;
      }
      return false;
    } catch (error) {
      console.error("Error fetching rider application review =>", error);
      const fromList = get().onboarding.riders.find((r) => r.id === id) ?? null;
      if (fromList) {
        set({ applicationReview: { rider: fromList, documents: fromList.documents ?? [] } });
        return true;
      }
      set({ applicationReview: null });
      return false;
    } finally {
      set({ loadingSingle: false });
    }
  },

  suspendRider: async (id) => {
    set({ suspending: true });
    try {
      const { data } = await api.post<{ status?: string | boolean; message?: string }>(
        riderSuspendPath(id),
      );
      if (isApiOk(data) || data) {
        set((state) => ({
          singleRider: state.singleRider
            ? {
                ...state.singleRider,
                rider_status: "suspended",
                rider_status_label: "Suspended",
                live_status: "offline",
                live_status_label: "Offline",
              }
            : null,
        }));
        return true;
      }
      return false;
    } catch (error) {
      console.error("Error suspending rider =>", error);
      return false;
    } finally {
      set({ suspending: false });
    }
  },

  unsuspendRider: async (id) => {
    set({ suspending: true });
    try {
      const { data } = await api.post<{ status?: string | boolean; message?: string }>(
        riderUnsuspendPath(id),
      );
      if (isApiOk(data) || data) {
        set((state) => ({
          singleRider: state.singleRider
            ? {
                ...state.singleRider,
                rider_status: "active",
                rider_status_label: "Active",
              }
            : null,
        }));
        return true;
      }
      return false;
    } catch (error) {
      console.error("Error unsuspending rider =>", error);
      return false;
    } finally {
      set({ suspending: false });
    }
  },

  clearSingleRider: () =>
    set({
      singleRider: null,
      currentDelivery: null,
      riderKpis: null,
      todaysTrips: null,
      riderDocuments: [],
      latestReviews: [],
      applicationReview: null,
      loadingSingle: false,
    }),

  createRider: async (payload: CreateRiderPayload) => {
    set({ creatingRider: true });
    try {
      const body = {
        full_name: payload.full_name.trim(),
        name: payload.full_name.trim(),
        phone_number: payload.phone_number.trim(),
        home_address: payload.home_address.trim(),
        vehicle_type: payload.vehicle_type,
        vehicle_plate_number: payload.vehicle_plate_number.trim(),
        warehouse_id: payload.warehouse_id,
        send_sms: payload.send_sms ?? false,
        ...(payload.email?.trim() ? { email: payload.email.trim() } : {}),
      };

      const { data } = await api.post<CreateRiderResponse>(RIDERS_API.create, body);
      if (isApiOk(data) || data?.data) {
        await get().fetchOnboardingRiders({ page: 1, search: get().onboarding.lastQuery.search });
        return { ok: true, message: data.message, data: data.data };
      }
      return {
        ok: false,
        message: data?.message ?? "Failed to onboard rider",
        errors: data?.errors,
      };
    } catch (error) {
      console.error("Error creating rider =>", error);
      if (error instanceof AxiosError) {
        const apiData = error.response?.data as Partial<CreateRiderResponse> | undefined;
        return {
          ok: false,
          message:
            typeof apiData?.message === "string" ? apiData.message : "Failed to onboard rider",
          errors: apiData?.errors,
        };
      }
      return { ok: false, message: "Failed to onboard rider" };
    } finally {
      set({ creatingRider: false });
    }
  },

  updateRider: async (riderId, payload) => {
    set({ creatingRider: true });
    try {
      const body: Record<string, unknown> = {};
      if (payload.full_name != null) {
        body.full_name = payload.full_name.trim();
        body.name = payload.full_name.trim();
      }
      if (payload.phone_number != null) body.phone_number = payload.phone_number.trim();
      if (payload.home_address != null) body.home_address = payload.home_address.trim();
      if (payload.vehicle_type != null) body.vehicle_type = payload.vehicle_type;
      if (payload.vehicle_plate_number != null) {
        body.vehicle_plate_number = payload.vehicle_plate_number.trim();
      }
      if (payload.warehouse_id != null) body.warehouse_id = payload.warehouse_id;
      if (payload.email?.trim()) body.email = payload.email.trim();

      const { data } = await api.put<CreateRiderResponse>(riderDetailPath(riderId), body);
      await get().fetchOnboardingRiders({ page: 1, search: get().onboarding.lastQuery.search });
      return { ok: true, message: data?.message, data: data?.data };
    } catch (error) {
      console.error("Error updating rider =>", error);
      if (error instanceof AxiosError) {
        const apiData = error.response?.data as Partial<CreateRiderResponse> | undefined;
        return {
          ok: false,
          message:
            typeof apiData?.message === "string" ? apiData.message : "Failed to update rider",
          errors: apiData?.errors,
        };
      }
      return { ok: false, message: "Failed to update rider" };
    } finally {
      set({ creatingRider: false });
    }
  },

  loadRiderForResume: async (riderId) => {
    try {
      const { data } = await api.get<RiderDetailResponse>(riderDetailPath(riderId));
      const rider = data?.data?.rider;
      if (!rider) return null;
      return { rider, documents: data.data.documents ?? rider.documents ?? [] };
    } catch (error) {
      console.error("Error loading rider for resume =>", error);
      return null;
    }
  },

  uploadRiderDocument: async (riderId, payload) => {
    try {
      const form = new FormData();
      form.append("document_type", payload.document_type);
      form.append("file", payload.file, payload.file.name);
      if (payload.expires_at) form.append("expires_at", payload.expires_at);
      const response = await fetch(`/api/proxy${riderDocumentsPath(riderId)}`, {
        method: "POST",
        body: form,
      });
      const data = (await response.json().catch(() => null)) as {
        status?: unknown;
        message?: string;
        data?: { checklist?: RiderDocumentsChecklist };
      } | null;
      if (!response.ok) {
        return { ok: false, message: data?.message ?? "Failed to upload document" };
      }
      return {
        ok: true,
        message: data?.message,
        checklist: data?.data?.checklist,
      };
    } catch (error) {
      console.error("Error uploading rider document =>", error);
      return { ok: false, message: "Failed to upload document" };
    }
  },

  sendOnboardingSms: async (riderId) => {
    try {
      const { data } = await api.post<{
        status?: unknown;
        message?: string;
        data?: { toast_message?: string };
      }>(riderSendOnboardingSmsPath(riderId));
      return {
        ok: isApiOk(data) || Boolean(data),
        message: data.data?.toast_message || data.message || "Onboarding SMS sent",
      };
    } catch (error) {
      return { ok: false, message: apiMessage(error, "Failed to send onboarding SMS") };
    }
  },

  remindRider: async (riderId) => {
    try {
      const { data } = await api.post<{ status?: unknown; message?: string }>(
        riderRemindPath(riderId),
      );
      return { ok: isApiOk(data) || Boolean(data), message: data.message ?? "Reminder sent" };
    } catch (error) {
      return { ok: false, message: apiMessage(error, "Failed to send reminder") };
    }
  },

  requestDocuments: async (riderId, payload) => {
    try {
      const { data } = await api.post<{ status?: unknown; message?: string }>(
        riderRequestDocumentsPath(riderId),
        payload,
      );
      return {
        ok: isApiOk(data) || Boolean(data),
        message: data.message ?? "Document request sent",
      };
    } catch (error) {
      return { ok: false, message: apiMessage(error, "Failed to request documents") };
    }
  },

  reviewDocument: async (riderId, documentId, payload) => {
    try {
      const { data } = await api.patch<{ status?: unknown }>(
        riderDocumentReviewPath(riderId, documentId),
        payload,
      );
      if (isApiOk(data) || data) {
        await get().fetchApplicationReview(riderId);
        return true;
      }
      return false;
    } catch (error) {
      console.error("Error reviewing document =>", error);
      return false;
    }
  },

  reassignDelivery: async (deliveryId, newRiderId) => {
    try {
      const { data } = await api.post<{ status?: unknown; message?: string }>(
        orderAssignmentReassignPath(deliveryId),
        { new_rider_id: newRiderId },
      );
      if (isApiOk(data) || data) {
        await get().fetchOrderAssignments({ page: get().assignmentsPage });
        return true;
      }
      return false;
    } catch (error) {
      console.error("Error reassigning delivery =>", error);
      throw new Error(apiMessage(error, "Failed to assign rider"));
    }
  },

  approveOnboardingRider: async (id, payload) => {
    set({ reviewingApplication: true });
    try {
      const { data } = await api.post<{ status?: string | boolean; message?: string }>(
        riderApprovePath(id),
        payload,
      );
      if (isApiOk(data) || data) {
        const onboardingSearch = get().onboarding.lastQuery.search;
        await get().fetchOnboardingRiders({ page: 1, search: onboardingSearch });
        await get().fetchRiders({
          page: 1,
          search: get().lastQuery.search,
          rider_status: get().lastQuery.rider_status,
        });
        return true;
      }
      return false;
    } catch (error) {
      console.error("Error approving rider application =>", error);
      return false;
    } finally {
      set({ reviewingApplication: false });
    }
  },

  rejectOnboardingRider: async (id, payload: RiderRejectPayload) => {
    set({ reviewingApplication: true });
    try {
      const { data } = await api.post<{ status?: string | boolean; message?: string }>(
        riderRejectPath(id),
        payload,
      );
      if (isApiOk(data) || data) {
        const onboardingSearch = get().onboarding.lastQuery.search;
        await get().fetchOnboardingRiders({ page: 1, search: onboardingSearch });
        return true;
      }
      return false;
    } catch (error) {
      console.error("Error rejecting rider application =>", error);
      return false;
    } finally {
      set({ reviewingApplication: false });
    }
  },
}));
