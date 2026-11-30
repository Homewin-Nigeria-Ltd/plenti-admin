"use client";

import { useEffect, useMemo, useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { useLeaderboardStore } from "@/store/sales/useLeaderboardStore";
import { SalesAvatar, Segmented } from "./SalesPrimitives";
import {
  MOCK_LEADERBOARD,
  formatNairaCompact,
  num,
  teamNameOf,
} from "./salesView";

type Period = "week" | "month" | "year";

type LeaderboardRow = {
  id: number;
  rank: number;
  rankLabel: string;
  name: string;
  avatarUrl?: string | null;
  team: string;
  sales: number;
  orders: number;
  newCustomers: number;
  targetPct: number;
};

export default function LeaderboardTab() {
  const [period, setPeriod] = useState<Period>("month");
  const { members, podium, loading, error, fetchLeaderboard } =
    useLeaderboardStore();

  useEffect(() => {
    void fetchLeaderboard(1, 15, "", "", period);
  }, [fetchLeaderboard, period]);

  const { podiumRows, restRows } = useMemo(() => {
    const hasApi = members.length > 0 || podium.length > 0;
    if (!hasApi) {
      const mockRows: LeaderboardRow[] = MOCK_LEADERBOARD.map((row, index) => ({
        id: index + 1,
        rank: row.rank,
        rankLabel: row.rank === 1 ? "1st" : row.rank === 2 ? "2nd" : row.rank === 3 ? "3rd" : String(row.rank),
        name: row.name,
        avatarUrl: null,
        team: row.team,
        sales: row.sales,
        orders: row.orders,
        newCustomers: row.newCustomers,
        targetPct: row.targetPct,
      }));
      return {
        podiumRows: mockRows.slice(0, 3),
        restRows: mockRows.slice(3),
      };
    }

    const mapMember = (member: any, index: number): LeaderboardRow => {
      const mock = MOCK_LEADERBOARD[index] ?? MOCK_LEADERBOARD[0];
      const rank = num(member.rank, index + 1);
      return {
        id: member.id ?? rank,
        rank,
        rankLabel:
          member.rank_label ||
          (rank === 1 ? "1st" : rank === 2 ? "2nd" : rank === 3 ? "3rd" : String(rank)),
        name: member.name || mock.name,
        avatarUrl: member.avatar_url,
        team: teamNameOf(member, mock.team),
        sales: num(
          member.sales_amount ??
            member.total_achieved ??
            member.current_month_achieved,
        ),
        orders: num(member.orders_count ?? member.orders ?? member.total_orders),
        newCustomers: num(
          member.new_customers_count ?? member.new_customers,
        ),
        targetPct: num(member.target_pct),
      };
    };

    const podiumSource = podium.length ? podium : members.slice(0, 3);
    const podiumMapped = podiumSource.map(mapMember);
    const podiumIds = new Set(podiumMapped.map((row) => row.id));
    const restMapped = members
      .filter((member) => {
        const rank = num(member.rank);
        if (rank > 3) return true;
        return !podiumIds.has(member.id);
      })
      .map(mapMember);

    return { podiumRows: podiumMapped, restRows: restMapped };
  }, [members, podium]);

  const podiumCols =
    podiumRows.length <= 1
      ? "md:grid-cols-1 md:max-w-sm"
      : podiumRows.length === 2
        ? "md:grid-cols-2"
        : "md:grid-cols-3";

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <Segmented
          value={period}
          onChange={setPeriod}
          options={[
            { id: "week", label: "This week" },
            { id: "month", label: "This month" },
            { id: "year", label: "This year" },
          ]}
        />
        <p className="text-[12px] text-[#667085]">
          Ranked by sales value · updates every hour
        </p>
      </div>

      {loading && members.length === 0 && podium.length === 0 ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-44 rounded-xl" />
          ))}
        </div>
      ) : error && members.length === 0 && podium.length === 0 ? (
        <p className="rounded-xl border border-[#E4E6EB] bg-white p-8 text-center text-sm text-[#D92D20]">
          {error}
        </p>
      ) : (
        <>
          <div className={cn("grid grid-cols-1 gap-3", podiumCols)}>
            {podiumRows.map((row) => (
              <PodiumCard key={row.id} row={row} />
            ))}
          </div>

          {restRows.length > 0 ? (
            <div className="overflow-hidden rounded-xl border border-[#E4E6EB] bg-white">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-left">
                  <thead>
                    <tr className="border-b border-[#E4E6EB] text-[12px] font-medium text-[#667085]">
                      <th className="px-4 py-3">Rank</th>
                      <th className="px-4 py-3">Sales rep</th>
                      <th className="px-4 py-3">Team</th>
                      <th className="px-4 py-3">Sales</th>
                      <th className="px-4 py-3">Orders</th>
                      <th className="px-4 py-3">New customers</th>
                      <th className="px-4 py-3">Target</th>
                    </tr>
                  </thead>
                  <tbody>
                    {restRows.map((row) => (
                      <tr
                        key={`${row.rank}-${row.id}`}
                        className="border-b border-[#F2F4F7] last:border-0"
                      >
                        <td className="px-4 py-3 text-[13px] text-[#667085]">
                          {row.rank}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <SalesAvatar name={row.name} src={row.avatarUrl} />
                            <span className="text-[13px] font-medium text-[#101828]">
                              {row.name}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-[13px] text-[#344054]">
                          {row.team}
                        </td>
                        <td className="px-4 py-3 text-[13px] font-medium text-[#101828]">
                          {formatNairaCompact(row.sales)}
                        </td>
                        <td className="px-4 py-3 text-[13px] text-[#344054]">
                          {row.orders}
                        </td>
                        <td className="px-4 py-3 text-[13px] text-[#344054]">
                          {row.newCustomers}
                        </td>
                        <td className="px-4 py-3 text-[13px] font-medium text-[#101828]">
                          {row.targetPct}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

function PodiumCard({ row }: { row: LeaderboardRow }) {
  const ring =
    row.rank === 1
      ? "ring-[#F79009]"
      : row.rank === 2
        ? "ring-[#98A2B3]"
        : "ring-[#B54708]";
  const badge =
    row.rank === 1 ? "bg-[#F79009]" : row.rank === 2 ? "bg-[#667085]" : "bg-[#B54708]";

  return (
    <div className="rounded-xl border border-[#E4E6EB] bg-white p-5 text-center">
      <div className="relative mx-auto w-fit">
        <div className={`rounded-full ring-4 ${ring} p-0.5`}>
          <SalesAvatar name={row.name} src={row.avatarUrl} size="xl" />
        </div>
        <span
          className={`absolute -bottom-2 left-1/2 -translate-x-1/2 rounded-full px-2 py-0.5 text-[11px] font-semibold text-white ${badge}`}
        >
          {row.rankLabel}
        </span>
      </div>
      <p className="mt-4 text-[15px] font-semibold text-[#101828]">{row.name}</p>
      <p className="text-[12px] text-[#667085]">{row.team}</p>
      <p className="mt-3 text-[22px] font-semibold tracking-tight text-[#101828]">
        {formatNairaCompact(row.sales)}
      </p>
      <p className="mt-1 text-[12px] text-[#667085]">
        {row.orders} orders · {row.targetPct}% of target
      </p>
    </div>
  );
}
