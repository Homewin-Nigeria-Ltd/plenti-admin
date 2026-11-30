"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Copy, Download } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ChartContainer, ChartTooltip } from "@/components/ui/chart";
import { Bar, BarChart, XAxis } from "recharts";
import { SalesAvatar, StatusPill } from "./SalesPrimitives";
import { SalesTabNav } from "./SalesTabNav";
import { MOCK_REP_LINKS, type MockRepLink } from "./salesView";

const ACTIVITY = [
  { label: "4 Nov", value: 12 },
  { label: "6 Nov", value: 18 },
  { label: "8 Nov", value: 9 },
  { label: "10 Nov", value: 22 },
  { label: "12 Nov", value: 16 },
  { label: "14 Nov", value: 41 },
  { label: "17 Nov", value: 14 },
];

const ATTRIBUTIONS = [
  { initials: "NE", name: "Ngozi Ede", event: "Ordered", via: "Link", when: "11 min ago" },
  { initials: "SA", name: "Sade Akin", event: "Signed up", via: "Link", when: "1 hr ago" },
  { initials: "HB", name: "Halima Bello", event: "Installed", via: "Link", when: "2 hr ago" },
];

export function RepLinkDetailsView({ slug }: { slug: string }) {
  const router = useRouter();
  const link = useMemo<MockRepLink>(
    () => MOCK_REP_LINKS.find((item) => item.slug === slug) ?? { ...MOCK_REP_LINKS[0], slug, status: "Deactivated" },
    [slug],
  );
  const deactivated = link.status === "Deactivated";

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
        <Button className="h-9 rounded-lg bg-primary text-[13px] text-white hover:bg-primary/90">
          Reactivate
        </Button>
      </div>

      {deactivated ? (
        <div className="rounded-lg border border-[#FEF0C7] bg-[#FFFAEB] px-4 py-2.5 text-[13px] text-[#B54708]">
          This link was deactivated on 12 Nov. Visitors see a “link is no longer active”
          page. All {link.clicks} clicks, {link.installs} installs and {link.signups}{" "}
          sign-ups stay with {link.name.split(" ")[0]}.
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Mini title="Link clicks" value={String(link.clicks)} hint="1 to 17 Nov" />
        <Mini title="App installs" value={String(link.installs)} hint="64% of clicks" />
        <Mini title="Sign-ups" value={String(link.signups)} hint="80% of installs" />
        <Mini title="First orders" value={String(link.firstOrders)} hint="56% of sign-ups" />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,0.85fr)]">
        <div className="space-y-4">
          <section className="rounded-xl border border-[#E4E6EB] bg-white p-4 sm:p-5">
            <h2 className="text-[15px] font-semibold text-[#101828]">Funnel</h2>
            <p className="mb-4 text-[12px] text-[#667085]">Clicks to first order · 1 to 17 Nov</p>
            <Funnel label="Link clicks" value={link.clicks} width={100} color="#D1E9FF" />
            <Funnel label="App installs" value={link.installs} width={64} color="#84ADFF" extra="64%" />
            <Funnel label="Sign-ups" value={link.signups} width={52} color="#6172F3" extra="80%" />
            <Funnel label="First orders" value={link.firstOrders} width={36} color="#3538CD" extra="56%" />
          </section>
          <section className="rounded-xl border border-[#E4E6EB] bg-white p-4 sm:p-5">
            <h2 className="mb-1 text-[15px] font-semibold text-[#101828]">Activity by day</h2>
            <p className="mb-3 text-[12px] text-[#667085]">Installs and sign-ups</p>
            <ChartContainer config={{ value: { label: "Activity", color: "#3538CD" } }} className="aspect-auto h-[180px] w-full">
              <BarChart data={ACTIVITY}>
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
              {ATTRIBUTIONS.map((row) => (
                <div key={row.name} className="flex items-center justify-between">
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
                  void navigator.clipboard.writeText(`plenti.link/${link.slug}`);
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
                <p>Android, iPhone and desktop visitors now see the inactive page</p>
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
            <p className="mt-2 text-[12px] text-[#667085]">Typed at sign up by 12 customers this month</p>
          </section>
          <section className="rounded-xl border border-[#E4E6EB] bg-white p-4 sm:p-5 text-[13px]">
            <h2 className="mb-3 text-[15px] font-semibold text-[#101828]">Details</h2>
            <Row label="Team" value={link.team} />
            <Row label="Market" value={link.market} />
            <Row label="Created" value={link.created} />
            <Row label="Last click" value="12 Nov, 4:10 pm" />
            <Row label="Owner history" value={`${link.name.split(" ")[0]} only`} />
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
