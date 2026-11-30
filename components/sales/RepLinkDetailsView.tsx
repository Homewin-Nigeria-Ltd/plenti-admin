"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Copy, Download } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ChartContainer, ChartTooltip } from "@/components/ui/chart";
import { Bar, BarChart, Cell, XAxis } from "recharts";
import { Skeleton } from "@/components/ui/skeleton";
import { useRepLinksStore, type RepLinkRow } from "@/store/sales/useRepLinksStore";
import { useTeamMembersStore } from "@/store/sales/useTeamMembersStore";
import { useWithdrawalsStore } from "@/store/sales/useWithdrawalsStore";
import { useSalesStore } from "@/store/sales/useSalesStore";
import { SalesAvatar, StatusPill } from "./SalesPrimitives";
import { SalesTabNav } from "./SalesTabNav";
import { MOCK_REP_LINKS, num } from "./salesView";

const FALLBACK_ACTIVITY = [
  { label: "4 Nov", value: 12, peak: false },
  { label: "6 Nov", value: 18, peak: false },
  { label: "8 Nov", value: 9, peak: false },
  { label: "10 Nov", value: 22, peak: false },
  { label: "12 Nov", value: 16, peak: false },
  { label: "14 Nov", value: 41, peak: true },
  { label: "17 Nov", value: 14, peak: false },
];

const FALLBACK_ATTRIBUTIONS = [
  { name: "Ngozi Eze", event: "Ordered", via: "Link", when: "12 min ago" },
  { name: "Samuel Ade", event: "Signed up", via: "Link", when: "1 hr ago" },
  { name: "Halima Bello", event: "Installed", via: "Link", when: "2 hr ago" },
  { name: "Peter Ojo", event: "Signed up", via: "Referral code", when: "3 hr ago" },
  { name: "Mercy Udo", event: "Ordered", via: "Link", when: "5 hr ago" },
];

const FUNNEL_COLORS = ["#C7D7FE", "#84ADFF", "#6172F3", "#3538CD"];

function ratio(part: number, whole: number): number {
  if (!whole) return 0;
  return Math.round((part / whole) * 100);
}

export function RepLinkDetailsView({ slug }: { slug: string }) {
  const router = useRouter();
  const { detail, detailLoading, fetchLink, toggleLink, saving } =
    useRepLinksStore();
  const { pagination, fetchTeamMembers } = useTeamMembersStore();
  const { overview, fetchSalesOverview } = useSalesStore();
  const { summary: withdrawalsSummary, fetchWithdrawals } = useWithdrawalsStore();
  const [toggling, setToggling] = useState(false);
  const [reassignOpen, setReassignOpen] = useState(false);

  useEffect(() => {
    void fetchLink(slug);
    void fetchSalesOverview();
    void fetchTeamMembers(1, 10);
    void fetchWithdrawals({ page: 1, perPage: 10, forBadge: true });
  }, [slug, fetchLink, fetchSalesOverview, fetchTeamMembers, fetchWithdrawals]);

  const fallback = useMemo(
    () =>
      MOCK_REP_LINKS.find((item) => item.slug === slug || item.id === slug) ?? {
        ...MOCK_REP_LINKS[0],
        slug,
        id: slug,
      },
    [slug],
  );

  const link: RepLinkRow = detail?.link ?? {
    ...fallback,
    href: `plenti.link/${fallback.slug}`,
  };
  const funnel = detail?.funnel ?? {
    clicks: link.clicks,
    installs: link.installs,
    signups: link.signups,
    firstOrders: link.firstOrders,
    rangeLabel: "1 to 17 Nov",
    steps: [],
  };
  const activity = detail?.activity.length ? detail.activity : FALLBACK_ACTIVITY;
  const attributions = detail
    ? detail.attributions
    : FALLBACK_ATTRIBUTIONS;
  const deactivated = link.status === "Deactivated";
  const href = link.href || `plenti.link/${link.slug}`;
  const kpiHints = detail?.kpiHints ?? {
    clicks: funnel.rangeLabel || "Funnel",
    installs: `${ratio(funnel.installs, funnel.clicks)}% of clicks`,
    signups: `${ratio(funnel.signups, funnel.installs)}% of installs`,
    firstOrders: `${ratio(funnel.firstOrders, funnel.signups)}% of sign-ups`,
  };
  const funnelSteps =
    funnel.steps.length > 0
      ? funnel.steps
      : [
          { key: "clicks", label: "Link clicks", count: funnel.clicks, pct: null },
          { key: "installs", label: "App installs", count: funnel.installs, pct: ratio(funnel.installs, funnel.clicks) },
          { key: "sign_ups", label: "Sign-ups", count: funnel.signups, pct: ratio(funnel.signups, funnel.installs) },
          { key: "first_orders", label: "First orders", count: funnel.firstOrders, pct: ratio(funnel.firstOrders, funnel.signups) },
        ];
  const funnelMax = Math.max(...funnelSteps.map((step) => step.count), 0);
  const position = detail?.position || "Sales-rep";
  const teamLabel = link.team === "-" ? "-" : link.team;
  const rangeLabel = funnel.rangeLabel.replace(/^clicks to first order[·, ]*/i, "");
  const typedCount = detail?.referralTypedCount ?? 0;
  const memberCount =
    overview?.header?.reps_count != null
      ? num(overview.header.reps_count)
      : pagination?.total ?? 24;
  const waitingCount =
    overview?.header?.pending_withdrawals_count != null
      ? num(overview.header.pending_withdrawals_count)
      : withdrawalsSummary?.waiting_for_review?.count ?? 5;

  const handleToggle = async () => {
    setToggling(true);
    const ok = await toggleLink(link.id);
    setToggling(false);
    if (!ok) {
      toast.error(
        deactivated ? "Could not reactivate link" : "Could not deactivate link",
      );
      return;
    }
    toast.success(deactivated ? "Link reactivated" : "Link deactivated");
    await fetchLink(slug);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-[24px] font-semibold tracking-tight text-[#101828]">
            {link.name}
          </h1>
          <p className="mt-1 text-[13px] text-[#667085]">
            plenti.link/{link.slug} · {teamLabel} · {position}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            className="h-9 rounded-lg border-[#D0D5DD] bg-white px-3 text-[13px] font-medium text-[#344054]"
            onClick={() => setReassignOpen(true)}
          >
            Reassign
          </Button>
          <Button
            variant="outline"
            className="h-9 rounded-lg border-[#FDA29B] bg-white px-3 text-[13px] font-medium text-[#D92D20] hover:bg-[#FEF3F2]"
            disabled={saving || toggling || detailLoading}
            onClick={() => void handleToggle()}
          >
            {deactivated ? "Reactivate" : "Deactivate"}
          </Button>
        </div>
      </div>

      <SalesTabNav
        activeTab="links"
        memberCount={memberCount}
        waitingCount={waitingCount}
      />

      <button
        type="button"
        onClick={() => router.push("/sales?tab=links")}
        className="inline-flex items-center gap-1 text-[13px] font-medium text-primary"
      >
        <ArrowLeft className="size-4" />
        All rep links
      </button>

      {deactivated ? (
        <div className="rounded-lg border border-[#FEF0C7] bg-[#FFFAEB] px-4 py-2.5 text-[13px] text-[#B54708]">
          This link was deactivated{detail?.deactivatedAtLabel ? ` on ${detail.deactivatedAtLabel}` : ""}.
          Visitors see a “link is no longer active”
          page. All {funnel.clicks} clicks, {funnel.installs} installs and {funnel.signups}{" "}
          sign-ups stay with {link.name.split(" ")[0]}.
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {detailLoading && !detail ? (
          Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-24 w-full rounded-xl" />
          ))
        ) : (
          <>
            <Mini title="Link clicks" value={String(funnel.clicks)} hint={kpiHints.clicks} />
            <Mini title="App Installs" value={String(funnel.installs)} hint={kpiHints.installs} />
            <Mini title="Sign-ups" value={String(funnel.signups)} hint={kpiHints.signups} />
            <Mini title="First orders" value={String(funnel.firstOrders)} hint={kpiHints.firstOrders} />
          </>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,0.75fr)]">
        <div className="space-y-4">
          <section className="rounded-2xl border border-[#E4E6EB] bg-white p-4 sm:p-5">
            <h2 className="text-[15px] font-semibold text-[#101828]">Funnel</h2>
            <p className="mb-4 text-[12px] text-[#667085]">
              Clicks to first order{rangeLabel ? `, ${rangeLabel}` : ""}
            </p>
            <div className="space-y-3">
              {funnelSteps.map((step, index) => (
                <Funnel
                  key={step.key}
                  label={step.label}
                  value={step.count}
                  width={funnelMax ? (step.count / funnelMax) * 100 : 0}
                  color={FUNNEL_COLORS[index] ?? "#3538CD"}
                  extra={step.pct == null ? undefined : `${step.pct}%`}
                />
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-[#E4E6EB] bg-white p-4 sm:p-5">
            <h2 className="mb-1 text-[15px] font-semibold text-[#101828]">Activity by day</h2>
            <p className="mb-3 text-[12px] text-[#667085]">Installs and sign-ups</p>
            <ChartContainer config={{ value: { label: "Activity", color: "#3538CD" } }} className="aspect-auto h-[180px] w-full">
              <BarChart data={activity} barCategoryGap="28%">
                <XAxis
                  dataKey="label"
                  axisLine={false}
                  tickLine={false}
                  interval="preserveStartEnd"
                  tick={{ fill: "#98A2B3", fontSize: 11 }}
                />
                <ChartTooltip />
                <Bar dataKey="value" radius={[6, 6, 6, 6]} maxBarSize={28}>
                  {activity.map((entry, index) => (
                    <Cell
                      key={`${entry.label}-${index}`}
                      fill={entry.peak ? "#3538CD" : "#C7D7FE"}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ChartContainer>
          </section>

          <section className="rounded-2xl border border-[#E4E6EB] bg-white p-4 sm:p-5">
            <h2 className="text-[15px] font-semibold text-[#101828]">Recent attributions</h2>
            <p className="mb-3 text-[12px] text-[#667085]">Latest customers credited to this link</p>
            {attributions.length === 0 ? (
              <p className="py-4 text-[13px] text-[#667085]">No recent attributions</p>
            ) : (
              <div className="divide-y divide-[#F2F4F7]">
                {attributions.map((row) => (
                  <div
                    key={`${row.name}-${row.when}`}
                    className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <SalesAvatar name={row.name} />
                      <p className="truncate text-[13px] font-medium text-[#101828]">{row.name}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      <StatusPill label={eventLabel(row.event)} tone="success" />
                      <span className="hidden text-[13px] text-[#667085] sm:inline">
                        {row.via || "Link"}
                      </span>
                      <span className="w-16 text-right text-[12px] text-[#667085]">
                        {row.when}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        <div className="space-y-4">
          <section className="rounded-2xl border border-[#E4E6EB] bg-white p-4 sm:p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-[15px] font-semibold text-[#101828]">Download link</h2>
              <StatusPill
                label={deactivated ? "Deactivated" : "Active"}
                tone={deactivated ? "neutral" : "success"}
              />
            </div>
            <div className="flex items-center justify-between rounded-xl border border-[#E4E6EB] px-3 py-2">
              <p className="text-[13px] text-[#101828]">plenti.link/{link.slug}</p>
              <button
                type="button"
                className="inline-flex items-center gap-1 text-[12px] font-medium text-[#344054]"
                onClick={() => {
                  void navigator.clipboard.writeText(href);
                  toast.success("Copied");
                }}
              >
                <Copy className="size-3.5" />
                Copy
              </button>
            </div>
            <div className="mt-3 flex gap-3">
              <div className="flex size-[88px] shrink-0 items-center justify-center rounded-xl border border-[#E4E6EB] bg-[repeating-conic-gradient(#101828_0_25%,#fff_0_50%)] bg-size-[8px_8px]" />
              <div className="text-[12px] text-[#667085]">
                <p>
                  {deactivated
                    ? "Android, iPhone and desktop visitors now see the inactive page"
                    : "Android opens Google Play, iPhone opens the App Store, desktop opens the web page"}
                </p>
                <Button variant="outline" className="mt-2 h-8 rounded-lg border-[#E4E6EB] text-[12px] text-[#344054]">
                  <Download className="size-3.5" />
                  Download QR
                </Button>
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-[#E4E6EB] bg-white p-4 sm:p-5">
            <h2 className="text-[15px] font-semibold text-[#101828]">Referral code</h2>
            <p className="text-[12px] text-[#667085]">Backup when the link does not carry over</p>
            <div className="mt-3 flex items-center justify-between rounded-xl border border-[#E4E6EB] px-3 py-2">
              <p className="text-[13px] font-medium text-[#101828]">{link.referralCode}</p>
              <button
                type="button"
                className="inline-flex items-center gap-1 text-[12px] font-medium text-[#344054]"
                onClick={() => {
                  void navigator.clipboard.writeText(link.referralCode);
                  toast.success("Copied");
                }}
              >
                <Copy className="size-3.5" />
                Copy
              </button>
            </div>
            <p className="mt-2 text-[12px] text-[#667085]">
              Typed at sign up by {typedCount} customer{typedCount === 1 ? "" : "s"} this month
            </p>
          </section>

          <section className="rounded-2xl border border-[#E4E6EB] bg-white p-4 sm:p-5 text-[13px]">
            <h2 className="mb-3 text-[15px] font-semibold text-[#101828]">Details</h2>
            <Row label="Team" value={link.team || "-"} />
            <Row label="Market" value={link.market || "-"} />
            <Row label="Created" value={link.created || "-"} />
            <Row label="Last click" value={detail?.lastClick || "-"} />
            <Row
              label="Owner history"
              value={detail?.ownerHistory || `${link.name.split(" ")[0]} only`}
            />
          </section>
        </div>
      </div>

      <ReassignLinkModal
        link={reassignOpen ? link : null}
        onClose={() => setReassignOpen(false)}
        onDone={() => {
          setReassignOpen(false);
          void fetchLink(slug);
        }}
      />
    </div>
  );
}

function Mini({ title, value, hint }: { title: string; value: string; hint: string }) {
  return (
    <div className="rounded-2xl border border-[#E4E6EB] bg-white px-5 py-4">
      <p className="text-[13px] text-[#667085]">{title}</p>
      <p className="mt-1 text-[28px] font-semibold leading-8 tracking-tight text-[#101828]">
        {Number(value).toLocaleString()}
      </p>
      <p className="mt-1 text-[12px] text-[#667085]">{hint}</p>
    </div>
  );
}

function ReassignLinkModal({
  link,
  onClose,
  onDone,
}: {
  link: RepLinkRow | null;
  onClose: () => void;
  onDone: () => void;
}) {
  const { reassignLink, saving, options, fetchOptions } = useRepLinksStore();
  const { teamMembers, fetchTeamMembers } = useTeamMembersStore();
  const [owner, setOwner] = useState("");

  useEffect(() => {
    if (!link) return;
    setOwner("");
    void fetchOptions();
    void fetchTeamMembers(1, 100);
  }, [link, fetchOptions, fetchTeamMembers]);

  const candidates = useMemo(() => {
    const fromOptions = options.reps.map((rep) => ({
      id: String(rep.id),
      name: rep.name,
    }));
    const fromMembers = (Array.isArray(teamMembers) ? teamMembers : []).map(
      (member) => ({ id: String(member.id), name: member.name }),
    );
    const seen = new Set<string>();
    return [...fromOptions, ...fromMembers].filter((row) => {
      if (seen.has(row.id)) return false;
      if (link && (row.id === String(link.userId) || row.name === link.name)) {
        return false;
      }
      seen.add(row.id);
      return true;
    });
  }, [options.reps, teamMembers, link]);

  if (!link) return null;

  return (
    <Dialog open={!!link} onOpenChange={(open) => !open && onClose()}>
      <DialogContent showCloseButton={false} className="max-w-[460px] gap-0 rounded-2xl p-0">
        <div className="px-6 pt-5">
          <DialogTitle className="text-[18px] font-semibold text-[#101828]">
            Reassign link
          </DialogTitle>
          <p className="text-[13px] text-[#667085]">
            plenti.link/{link.slug} · {link.name} · {link.team}
          </p>
        </div>
        <div className="space-y-3 px-6 py-4">
          <p className="text-[13px] text-[#667085]">
            New installs and sign-ups are credited to the new owner. Past numbers stay
            with {link.name.split(" ")[0]}.
          </p>
          <Select value={owner} onValueChange={setOwner}>
            <SelectTrigger className="h-10 w-full rounded-lg border-[#E4E6EB] text-[13px] shadow-none">
              <SelectValue placeholder="Choose a sales rep" />
            </SelectTrigger>
            <SelectContent>
              {candidates.map((row) => (
                <SelectItem key={row.id} value={row.id}>
                  {row.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex justify-end gap-2 border-t border-[#E4E6EB] px-6 py-4">
          <Button variant="outline" className="h-10 rounded-lg text-[13px]" onClick={onClose}>
            Cancel
          </Button>
          <Button
            className="h-10 rounded-lg bg-primary text-[13px] text-white hover:bg-primary/90"
            disabled={saving || !owner}
            onClick={async () => {
              const ok = await reassignLink(link.id, Number(owner));
              if (!ok) {
                toast.error("Could not reassign link");
                return;
              }
              toast.success("Link reassigned");
              onDone();
            }}
          >
            {saving ? "Reassigning…" : "Reassign link"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Funnel({
  label,
  value,
  width,
  color,
  extra,
}: {
  label: string;
  value: number;
  width: number;
  color: string;
  extra?: string;
}) {
  return (
    <div className="grid grid-cols-[96px_minmax(0,1fr)_auto] items-center gap-3 text-[13px]">
      <span className="text-[#344054]">{label}</span>
      <div className="h-3.5 overflow-hidden rounded-full bg-[#F2F4F7]">
        <div
          className="h-full rounded-full"
          style={{ width: `${Math.max(0, Math.min(100, width))}%`, backgroundColor: color }}
        />
      </div>
      <span className="min-w-[72px] text-right font-medium text-[#101828]">
        {value.toLocaleString()}
        {extra ? <span className="ml-1.5 font-medium text-[#12B76A]">{extra}</span> : null}
      </span>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between py-2.5 first:pt-0 last:pb-0">
      <span className="text-[#667085]">{label}</span>
      <span className="font-medium text-[#101828]">{value}</span>
    </div>
  );
}

function eventLabel(event: string): string {
  const value = event.trim();
  if (!value) return "Signed up";
  const lower = value.toLowerCase();
  if (lower.includes("order")) return "Ordered";
  if (lower.includes("install")) return "Installed";
  if (lower.includes("sign")) return "Signed up";
  return value[0].toUpperCase() + value.slice(1);
}
