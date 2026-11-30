"use client";

import { useEffect, useMemo } from "react";
import { FileText, Target, ShoppingBag, Wallet } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useSalesStore } from "@/store/sales/useSalesStore";
import { cn } from "@/lib/utils";
import { DailySalesChart } from "./DailySalesChart";
import { SalesAvatar, TargetBar } from "./SalesPrimitives";
import {
  MOCK_DAILY_SALES,
  MOCK_OVERVIEW,
  MOCK_TEAM_TARGETS,
  currentMonthLabel,
  daysLeftInMonth,
  formatNairaCompact,
  leaderNameOf,
  num,
  paceFromApi,
  pickString,
  progressTone,
  teamPace,
  type TeamPace,
} from "./salesView";

function OverviewStatCard({
  title,
  icon: Icon,
  value,
  hint,
  hintClass,
  loading,
}: {
  title: string;
  icon: typeof FileText;
  value: string;
  hint: string;
  hintClass?: string;
  loading: boolean;
}) {
  return (
    <div className="rounded-xl border border-[#E4E6EB] bg-white p-4">
      <div className="flex items-start justify-between gap-3">
        <p className="text-[13px] text-[#667085]">{title}</p>
        <span className="inline-flex size-8 items-center justify-center rounded-lg border border-[#E4E6EB] text-[#98A2B3]">
          <Icon className="size-4" />
        </span>
      </div>
      <p className="mt-3 text-[26px] font-semibold leading-none tracking-tight text-[#101828]">
        {loading ? "-" : value}
      </p>
      <p className={cn("mt-2 text-[12px]", hintClass ?? "text-[#667085]")}>
        {loading ? "-" : hint}
      </p>
    </div>
  );
}

export default function OverviewTab() {
  const { overview, loading, fetchSalesOverview, trend, fetchSalesTrend } =
    useSalesStore();

  useEffect(() => {
    void fetchSalesOverview();
  }, [fetchSalesOverview]);

  useEffect(() => {
    if (!overview) return;
    if (overview.daily_sales?.days?.length) return;
    void fetchSalesTrend("day" as any);
  }, [overview, fetchSalesTrend]);

  const now = new Date();
  const dayOfMonth = now.getDate();
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();

  const soldByReps = overview?.sold_by_reps;
  const month =
    pickString(soldByReps?.month, overview?.team_targets?.month) ||
    currentMonthLabel().split(" ")[0];
  const prevMonth =
    pickString(soldByReps?.previous_month) || previousMonth();
  const daysLeft = overview?.team_targets
    ? num(overview.team_targets.days_left)
    : daysLeftInMonth();

  const sold = soldByReps ? num(soldByReps.amount) : MOCK_OVERVIEW.sold;
  const soldChange = soldByReps
    ? num(soldByReps.change_percent)
    : MOCK_OVERVIEW.soldChange;

  const teamSummary = overview?.team_targets_summary;
  const ordersByReps = overview?.orders_by_reps;
  const commissionOwed = overview?.commission_owed;

  const orders = ordersByReps ? num(ordersByReps.count) : MOCK_OVERVIEW.orders;
  const ordersShare = ordersByReps
    ? num(ordersByReps.share_percent)
    : MOCK_OVERVIEW.ordersShare;
  const commission = commissionOwed
    ? num(commissionOwed.amount)
    : MOCK_OVERVIEW.commissionOwed;
  const requested = commissionOwed
    ? num(commissionOwed.requested_amount)
    : MOCK_OVERVIEW.commissionRequested;

  const teamCards = useMemo(() => {
    const apiTeams = overview?.team_targets?.teams;
    if (Array.isArray(apiTeams) && apiTeams.length > 0) {
      return apiTeams.map((team, index) => {
        const mock = MOCK_TEAM_TARGETS[index] ?? MOCK_TEAM_TARGETS[0];
        const achieved = num(team.achieved_amount);
        const target = num(team.target_amount);
        const apiPace = paceFromApi(team.pace_status);
        const computed = teamPace(achieved, target, dayOfMonth, daysInMonth);
        return {
          id: team.id ?? mock.id,
          name: pickString(team.name) || mock.name,
          leader: leaderNameOf(team, mock.leader),
          reps: num(team.reps_count),
          achieved,
          target,
          pct: num(team.achievement_pct),
          pace: apiPace ?? computed.pace,
          delta: team.pace_delta != null ? num(team.pace_delta) : computed.delta,
        };
      });
    }

    return MOCK_TEAM_TARGETS;
  }, [overview, dayOfMonth, daysInMonth]);

  const teamPct = teamSummary
    ? num(teamSummary.achievement_pct)
    : MOCK_OVERVIEW.teamTargetPct;
  const teamTotals = teamSummary
    ? {
        achieved: num(teamSummary.achieved_amount),
        target: num(teamSummary.target_amount),
      }
    : { achieved: MOCK_OVERVIEW.teamAchieved, target: MOCK_OVERVIEW.teamTarget };

  const dailyData = useMemo(() => {
    const days = overview?.daily_sales?.days;
    if (Array.isArray(days) && days.length > 0) {
      return days.map((day) => ({
        label: pickString(day.label, day.date),
        value: num(day.amount),
        isToday: Boolean(day.is_today),
      }));
    }

    const apiPoints = Array.isArray(trend?.data) ? trend.data : [];
    if (apiPoints.length > 0) {
      return apiPoints.map((point: any, index: number) => ({
        label: pickString(point.label, point.month, String(index + 1)),
        value: num(point.value ?? point.amount ?? point.sales),
        isToday: index === apiPoints.length - 1,
      }));
    }

    const start = new Date();
    start.setDate(start.getDate() - 29);
    return Array.from({ length: 30 }, (_, i) => {
      const day = new Date(start);
      day.setDate(start.getDate() + i);
      return {
        label:
          i === 0
            ? day.toLocaleDateString("en-GB", { day: "numeric", month: "short" })
            : i === 29
              ? "Today"
              : String(i + 1),
        value: MOCK_DAILY_SALES[i],
        isToday: i === 29,
      };
    });
  }, [overview, trend]);

  const rangeLabel =
    pickString(overview?.daily_sales?.range_label) || "Last 30 days";
  const loadingCards = loading && !overview;
  const chartLoading = loadingCards && !trend;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <OverviewStatCard
          title={`Sold by reps - ${month}`}
          icon={FileText}
          value={formatNairaCompact(sold)}
          hint={`${soldChange >= 0 ? "+" : ""}${soldChange}% on ${prevMonth} at this point`}
          hintClass={soldChange >= 0 ? "text-[#027A48]" : "text-[#B42318]"}
          loading={loadingCards}
        />
        <OverviewStatCard
          title="Team targets"
          icon={Target}
          value={`${teamPct}%`}
          hint={`${formatNairaCompact(teamTotals.achieved)} of ${formatNairaCompact(teamTotals.target)}`}
          loading={loadingCards}
        />
        <OverviewStatCard
          title="Orders by reps"
          icon={ShoppingBag}
          value={orders.toLocaleString("en-NG")}
          hint={`${ordersShare}% of all orders`}
          loading={loadingCards}
        />
        <OverviewStatCard
          title="Commission owed"
          icon={Wallet}
          value={formatNairaCompact(commission)}
          hint={`${formatNairaCompact(requested)} requested`}
          hintClass="text-[#B54708]"
          loading={loadingCards}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <section className="rounded-xl border border-[#E4E6EB] bg-white p-4 sm:p-5">
          <div className="mb-4 flex items-start justify-between gap-3">
            <h2 className="text-[15px] font-semibold text-[#101828]">
              Team targets - {month}
            </h2>
            <p className="text-[12px] text-[#667085]">{daysLeft} days left</p>
          </div>
          <div className="space-y-5">
            {teamCards.map((team) => (
              <TeamTargetRow key={team.id} team={team} />
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-[#E4E6EB] bg-white p-4 sm:p-5">
          <div className="mb-2 flex items-start justify-between gap-3">
            <h2 className="text-[15px] font-semibold text-[#101828]">
              Daily sales by reps
            </h2>
            <p className="text-[12px] text-[#667085]">{rangeLabel}</p>
          </div>
          {chartLoading ? (
            <Skeleton className="h-[240px] w-full rounded-xl" />
          ) : (
            <DailySalesChart data={dailyData} />
          )}
        </section>
      </div>
    </div>
  );
}

function TeamTargetRow({
  team,
}: {
  team: {
    name: string;
    leader: string;
    reps: number;
    achieved: number;
    target: number;
    pct: number;
    pace: TeamPace;
    delta: number;
  };
}) {
  const paceLabel =
    team.pace === "ahead"
      ? `Ahead of pace by ${formatNairaCompact(Math.abs(team.delta))}`
      : team.pace === "behind"
        ? `Behind pace by ${formatNairaCompact(Math.abs(team.delta))}`
        : "On pace";
  const paceClass =
    team.pace === "ahead"
      ? "text-[#027A48]"
      : team.pace === "behind"
        ? "text-[#B54708]"
        : "text-[#667085]";

  return (
    <div>
      <div className="flex items-start gap-3">
        <SalesAvatar name={team.name} />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-[14px] font-semibold text-[#101828]">
                {team.name}
              </p>
              <p className="text-[12px] text-[#667085]">
                Led by {team.leader} · {team.reps} reps
              </p>
            </div>
            <div className="shrink-0 text-right">
              <p className="text-[14px] font-semibold text-[#101828]">{team.pct}%</p>
              <p className="text-[12px] text-[#667085]">
                {formatNairaCompact(team.achieved)} of {formatNairaCompact(team.target)}
              </p>
            </div>
          </div>
          <TargetBar
            pct={team.pct}
            color={progressTone(team.pct, team.pace)}
            className="mt-2"
          />
          <p className={cn("mt-1.5 text-[12px]", paceClass)}>{paceLabel}</p>
        </div>
      </div>
    </div>
  );
}

function previousMonth(date = new Date()) {
  const d = new Date(date.getFullYear(), date.getMonth() - 1, 1);
  return d.toLocaleDateString("en-GB", { month: "long" });
}
