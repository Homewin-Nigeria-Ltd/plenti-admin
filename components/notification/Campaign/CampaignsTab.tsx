"use client";

import * as React from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { useNotificationsStore } from "@/store/useNotificationsStore";
import { ChannelPills, StatusDotPill } from "../ChannelPills";
import {
  campaignChannels,
  formatCampaignWhen,
  formatNaira,
  statusTone,
} from "../notificationView";

function KpiCard({
  label,
  value,
  sub,
  loading,
}: {
  label: string;
  value: string;
  sub?: string;
  loading?: boolean;
}) {
  return (
    <div className="rounded-2xl border border-[#E4E6EB] bg-white p-5">
      <p className="text-[13px] text-[#667085]">{label}</p>
      {loading ? (
        <>
          <Skeleton className="mt-3 h-8 w-20" />
          <Skeleton className="mt-2 h-3.5 w-28" />
        </>
      ) : (
        <>
          <p className="mt-2 text-[28px] font-semibold leading-9 text-[#101828]">
            {value}
          </p>
          {sub ? (
            <p className="mt-1 text-[12px] text-[#667085]">{sub}</p>
          ) : null}
        </>
      )}
    </div>
  );
}

function channelBreakdownLabel(
  byChannel?: Record<string, number>,
): string | undefined {
  if (!byChannel) return undefined;
  const parts = Object.entries(byChannel)
    .filter(([, value]) => typeof value === "number")
    .map(([channel, value]) => `${channel} ${Math.round(value)}%`);
  return parts.length ? parts.join(", ") : undefined;
}

export function CampaignsTab() {
  const campaigns = useNotificationsStore((s) => s.campaigns);
  const campaignKpis = useNotificationsStore((s) => s.campaignKpis);
  const getCampaigns = useNotificationsStore((s) => s.getCampaigns);
  const [loading, setLoading] = React.useState(campaigns === null);

  React.useEffect(() => {
    void (async () => {
      setLoading(true);
      await getCampaigns();
      setLoading(false);
    })();
  }, [getCampaigns]);

  const rows = campaigns ?? [];
  const sent = campaignKpis?.sent_this_month;
  const delivered = campaignKpis?.delivered;
  const opened = campaignKpis?.opened_or_tapped;
  const orders = campaignKpis?.orders_from_campaigns;
  const monthLabel = `Sent in ${sent?.month || new Date().toLocaleString("en-US", { month: "long" })}`;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label={monthLabel}
          value={
            typeof sent?.messages_count === "number"
              ? sent.messages_count.toLocaleString()
              : "-"
          }
          sub={
            typeof sent?.campaigns_count === "number"
              ? `${sent.campaigns_count} campaign${sent.campaigns_count === 1 ? "" : "s"}`
              : undefined
          }
          loading={loading && !campaignKpis}
        />
        <KpiCard
          label="Delivered"
          value={
            typeof delivered?.rate_pct === "number"
              ? `${delivered.rate_pct.toFixed(1)}%`
              : "-"
          }
          sub={channelBreakdownLabel(delivered?.by_channel)}
          loading={loading && !campaignKpis}
        />
        <KpiCard
          label="Opened or tapped"
          value={
            typeof opened?.rate_pct === "number"
              ? `${opened.rate_pct.toFixed(1)}%`
              : "-"
          }
          sub={
            typeof opened?.pts_change === "number"
              ? `${opened.pts_change >= 0 ? "+" : ""}${opened.pts_change} pts${
                  opened.previous_month ? ` on ${opened.previous_month}` : ""
                }`
              : undefined
          }
          loading={loading && !campaignKpis}
        />
        <KpiCard
          label="Orders from campaigns"
          value={formatNaira(orders?.revenue)}
          sub={
            typeof orders?.window_days === "number"
              ? `Within ${orders.window_days} days of sending`
              : undefined
          }
          loading={loading && !campaignKpis}
        />
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#E4E6EB] bg-white">
        <div className="overflow-x-auto">
          <table className="min-w-full text-left">
            <thead>
              <tr className="border-b border-[#E4E6EB] text-[12px] font-medium text-[#667085]">
                <th className="px-4 py-3">Campaign</th>
                <th className="px-4 py-3">Audience</th>
                <th className="px-4 py-3">Channels</th>
                <th className="px-4 py-3">When</th>
                <th className="px-4 py-3">Delivered</th>
                <th className="px-4 py-3">Opened</th>
                <th className="px-4 py-3">Orders</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {loading && rows.length === 0
                ? Array.from({ length: 5 }).map((_, i) => (
                    <tr key={i} className="border-b border-[#F2F4F7]">
                      <td colSpan={8} className="px-4 py-3">
                        <Skeleton className="h-10 w-full" />
                      </td>
                    </tr>
                  ))
                : rows.map((campaign) => {
                    const audienceLabel =
                      campaign.audience?.label ||
                      campaign.audience_label ||
                      campaign.audience?.target_audience ||
                      campaign.target_audience ||
                      "-";
                    const recipients =
                      campaign.audience?.recipients_count ??
                      campaign.recipients_count;
                    const deliveredPct =
                      campaign.delivered_pct ?? campaign.delivery_rate;
                    const openedPct = campaign.opened_pct ?? campaign.open_rate;
                    const ordersValue =
                      campaign.orders_revenue ?? campaign.orders_attributed;

                    return (
                      <tr
                        key={campaign.id}
                        className="border-b border-[#F2F4F7] text-[13px] last:border-0 hover:bg-[#F9FAFB]"
                      >
                        <td className="px-4 py-3 font-medium text-[#101828]">
                          {campaign.name}
                        </td>
                        <td className="px-4 py-3 text-[#475467]">
                          <p>{audienceLabel}</p>
                          {typeof recipients === "number" ? (
                            <p className="text-[12px] text-[#98A2B3]">
                              {recipients.toLocaleString()} people
                            </p>
                          ) : null}
                        </td>
                        <td className="px-4 py-3">
                          <ChannelPills channels={campaignChannels(campaign)} />
                        </td>
                        <td className="px-4 py-3 text-[#475467]">
                          {formatCampaignWhen(campaign)}
                        </td>
                        <td className="px-4 py-3 text-[#101828]">
                          {typeof deliveredPct === "number"
                            ? `${Math.round(deliveredPct)}%`
                            : "-"}
                        </td>
                        <td className="px-4 py-3 text-[#101828]">
                          {typeof openedPct === "number"
                            ? `${Math.round(openedPct)}%`
                            : "-"}
                        </td>
                        <td className="px-4 py-3 text-[#101828]">
                          {formatNaira(ordersValue)}
                        </td>
                        <td className="px-4 py-3">
                          <StatusDotPill
                            label={campaign.status || "Draft"}
                            tone={statusTone(campaign.status || "draft")}
                          />
                        </td>
                      </tr>
                    );
                  })}
              {!loading && rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-4 py-10 text-center text-[13px] text-[#667085]"
                  >
                    No campaigns yet
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
