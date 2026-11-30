"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Copy, Download } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ChartContainer, ChartTooltip } from "@/components/ui/chart";
import { Bar, BarChart, XAxis } from "recharts";
import { Skeleton } from "@/components/ui/skeleton";
import { useRepLinksStore, type RepLinkRow } from "@/store/sales/useRepLinksStore";
import { SalesAvatar, StatusPill } from "./SalesPrimitives";
import { SalesTabNav } from "./SalesTabNav";
import { MOCK_REP_LINKS, MOCK_TEAM_NAMES } from "./salesView";

const FALLBACK_ACTIVITY = [
  { label: "4 Nov", value: 12 },
  { label: "6 Nov", value: 18 },
  { label: "8 Nov", value: 9 },
  { label: "10 Nov", value: 22 },
  { label: "12 Nov", value: 16 },
  { label: "14 Nov", value: 41 },
  { label: "17 Nov", value: 14 },
];

const FALLBACK_ATTRIBUTIONS = [
  { name: "Ngozi Ede", event: "Ordered", via: "Link", when: "11 min ago" },
  { name: "Sade Akin", event: "Signed up", via: "Link", when: "1 hr ago" },
  { name: "Halima Bello", event: "Installed", via: "Link", when: "2 hr ago" },
];

function ratio(part: number, whole: number): number {
  if (!whole) return 0;
  return Math.round((part / whole) * 100);
}

export function RepLinkDetailsView({ slug }: { slug: string }) {
  const router = useRouter();
  const {
    detail,
    detailLoading,
    fetchLink,
    fetchOptions,
    options,
    toggleLink,
    updateLink,
    saving,
  } = useRepLinksStore();
  const [toggling, setToggling] = useState(false);
  const [slugValue, setSlugValue] = useState("");
  const [teamId, setTeamId] = useState("");
  const [marketValue, setMarketValue] = useState("");

  useEffect(() => {
    void fetchLink(slug);
    void fetchOptions();
  }, [slug, fetchLink, fetchOptions]);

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

  useEffect(() => {
    setSlugValue(link.slug);
    setTeamId(link.teamId ? String(link.teamId) : "");
    setMarketValue(link.market === "-" ? "" : link.market);
  }, [link.id, link.slug, link.teamId, link.market]);
  const funnel = detail?.funnel ?? {
    clicks: link.clicks,
    installs: link.installs,
    signups: link.signups,
    firstOrders: link.firstOrders,
  };
  const activity = detail?.activity.length ? detail.activity : FALLBACK_ACTIVITY;
  const attributions = detail?.attributions.length
    ? detail.attributions
    : FALLBACK_ATTRIBUTIONS;
  const deactivated = link.status === "Deactivated";
  const href = link.href || `plenti.link/${link.slug}`;
  const clickToInstall = ratio(funnel.installs, funnel.clicks);
  const installToSignup = ratio(funnel.signups, funnel.installs);
  const signupToOrder = ratio(funnel.firstOrders, funnel.signups);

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

  const teamOptions = options.teams.length
    ? options.teams
    : MOCK_TEAM_NAMES.map((name, index) => ({ id: index + 1, name }));
  const marketOptions = options.markets.length
    ? options.markets
    : ["Mile 3 Market", "Wuse Market", "Kwari Market"];

  const handleSaveDetails = async () => {
    const nextSlug = slugValue.trim().toLowerCase().replace(/[^a-z0-9-]/g, "");
    if (!nextSlug) {
      toast.error("Enter a link name");
      return;
    }
    const ok = await updateLink(link.id, {
      slug: nextSlug,
      ...(teamId ? { sales_team_id: Number(teamId) } : {}),
      market_location: marketValue,
      is_active: !deactivated,
    });
    if (!ok) {
      toast.error("Could not update rep link");
      return;
    }
    toast.success("Rep link updated");
  };

  return (
    <div className="space-y-4">
      <SalesTabNav activeTab="links" memberCount={24} waitingCount={5} />
      <button
        type="button"
        onClick={() => router.push("/sales?tab=links")}
        className="inline-flex items-center gap-1 text-[13px] font-medium text-[#344054]"
      >
        <ArrowLeft className="size-4" />
        All rep links
      </button>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-[22px] font-semibold text-[#101828]">{link.name}</h1>
            <StatusPill label="Sales-rep" tone="neutral" />
          </div>
          <p className="text-[13px] text-[#667085]">
            plenti.link/{link.slug} · {link.team} team
          </p>
        </div>
        <Button
          className="h-9 rounded-lg bg-primary text-[13px] text-white hover:bg-primary/90"
          disabled={saving || toggling || detailLoading}
          onClick={() => void handleToggle()}
        >
          {deactivated ? "Reactivate" : "Deactivate"}
        </Button>
      </div>

      {deactivated ? (
        <div className="rounded-lg border border-[#FEF0C7] bg-[#FFFAEB] px-4 py-2.5 text-[13px] text-[#B54708]">
          This link is deactivated. Visitors see a “link is no longer active”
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
            <Mini title="Link clicks" value={String(funnel.clicks)} hint="Funnel" />
            <Mini
              title="App installs"
              value={String(funnel.installs)}
              hint={`${clickToInstall}% of clicks`}
            />
            <Mini
              title="Sign-ups"
              value={String(funnel.signups)}
              hint={`${installToSignup}% of installs`}
            />
            <Mini
              title="First orders"
              value={String(funnel.firstOrders)}
              hint={`${signupToOrder}% of sign-ups`}
            />
          </>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,0.85fr)]">
        <div className="space-y-4">
          <section className="rounded-xl border border-[#E4E6EB] bg-white p-4 sm:p-5">
            <h2 className="text-[15px] font-semibold text-[#101828]">Funnel</h2>
            <p className="mb-4 text-[12px] text-[#667085]">Clicks to first order</p>
            <Funnel label="Link clicks" value={funnel.clicks} width={100} color="#D1E9FF" />
            <Funnel
              label="App installs"
              value={funnel.installs}
              width={Math.max(18, clickToInstall)}
              color="#84ADFF"
              extra={`${clickToInstall}%`}
            />
            <Funnel
              label="Sign-ups"
              value={funnel.signups}
              width={Math.max(18, installToSignup)}
              color="#6172F3"
              extra={`${installToSignup}%`}
            />
            <Funnel
              label="First orders"
              value={funnel.firstOrders}
              width={Math.max(18, signupToOrder)}
              color="#3538CD"
              extra={`${signupToOrder}%`}
            />
          </section>
          <section className="rounded-xl border border-[#E4E6EB] bg-white p-4 sm:p-5">
            <h2 className="mb-1 text-[15px] font-semibold text-[#101828]">Activity by day</h2>
            <p className="mb-3 text-[12px] text-[#667085]">Installs and sign-ups</p>
            <ChartContainer config={{ value: { label: "Activity", color: "#3538CD" } }} className="aspect-auto h-[180px] w-full">
              <BarChart data={activity}>
                <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: "#98A2B3", fontSize: 11 }} />
                <ChartTooltip />
                <Bar dataKey="value" fill="#3538CD" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ChartContainer>
          </section>
          <section className="rounded-xl border border-[#E4E6EB] bg-white p-4 sm:p-5">
            <h2 className="mb-3 text-[15px] font-semibold text-[#101828]">Recent attributions</h2>
            <p className="mb-3 text-[12px] text-[#667085]">Latest customers credited to this link</p>
            <div className="space-y-3">
              {attributions.map((row) => (
                <div key={`${row.name}-${row.when}`} className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <SalesAvatar name={row.name} />
                    <div>
                      <p className="text-[13px] font-medium text-[#101828]">{row.name}</p>
                      <p className="text-[12px] text-[#667085]">
                        {row.event} · {row.via}
                      </p>
                    </div>
                  </div>
                  <p className="text-[12px] text-[#667085]">{row.when}</p>
                </div>
              ))}
            </div>
          </section>
        </div>

        <div className="space-y-4">
          <section className="rounded-xl border border-[#E4E6EB] bg-white p-4 sm:p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-[15px] font-semibold text-[#101828]">Download link</h2>
              <StatusPill label={link.status} tone={deactivated ? "neutral" : "success"} />
            </div>
            <div className="flex items-center justify-between rounded-lg border border-[#E4E6EB] px-3 py-2">
              <p className="text-[13px] text-[#101828]">plenti.link/{link.slug}</p>
              <button
                type="button"
                className="text-[12px] font-medium text-primary"
                onClick={() => {
                  void navigator.clipboard.writeText(href);
                  toast.success("Copied");
                }}
              >
                <Copy className="mr-1 inline size-3.5" />
                Copy
              </button>
            </div>
            <div className="mt-3 flex gap-3">
              <div className="flex size-24 items-center justify-center rounded-lg border border-[#E4E6EB] bg-[repeating-conic-gradient(#101828_0_25%,#fff_0_50%)] bg-size-[8px_8px]" />
              <div className="text-[12px] text-[#667085]">
                <p>
                  {deactivated
                    ? "Android, iPhone and desktop visitors now see the inactive page"
                    : "Android, iPhone and desktop visitors open the store listing"}
                </p>
                <Button variant="outline" className="mt-2 h-8 rounded-lg text-[12px]">
                  <Download className="size-3.5" />
                  Download QR
                </Button>
              </div>
            </div>
          </section>
          <section className="rounded-xl border border-[#E4E6EB] bg-white p-4 sm:p-5">
            <h2 className="mb-2 text-[15px] font-semibold text-[#101828]">Referral code</h2>
            <p className="text-[12px] text-[#667085]">Backup when the link does not carry over</p>
            <div className="mt-3 flex items-center justify-between rounded-lg border border-[#E4E6EB] px-3 py-2">
              <p className="text-[13px] font-medium text-[#101828]">{link.referralCode}</p>
              <button
                type="button"
                className="text-[12px] font-medium text-primary"
                onClick={() => {
                  void navigator.clipboard.writeText(link.referralCode);
                  toast.success("Copied");
                }}
              >
                Copy
              </button>
            </div>
          </section>
          <section className="rounded-xl border border-[#E4E6EB] bg-white p-4 sm:p-5 text-[13px]">
            <h2 className="mb-3 text-[15px] font-semibold text-[#101828]">Details</h2>
            <div className="space-y-3 border-b border-[#F2F4F7] pb-3">
              <div>
                <p className="mb-1.5 text-[12px] text-[#667085]">Link name</p>
                <Input
                  value={slugValue}
                  onChange={(e) => setSlugValue(e.target.value.toLowerCase())}
                  className="h-9 rounded-lg border-[#E4E6EB] text-[13px] shadow-none"
                />
              </div>
              <div>
                <p className="mb-1.5 text-[12px] text-[#667085]">Team</p>
                <Select value={teamId || undefined} onValueChange={setTeamId}>
                  <SelectTrigger className="h-9 w-full rounded-lg border-[#E4E6EB] text-[13px] shadow-none">
                    <SelectValue placeholder="Select team" />
                  </SelectTrigger>
                  <SelectContent>
                    {teamOptions.map((item) => (
                      <SelectItem key={item.id} value={String(item.id)}>
                        {item.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <p className="mb-1.5 text-[12px] text-[#667085]">Market</p>
                <Select value={marketValue || undefined} onValueChange={setMarketValue}>
                  <SelectTrigger className="h-9 w-full rounded-lg border-[#E4E6EB] text-[13px] shadow-none">
                    <SelectValue placeholder="Select market" />
                  </SelectTrigger>
                  <SelectContent>
                    {marketOptions.map((name) => (
                      <SelectItem key={name} value={name}>
                        {name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex justify-end">
                <Button
                  className="h-8 rounded-lg bg-primary text-[12px] text-white hover:bg-primary/90"
                  disabled={saving}
                  onClick={() => void handleSaveDetails()}
                >
                  {saving ? "Saving…" : "Save"}
                </Button>
              </div>
            </div>
            <Row label="Created" value={link.created} />
            <Row label="Last click" value={detail?.lastClick || "-"} />
            <Row
              label="Owner history"
              value={detail?.ownerHistory || `${link.name.split(" ")[0]} only`}
            />
          </section>
        </div>
      </div>
    </div>
  );
}

function Mini({ title, value, hint }: { title: string; value: string; hint: string }) {
  return (
    <div className="rounded-xl border border-[#E4E6EB] bg-white p-4">
      <p className="text-[12px] text-[#667085]">{title}</p>
      <p className="mt-2 text-[22px] font-semibold text-[#101828]">{value}</p>
      <p className="mt-1 text-[12px] text-[#667085]">{hint}</p>
    </div>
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
    <div className="mb-2">
      <div className="mb-1 flex justify-between text-[13px]">
        <span className="text-[#344054]">{label}</span>
        <span className="font-medium text-[#101828]">
          {value} {extra ? <span className="text-[#027A48]">{extra}</span> : null}
        </span>
      </div>
      <div className="h-6 overflow-hidden rounded-md bg-[#F2F4F7]">
        <div className="h-full rounded-md" style={{ width: `${width}%`, backgroundColor: color }} />
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between border-b border-[#F2F4F7] py-2 last:border-0">
      <span className="text-[#667085]">{label}</span>
      <span className="text-[#101828]">{value}</span>
    </div>
  );
}
