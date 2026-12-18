import { create } from "zustand";
import api from "@/lib/api";
import type {
  TeamMember,
  TeamMemberListTeam,
  TeamMemberDetailResponse,
} from "@/types/sales";
import { PAGE_SIZE } from "@/lib/constant";

interface TeamMembersStore {
  teamMembers: TeamMember[];
  memberTeams: TeamMemberListTeam[];
  membersMonth: string | null;
  loading: boolean;
  error: string | null;
  pagination: {
    current_page: number;
    per_page: number;
    total: number;
    last_page?: number;
  } | null;
  memberDetail: TeamMemberDetailResponse["data"] | null;
  detailLoading: boolean;
  detailError: string | null;
  fetchTeamMembers: (
    page?: number,
    perPage?: number,
    search?: string,
  ) => Promise<void>;
  fetchMemberDetail: (userId: number) => Promise<void>;
  clearMemberDetail: () => void;
}

export const useTeamMembersStore = create<TeamMembersStore>((set) => ({
  teamMembers: [],
  memberTeams: [],
  membersMonth: null,
  loading: false,
  error: null,
  pagination: null,
  memberDetail: null,
  detailLoading: false,
  detailError: null,
  fetchTeamMembers: async (page = 1, perPage = PAGE_SIZE, search = "") => {
    set({ loading: true, error: null });
    try {
      const searchParam = search ? `&search=${encodeURIComponent(search)}` : "";
      const res = await api.get<any>(
        `/api/admin/sales/team-members?per_page=${perPage}&page=${page}${searchParam}`,
      );

      const envelope = res.data;
      const payload =
        envelope?.data && !Array.isArray(envelope.data)
          ? envelope.data
          : envelope;
      const dataArray = Array.isArray(payload.data)
        ? payload.data
        : Array.isArray(envelope.data)
          ? envelope.data
          : [];
      const teams = Array.isArray(payload.teams) ? payload.teams : [];
      const month =
        typeof payload.month === "string" && payload.month.trim()
          ? payload.month.trim()
          : null;

      set({
        teamMembers: dataArray,
        memberTeams: teams,
        membersMonth: month,
        pagination: {
          current_page: payload.current_page || envelope.current_page || page,
          per_page: payload.per_page || envelope.per_page || perPage,
          total: payload.total ?? envelope.total ?? 0,
          last_page: payload.last_page || envelope.last_page,
        },
        loading: false,
      });
    } catch (error: any) {
      set({
        error: error?.message || "Failed to fetch team members",
        loading: false,
        teamMembers: [],
        memberTeams: [],
        membersMonth: null,
      });
    }
  },
  fetchMemberDetail: async (userId: number) => {
    set({ detailLoading: true, detailError: null, memberDetail: null });
    try {
      const res = await api.get<TeamMemberDetailResponse>(
        `/api/admin/sales/member-detail/${userId}`,
      );
      set({
        memberDetail: res.data.data,
        detailLoading: false,
      });
    } catch (error: any) {
      set({
        detailError: error?.message || "Failed to fetch member details",
        detailLoading: false,
      });
    }
  },
  clearMemberDetail: () => {
    set({
      memberDetail: null,
      detailLoading: false,
      detailError: null,
    });
  },
}));
