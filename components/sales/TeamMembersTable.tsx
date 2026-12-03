"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { MoreHorizontal, Search } from "lucide-react";
import { useDebounce } from "use-debounce";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { PAGE_SIZE } from "@/lib/constant";
import { useTeamMembersStore } from "@/store/sales/useTeamMembersStore";
import { useSalesTeamsStore } from "@/store/sales/useSalesTeamsStore";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SalesAvatar, StatusPill, TargetBar } from "./SalesPrimitives";
import { MakeAffiliateModal, type ConvertMember } from "./MakeAffiliateModal";
import {
  MOCK_MEMBER_EXTRAS,
  MOCK_TEAM_NAMES,
  formatNairaCompact,
  num,
  pct,
  progressTone,
  teamNameOf,
} from "./salesView";

export default function TeamMembersTable() {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [debouncedSearch] = useDebounce(search, 400);
  const [page, setPage] = useState(1);
  const [teamFilter, setTeamFilter] = useState("all");
  const [convertMember, setConvertMember] = useState<ConvertMember | null>(null);
  const {
    teamMembers,
    memberTeams,
    membersMonth,
    loading,
    pagination,
    fetchTeamMembers,
  } = useTeamMembersStore();
  const { teams, fetchTeams } = useSalesTeamsStore();

  useEffect(() => {
    void fetchTeams();
  }, [fetchTeams]);

  useEffect(() => {
    void fetchTeamMembers(page, PAGE_SIZE, debouncedSearch);
  }, [page, debouncedSearch, fetchTeamMembers]);

  const teamChips = memberTeams.length
    ? memberTeams.map((t) => t.name)
    : teams.length
      ? teams.map((t) => t.name)
      : [...MOCK_TEAM_NAMES];

  const targetMonth =
    membersMonth ||
    teamMembers.find((member) => member.target?.month)?.target?.month ||
    "November";

  const rows = useMemo(() => {
    return (Array.isArray(teamMembers) ? teamMembers : []).map((member, index) => {
      const extra = MOCK_MEMBER_EXTRAS[index % MOCK_MEMBER_EXTRAS.length];
      const team = teamNameOf(member, extra.team);
      const targetBlock = member.target;
      const target = targetBlock
        ? num(targetBlock.target_amount)
        : extra.target;
      const achieved = targetBlock
        ? num(targetBlock.achieved_amount)
        : extra.achieved;
      const progress = targetBlock
        ? num(targetBlock.achievement_pct)
        : pct(achieved, target);
      const orders =
        member.orders_count != null ? num(member.orders_count) : extra.orders;
      const commission =
        member.commission_amount != null
          ? num(member.commission_amount)
          : extra.commission;
      const status = (member.status || extra.status) as string;
      return {
        id: member.id,
        name: member.name,
        avatarUrl: member.avatar_url,
        team,
        target,
        achieved,
        progress,
        orders,
        commission,
        status,
        handle: member.name.trim().split(/\s+/)[0]?.toLowerCase() || "rep",
      };
    });
  }, [teamMembers]);

  const visible = rows.filter((row) => {
    if (teamFilter === "all") return true;
    return row.team.toLowerCase().includes(teamFilter.toLowerCase());
  });

  const total = pagination?.total ?? visible.length;
  const lastPage = pagination?.last_page
    ? pagination.last_page
    : pagination
      ? Math.ceil(pagination.total / (pagination.per_page || PAGE_SIZE))
      : 1;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-md flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#98A2B3]" />
          <Input
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder="Search name or phone"
            className="h-10 rounded-lg border-[#E4E6EB] bg-white pl-9 text-[13px] shadow-none focus-visible:ring-0"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1">
          <FilterChip
            active={teamFilter === "all"}
            onClick={() => setTeamFilter("all")}
          >
            All teams
          </FilterChip>
          {teamChips.map((name) => (
            <FilterChip
              key={name}
              active={teamFilter === name}
              onClick={() => setTeamFilter(name)}
            >
              {name}
            </FilterChip>
          ))}
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-[#E4E6EB] bg-white">
        {loading && rows.length === 0 ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : visible.length === 0 ? (
          <p className="p-10 text-center text-sm text-[#667085]">
            No team members found
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-left">
              <thead>
                <tr className="border-b border-[#E4E6EB] text-[12px] font-medium text-[#667085]">
                  <th className="px-4 py-3">Sales rep</th>
                  <th className="px-4 py-3">Team</th>
                  <th className="px-4 py-3">{targetMonth} target</th>
                  <th className="px-4 py-3">Orders</th>
                  <th className="px-4 py-3">Commission</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {visible.map((row) => (
                  <tr
                    key={row.id}
                    className="cursor-pointer border-b border-[#F2F4F7] last:border-0 hover:bg-[#F9FAFB]"
                    onClick={() => router.push(`/sales/team-members/${row.id}`)}
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <SalesAvatar name={row.name} src={row.avatarUrl} />
                        <span className="text-[13px] font-medium text-[#101828]">
                          {row.name}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-[13px] text-[#344054]">{row.team}</td>
                    <td className="px-4 py-3">
                      <div className="min-w-44">
                        <div className="mb-1 flex items-center justify-between gap-2 text-[12px]">
                          <span className="font-medium text-[#101828]">
                            {formatNairaCompact(row.achieved)}
                          </span>
                          <span
                            className={
                              row.progress >= 100
                                ? "font-medium text-[#027A48]"
                                : "text-[#667085]"
                            }
                          >
                            {row.progress}%
                          </span>
                        </div>
                        <TargetBar
                          pct={row.progress}
                          color={
                            row.progress >= 100
                              ? "#12B76A"
                              : progressTone(row.progress, "on_pace")
                          }
                        />
                      </div>
                    </td>
                    <td className="px-4 py-3 text-[13px] text-[#344054]">{row.orders}</td>
                    <td className="px-4 py-3 text-[13px] font-medium text-[#101828]">
                      {formatNairaCompact(row.commission)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusPill
                        label={row.status || "Active"}
                        tone={
                          row.status?.toLowerCase() === "active"
                            ? "success"
                            : "neutral"
                        }
                      />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-2">
                        <span className="text-[13px] font-medium text-primary">
                          View
                        </span>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button
                              type="button"
                              className="inline-flex size-8 items-center justify-center rounded-lg text-[#667085] hover:bg-[#F2F4F7]"
                              aria-label={`Actions for ${row.name}`}
                              onClick={(e) => e.stopPropagation()}
                            >
                              <MoreHorizontal className="size-4" />
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent
                            align="end"
                            className="min-w-[140px]"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <DropdownMenuItem
                              className="text-[13px] text-[#344054]"
                              onClick={(e) => {
                                e.stopPropagation();
                                setConvertMember({
                                  id: row.id,
                                  name: row.name,
                                  avatarUrl: row.avatarUrl,
                                  team: row.team,
                                  orders: row.orders,
                                  commission: row.commission,
                                  handle: row.handle,
                                });
                              }}
                            >
                              Convert
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="flex items-center justify-between border-t border-[#E4E6EB] px-4 py-3 text-[12px] text-[#667085]">
          <p>
            Showing {visible.length} of {total} reps
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-lg border border-[#E4E6EB] px-3 py-1.5 text-[13px] text-[#344054] disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= lastPage}
              onClick={() => setPage((p) => p + 1)}
              className="rounded-lg border border-[#E4E6EB] px-3 py-1.5 text-[13px] text-[#344054] disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      <MakeAffiliateModal
        member={convertMember}
        open={convertMember != null}
        onClose={() => setConvertMember(null)}
        onConverted={() => {
          void fetchTeamMembers(page, PAGE_SIZE, debouncedSearch);
        }}
      />
    </div>
  );
}

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "rounded-lg px-3 py-1.5 text-[13px] font-medium",
        active ? "bg-[#EEF4FF] text-primary" : "text-[#667085] hover:bg-[#F9FAFB]",
      )}
    >
      {children}
    </button>
  );
}
