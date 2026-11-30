"use client";

import { useMemo, useState, type ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useTeamMembersStore } from "@/store/sales/useTeamMembersStore";
import type { TeamMemberDetailResponse } from "@/types/sales";
import { AssignTargetModal } from "./AssignTargetModal";
import { SalesAvatar, StatusPill, TargetBar } from "./SalesPrimitives";
import {
  MOCK_MEMBER_PROFILE,
  MOCK_MEMBER_WITHDRAWALS,
  MOCK_RECENT_ORDERS,
  MOCK_TARGET_HISTORY,
  formatNaira,
  formatNairaCompact,
  leaderNameOf,
  num,
  orderStatusTone,
  pickString,
  relativeTime,
  teamNameOf,
  withdrawalStatusLabel,
} from "./salesView";

type MemberDetail = TeamMemberDetailResponse["data"];

type RecentOrderRow = {
  id: string;
  customer: string;
  product: string;
  amount: number;
  commission: number;
  status: string;
};

type TargetHistoryRow = {
  month: string;
  achieved: number;
  target: number;
  pct: number;
};

type MemberWithdrawalRow = {
  when: string;
  amount: number;
  status: string;
};

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : {};
}

export default function TeamMemberDetailsView({
  member,
  memberDetail,
}: {
  member: { name: string; email: string; initial: string; status: string };
  memberDetail?: MemberDetail;
}) {
  const router = useRouter();
  const { clearMemberDetail } = useTeamMembersStore();
  const [assignOpen, setAssignOpen] = useState(false);

  const profile = asRecord(memberDetail?.profile ?? memberDetail?.user);
  const kpis = memberDetail?.kpis;
  const userId = num(profile.id, NaN);
  const name = pickString(profile.name, member.name) || "Sales rep";
  const email =
    pickString(profile.email, member.email) || MOCK_MEMBER_PROFILE.email;
  const phone = pickString(profile.phone) || MOCK_MEMBER_PROFILE.phone;
  const location =
    pickString(profile.address) || MOCK_MEMBER_PROFILE.location;
  const status = capitalizeStatus(
    pickString(profile.status, member.status) || "Active",
  );
  const role = pickString(profile.position) || "Sales rep";
  const teamName = profile.team
    ? `${teamNameOf(profile, MOCK_MEMBER_PROFILE.team)} team`
    : MOCK_MEMBER_PROFILE.team;
  const lead = profile.team
    ? leaderNameOf(profile.team, MOCK_MEMBER_PROFILE.lead)
    : MOCK_MEMBER_PROFILE.lead;
  const joined =
    pickString(profile.joined_label) || MOCK_MEMBER_PROFILE.joined;

  const targetMonth = pickString(kpis?.target?.month) || "November";
  const achieved = num(
    kpis?.target?.achieved_amount ?? memberDetail?.summary?.total_achieved,
    2_740_000,
  );
  const target = num(
    kpis?.target?.target_amount ?? memberDetail?.summary?.total_target,
    2_250_000,
  );
  const progress = num(
    kpis?.target?.achievement_pct ?? memberDetail?.summary?.achievement_pct,
    target ? Math.round((achieved / target) * 100) : 0,
  );
  const bonusUnlocked = Boolean(kpis?.target?.bonus_unlocked);
  const orders = num(
    kpis?.orders?.total ?? memberDetail?.user?.total_orders,
    46,
  );
  const ordersInProgress = num(kpis?.orders?.in_progress, 2);
  const customers = num(
    kpis?.customers_served?.total,
    MOCK_MEMBER_PROFILE.customersServed,
  );
  const newCustomers = num(kpis?.customers_served?.new_this_month, 11);
  const balance = num(
    kpis?.commission_balance?.balance ??
      memberDetail?.summary?.pending_withdrawals_amount,
    312_400,
  );
  const requested = num(
    kpis?.commission_balance?.requested_amount ??
      memberDetail?.summary?.pending_withdrawals_amount,
    250_000,
  );

  const recentOrders: RecentOrderRow[] = useMemo(() => {
    const rawOrders = memberDetail?.recent_orders;
    const items = Array.isArray(rawOrders?.items)
      ? rawOrders.items
      : Array.isArray(rawOrders)
        ? rawOrders
        : null;
    if (!items) return MOCK_RECENT_ORDERS;
    return items.map((raw, i): RecentOrderRow => {
      const item = asRecord(raw);
      const user = asRecord(item.user);
      return {
        id:
          pickString(item.order_number, item.reference, item.id) ||
          MOCK_RECENT_ORDERS[i]?.id ||
          `ORD-${i + 1}`,
        customer:
          pickString(item.customer_name, item.customer, user.name) ||
          "Customer",
        product:
          pickString(item.product, item.items_label, item.description) ||
          "Order",
        amount: num(item.amount ?? item.total, MOCK_RECENT_ORDERS[i]?.amount),
        commission: num(item.commission, MOCK_RECENT_ORDERS[i]?.commission ?? 0),
        status: pickString(item.status, item.display_status) || "Processing",
      };
    });
  }, [memberDetail]);

  const history: TargetHistoryRow[] = useMemo(() => {
    const rows = Array.isArray(memberDetail?.target_history)
      ? memberDetail.target_history
      : Array.isArray(memberDetail?.targets)
        ? memberDetail.targets
        : null;
    if (!rows) return MOCK_TARGET_HISTORY;
    return rows.slice(0, 4).map((raw): TargetHistoryRow => {
      const row = asRecord(raw);
      return {
        month: pickString(row.month, row.period) || "Month",
        achieved: num(row.achieved_amount),
        target: num(row.target_amount),
        pct: num(
          row.achievement_pct ?? row.progress_percentage,
          num(row.target_amount)
            ? Math.round(
                (num(row.achieved_amount) / num(row.target_amount)) * 100,
              )
            : 0,
        ),
      };
    });
  }, [memberDetail]);

  const withdrawalRows: MemberWithdrawalRow[] = useMemo(() => {
    const rows = Array.isArray(memberDetail?.withdrawals)
      ? memberDetail.withdrawals
      : null;
    if (!rows) return MOCK_MEMBER_WITHDRAWALS;
    return rows.slice(0, 3).map((raw): MemberWithdrawalRow => {
      const row = asRecord(raw);
      return {
        when:
          relativeTime(
            pickString(row.created_at, row.requested_at, row.paid_at) || null,
          ) || "Recently",
        amount: num(row.amount),
        status: withdrawalStatusLabel(
          pickString(row.status) || "Waiting",
        ),
      };
    });
  }, [memberDetail]);

  const recentTotal = num(
    memberDetail?.recent_orders?.total_count,
    recentOrders.length,
  );

  return (
    <div className="space-y-4">
      <button
        type="button"
        onClick={() => {
          clearMemberDetail();
          router.push("/sales?tab=team");
        }}
        className="inline-flex items-center gap-1 text-[13px] font-medium text-[#344054]"
      >
        <ArrowLeft className="size-4" />
        Team Members
      </button>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <SalesAvatar name={name} size="lg" />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-[22px] font-semibold text-[#101828]">{name}</h1>
              <StatusPill
                label={status}
                tone={status.toLowerCase() === "active" ? "success" : "neutral"}
              />
            </div>
            <p className="mt-1 text-[13px] text-[#667085]">
              {role} · {teamName} · led by {lead} · joined {joined}
            </p>
            <p className="mt-1 text-[13px] text-[#667085]">
              {phone} · {email} · {location}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            className="h-9 rounded-lg border-[#E4E6EB] text-[13px] text-[#344054]"
          >
            Message
          </Button>
          <Button
            className="h-9 rounded-lg bg-primary text-[13px] text-white hover:bg-primary/90"
            onClick={() => setAssignOpen(true)}
          >
            Change target
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title={`${targetMonth} target`}
          value={formatNairaCompact(achieved)}
          extra={
            <div className="mt-2">
              <TargetBar
                pct={progress}
                color={progress >= 100 ? "#12B76A" : undefined}
              />
              <p
                className={`mt-1 text-[12px] ${
                  bonusUnlocked || progress >= 100
                    ? "text-[#027A48]"
                    : "text-[#667085]"
                }`}
              >
                {progress}% of {formatNairaCompact(target)}
                {bonusUnlocked ? " · bonus unlocked" : ""}
              </p>
            </div>
          }
        />
        <StatCard
          title="Orders"
          value={String(orders)}
          hint={`${ordersInProgress} in progress`}
        />
        <StatCard
          title="Customers served"
          value={String(customers)}
          hint={`${newCustomers} new this month`}
        />
        <StatCard
          title="Commission balance"
          value={formatNaira(balance)}
          hint={`${formatNaira(requested)} requested`}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,0.9fr)]">
        <section className="rounded-xl border border-[#E4E6EB] bg-white p-4 sm:p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[15px] font-semibold text-[#101828]">Recent orders</h2>
            <button type="button" className="text-[13px] font-medium text-primary">
              All {recentTotal}
            </button>
          </div>
          {recentOrders.length === 0 ? (
            <p className="py-8 text-center text-[13px] text-[#667085]">
              No recent orders
            </p>
          ) : (
            <div className="space-y-3">
              {recentOrders.map((order) => {
                const tone = orderStatusTone(order.status);
                return (
                  <div
                    key={order.id}
                    className="flex items-start justify-between gap-3 border-b border-[#F2F4F7] pb-3 last:border-0 last:pb-0"
                  >
                    <div>
                      <p className="text-[13px] font-medium text-[#101828]">{order.id}</p>
                      <p className="text-[12px] text-[#667085]">
                        {order.customer} · {order.product}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[13px] font-medium text-[#101828]">
                        {formatNaira(order.amount)}
                      </p>
                      <p className="text-[12px] text-[#667085]">
                        {order.commission ? `+${formatNaira(order.commission)}` : ""}
                      </p>
                      <span
                        className="mt-1 inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium"
                        style={{ backgroundColor: tone.bg, color: tone.text }}
                      >
                        {order.status}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <div className="space-y-4">
          <section className="rounded-xl border border-[#E4E6EB] bg-white p-4 sm:p-5">
            <h2 className="mb-3 text-[15px] font-semibold text-[#101828]">Target history</h2>
            <div className="space-y-3">
              {history.map((row) => (
                <div key={row.month}>
                  <div className="mb-1 flex items-center justify-between text-[12px]">
                    <span className="text-[#344054]">{row.month}</span>
                    <span className={row.pct >= 100 ? "text-[#027A48]" : "text-[#667085]"}>
                      {formatNairaCompact(row.achieved)} of {formatNairaCompact(row.target)} · {row.pct}%
                    </span>
                  </div>
                  <TargetBar
                    pct={row.pct}
                    color={row.pct >= 100 ? "#12B76A" : undefined}
                  />
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-xl border border-[#E4E6EB] bg-white p-4 sm:p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-[15px] font-semibold text-[#101828]">Withdrawals</h2>
              <button
                type="button"
                className="text-[13px] font-medium text-primary"
                onClick={() => router.push("/sales?tab=withdrawal")}
              >
                Review request
              </button>
            </div>
            {withdrawalRows.length === 0 ? (
              <p className="py-4 text-center text-[13px] text-[#667085]">
                No withdrawals
              </p>
            ) : (
              <div className="space-y-3">
                {withdrawalRows.map((row) => (
                  <div
                    key={`${row.when}-${row.amount}-${row.status}`}
                    className="flex items-center justify-between"
                  >
                    <p className="text-[13px] text-[#667085]">{row.when}</p>
                    <div className="flex items-center gap-3">
                      <p className="text-[13px] font-medium text-[#101828]">
                        {formatNaira(row.amount)}
                      </p>
                      <StatusPill
                        label={row.status}
                        tone={row.status === "Paid" ? "success" : "warning"}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      <AssignTargetModal
        isOpen={assignOpen}
        onClose={() => setAssignOpen(false)}
        initialUserId={Number.isFinite(userId) ? userId : undefined}
      />
    </div>
  );
}

function capitalizeStatus(status: string) {
  if (!status) return "Active";
  return status.charAt(0).toUpperCase() + status.slice(1);
}

function StatCard({
  title,
  value,
  hint,
  extra,
}: {
  title: string;
  value: string;
  hint?: string;
  extra?: ReactNode;
}) {
  return (
    <div className="rounded-xl border border-[#E4E6EB] bg-white p-4">
      <p className="text-[13px] text-[#667085]">{title}</p>
      <p className="mt-2 text-[24px] font-semibold text-[#101828]">{value}</p>
      {hint ? <p className="mt-1 text-[12px] text-[#667085]">{hint}</p> : null}
      {extra}
    </div>
  );
}
