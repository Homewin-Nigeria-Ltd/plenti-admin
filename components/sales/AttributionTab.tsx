"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Bar, BarChart, XAxis } from "recharts";
import { ChartContainer, ChartTooltip } from "@/components/ui/chart";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useAttributionStore,
  type AttributionGrain,
  type AttributionRankBy,
} from "@/store/sales/useAttributionStore";
import { SalesAvatar, Segmented } from "./SalesPrimitives";
import { MOCK_TEAM_NAMES } from "./salesView";

const FALLBACK_TREND = [
  { label: "27 Oct", value: 42 },
  { label: "3 Nov", value: 58 },
  { label: "10 Nov", value: 71 },
  { label: "17 Nov", value: 64 },
];

function ratio(part: number, whole: number): number {
  if (!whole) return 0;
  return Math.round((part / whole) * 100);
}

export function AttributionTab() {
  const {
    funnel,
    trend,
    rows,
    teams,
    markets,
    loading,
    fetchAttribution,
  } = useAttributionStore();
  const [range, setRange] = useState("This month");
  const [grain, setGrain] = useState<AttributionGrain>("weekly");
  const [rankBy, setRankBy] = useState<AttributionRankBy>("installs");
  const [team, setTeam] = useState("All teams");
  const [market, setMarket] = useState("All markets");
  const [repsFilter, setRepsFilter] = useState("All reps");

  useEffect(() => {
    void fetchAttribution({
      period: grain,
      rankBy,
      team,
      market,
      range,
    });
  }, [fetchAttribution, grain, rankBy, team, market, range]);

  const teamOptions = teams.length ? teams : MOCK_TEAM_NAMES;
  const marketOptions = markets.length ? markets : ["Mile 3 Market", "Wuse Market", "Kwari Market"];
  const chart = trend.length ? trend : FALLBACK_TREND;
  const stats = funnel;
  const clickToInstall = ratio(stats.installs, stats.clicks);
  const installToSignup = ratio(stats.signups, stats.installs);
  const signupToOrder = ratio(stats.firstOrders, stats.signups);

  const ranked = useMemo(() => {
    const copy = [...rows];
    copy.sort((a, b) => {
      if (rankBy === "signups") return b.signups - a.signups;
      if (rankBy === "orders") return b.firstOrders - a.firstOrders;
      return b.installs - a.installs;
    });
    return copy.map((row, i) => ({ ...row, rank: i + 1 }));
  }, [rows, rankBy]);

  return (
    <div className="space-y-4">
      <p className="text-sm text-[#667085]">
        See which reps bring in installs, sign-ups and first orders. Updated hourly.
      </p>

      <div className="flex flex-wrap items-center gap-2">
        <FilterSelect
          value={range}
          onChange={setRange}
          options={["This month", "Last 30 days", "1 to 17 Nov"]}
        />
        <FilterSelect
          value={repsFilter}
          onChange={setRepsFilter}
          options={["All reps"]}
        />
        <FilterSelect
          value={team}
          onChange={setTeam}
          options={["All teams", ...teamOptions]}
        />
        <FilterSelect
          value={market}
          onChange={setMarket}
          options={["All markets", ...marketOptions]}
        />
        <div className="ml-auto">
          <Segmented
            value={grain}
            onChange={setGrain}
            options={[
              { id: "daily", label: "Daily" },
              { id: "weekly", label: "Weekly" },
              { id: "monthly", label: "Monthly" },
            ]}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <section className="rounded-xl border border-[#E4E6EB] bg-white p-4 sm:p-5">
          <h2 className="text-[15px] font-semibold text-[#101828]">Funnel</h2>
          <p className="mb-4 text-[12px] text-[#667085]">Clicks to first order</p>
          {loading && rows.length === 0 ? (
            <Skeleton className="h-40 w-full" />
          ) : (
            <>
              <FunnelRow label="Link clicks" value={stats.clicks} pct={100} color="#D1E9FF" />
              <FunnelRow label="App installs" value={stats.installs} pct={clickToInstall} color="#84ADFF" />
              <FunnelRow label="Sign-ups" value={stats.signups} pct={installToSignup} color="#6172F3" />
              <FunnelRow label="First orders" value={stats.firstOrders} pct={signupToOrder} color="#3538CD" />
            </>
          )}
        </section>
        <section className="rounded-xl border border-[#E4E6EB] bg-white p-4 sm:p-5">
          <div className="mb-2 flex items-start justify-between">
            <div>
              <h2 className="text-[15px] font-semibold text-[#101828]">Installs over time</h2>
              <p className="text-[12px] text-[#667085]">
                {grain === "daily" ? "Daily" : grain === "monthly" ? "Monthly" : "Weekly"} · {range}
              </p>
            </div>
            <p className="text-[12px] text-[#667085]">Last bar is a partial week</p>
          </div>
          <ChartContainer config={{ value: { label: "Installs", color: "#3538CD" } }} className="aspect-auto h-[220px] w-full">
            <BarChart data={chart}>
              <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: "#98A2B3", fontSize: 11 }} />
              <ChartTooltip />
              <Bar dataKey="value" fill="#3538CD" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ChartContainer>
        </section>
      </div>

      <section className="overflow-hidden rounded-xl border border-[#E4E6EB] bg-white">
        <div className="flex items-center justify-between px-4 py-3">
          <h2 className="text-[15px] font-semibold text-[#101828]">Leaderboard</h2>
          <div className="flex items-center gap-2 text-[12px] text-[#667085]">
            Ranked by
            <Segmented
              value={rankBy}
              onChange={setRankBy}
              options={[
                { id: "installs", label: "Installs" },
                { id: "signups", label: "Sign-ups" },
                { id: "orders", label: "First orders" },
              ]}
            />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] text-left">
            <thead>
              <tr className="border-b border-[#E4E6EB] text-[12px] font-medium text-[#667085]">
                <th className="px-4 py-3">#</th>
                <th className="px-4 py-3">Rep</th>
                <th className="px-4 py-3">Team</th>
                <th className="px-4 py-3">Clicks</th>
                <th className="px-4 py-3">Installs</th>
                <th className="px-4 py-3">Sign-ups</th>
                <th className="px-4 py-3">First orders</th>
                <th className="px-4 py-3">Click to install</th>
                <th className="px-4 py-3">Install to sign-up</th>
                <th className="px-4 py-3">Sign-up to order</th>
              </tr>
            </thead>
            <tbody>
              {loading && ranked.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-6">
                    <Skeleton className="h-10 w-full" />
                  </td>
                </tr>
              ) : ranked.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-10 text-center text-sm text-[#667085]">
                    No attribution data
                  </td>
                </tr>
              ) : (
                ranked.map((row) => (
                  <tr key={row.id} className="border-b border-[#F2F4F7] last:border-0">
                    <td className="px-4 py-3 text-[13px] text-[#667085]">{row.rank}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <SalesAvatar name={row.name} />
                        <span className="text-[13px] font-medium text-[#101828]">{row.name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-[13px] text-[#344054]">{row.team}</td>
                    <td className="px-4 py-3 text-[13px] text-[#344054]">{row.clicks}</td>
                    <td className="px-4 py-3 text-[13px] font-medium text-[#101828]">{row.installs}</td>
                    <td className="px-4 py-3 text-[13px] text-[#344054]">{row.signups}</td>
                    <td className="px-4 py-3 text-[13px] text-[#344054]">{row.firstOrders}</td>
                    <td className="px-4 py-3 text-[13px] text-[#027A48]">{row.clickToInstall}%</td>
                    <td className="px-4 py-3 text-[13px] text-[#027A48]">{row.installToSignup}%</td>
                    <td className="px-4 py-3 text-[13px] text-[#027A48]">{row.signupToOrder}%</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <p className="border-t border-[#E4E6EB] px-4 py-3 text-[12px] text-[#667085]">
          Showing {ranked.length} reps
        </p>
      </section>
    </div>
  );
}

function FilterSelect({
  value,
  onChange,
  options,
}: {
  value: string;
  onChange: (value: string) => void;
  options: string[];
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="h-9 w-auto rounded-lg border-[#E4E6EB] text-[13px] shadow-none">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option} value={option}>
            {option}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function FunnelRow({
  label,
  value,
  pct,
  color,
}: {
  label: string;
  value: number;
  pct: number;
  color: string;
}) {
  return (
    <div className="mb-3">
      <div className="mb-1 flex items-center justify-between text-[13px]">
        <span className="text-[#344054]">{label}</span>
        <span className="font-medium text-[#101828]">
          {value.toLocaleString()} {pct < 100 ? <span className="text-[#667085]">{pct}%</span> : null}
        </span>
      </div>
      <div className="h-7 overflow-hidden rounded-md bg-[#F2F4F7]">
        <div className="h-full rounded-md" style={{ width: `${Math.max(18, pct)}%`, backgroundColor: color }} />
      </div>
    </div>
  );
}
