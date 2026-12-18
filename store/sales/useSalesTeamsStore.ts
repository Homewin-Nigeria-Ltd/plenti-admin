import { create } from "zustand";
import api from "@/lib/api";
import { unwrapList } from "@/components/sales/salesView";

export type SalesTeam = {
  id: number;
  name: string;
  [key: string]: any;
};

interface SalesTeamsStore {
  teams: SalesTeam[];
  loading: boolean;
  error: string | null;
  selectedTeam: SalesTeam | null;
  saving: boolean;
  fetchTeams: () => Promise<void>;
  fetchTeam: (id: number) => Promise<SalesTeam | null>;
  createTeam: (payload: Record<string, unknown>) => Promise<boolean>;
  updateTeam: (id: number, payload: Record<string, unknown>) => Promise<boolean>;
  deleteTeam: (id: number) => Promise<boolean>;
}

export const useSalesTeamsStore = create<SalesTeamsStore>((set, get) => ({
  teams: [],
  loading: false,
  error: null,
  selectedTeam: null,
  saving: false,
  fetchTeams: async () => {
    set({ loading: true, error: null });
    try {
      const res = await api.get("/api/admin/sales/teams");
      const teams = unwrapList<SalesTeam>(res.data);
      set({ teams, loading: false });
    } catch (error: any) {
      set({
        error: error?.message || "Failed to fetch teams",
        loading: false,
        teams: [],
      });
    }
  },
  fetchTeam: async (id: number) => {
    try {
      const res = await api.get(`/api/admin/sales/teams/${id}`);
      const team = (res.data?.data ?? res.data) as SalesTeam;
      set({ selectedTeam: team });
      return team;
    } catch {
      return null;
    }
  },
  createTeam: async (payload) => {
    set({ saving: true, error: null });
    try {
      await api.post("/api/admin/sales/teams", payload);
      set({ saving: false });
      await get().fetchTeams();
      return true;
    } catch (error: any) {
      set({
        saving: false,
        error: error?.response?.data?.message || "Failed to create team",
      });
      return false;
    }
  },
  updateTeam: async (id, payload) => {
    set({ saving: true, error: null });
    try {
      await api.put(`/api/admin/sales/teams/${id}`, payload);
      set({ saving: false });
      await get().fetchTeams();
      return true;
    } catch (error: any) {
      set({
        saving: false,
        error: error?.response?.data?.message || "Failed to update team",
      });
      return false;
    }
  },
  deleteTeam: async (id) => {
    set({ saving: true, error: null });
    try {
      await api.delete(`/api/admin/sales/teams/${id}`);
      set({ saving: false });
      await get().fetchTeams();
      return true;
    } catch (error: any) {
      set({
        saving: false,
        error: error?.response?.data?.message || "Failed to delete team",
      });
      return false;
    }
  },
}));
