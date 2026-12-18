"use client";

import * as React from "react";
import { AlertCircle, ArrowLeft, Ban, LifeBuoy, MapPin, Wallet, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useUserStore } from "@/store/useUserStore";
import type { CustomerProfile } from "@/types/UserTypes";
import { statusMeta, userAvatarTone, userInitials } from "./userView";

type ViewUserProps = {
  profile: CustomerProfile;
};

type Tone = "success" | "warning" | "danger" | "neutral" | "info";

const TONE_CLASS: Record<Tone, string> = {
  success: "bg-[#ECFDF3] text-[#027A48]",
  warning: "bg-[#FFFAEB] text-[#B54708]",
  danger: "bg-[#FEF3F2] text-[#B42318]",
  info: "bg-[#EEF4FF] text-[#2E5CDB]",
  neutral: "bg-[#F2F4F7] text-[#344054]",
};

function toneFor(status: string, label: string): Tone {
  const raw = `${status} ${label}`.toLowerCase();
  if (/(deliver|complete|paid|approved|resolved|closed|active)/.test(raw)) return "success";
  if (/(cancel|reject|block|overdue|fail|refund)/.test(raw)) return "danger";
  if (/(pending|open|await|process|transit|ship|review)/.test(raw)) return "warning";
  return "neutral";
}

function Pill({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex rounded-md px-2 py-0.5 text-[12px] font-medium whitespace-nowrap",
        TONE_CLASS[tone],
      )}
    >
      {children}
    </span>
  );
}

function Card({
  title,
  children,
  aside,
}: {
  title: string;
  children: React.ReactNode;
  aside?: React.ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-xl border border-[#E4E6EB] bg-white">
      <div className="flex items-center justify-between border-b border-[#F2F4F7] px-4 py-3">
        <h2 className="text-[14px] font-semibold text-[#101828]">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

export default function ViewUser({ profile }: ViewUserProps) {
  const router = useRouter();
  const { updateUserStatus, actingUser } = useUserStore();
  const [actionError, setActionError] = React.useState<string | null>(null);
  const { user, kpis, orders, addresses, pay_later: payLater } = profile;
  const tone = userAvatarTone(user.name);
  const status = statusMeta(user.status, user.status_badge);
  const blocked = user.status.toLowerCase().includes("block");

  const handleBlock = async () => {
    const next = blocked ? "active" : "blocked";
    const ok = window.confirm(
      blocked ? `Unblock ${user.name}?` : `Block ${user.name}? They will not be able to place orders.`,
    );
    if (!ok) return;
    setActionError(null);
    try {
      await updateUserStatus(user.id, next);
      toast.success(blocked ? "Customer unblocked" : "Customer blocked");
    } catch (error) {
      const message =
        error instanceof Error && error.message.trim()
          ? error.message
          : "Failed to update customer";
      setActionError(message);
      toast.error(message);
    }
  };

  const notAvailable = (label: string) => toast.info(`${label} is not available yet`);

  const kpiCards = [
    { label: "Orders", value: String(kpis.orders.count), sub: kpis.orders.subtitle },
    { label: "Spent", value: kpis.spent.total_formatted, sub: kpis.spent.subtitle },
    { label: "Wallet", value: kpis.wallet.balance_formatted, sub: kpis.wallet.subtitle },
    { label: "Refunds", value: String(kpis.refunds.count), sub: kpis.refunds.subtitle },
  ];

  return (
    <div className="min-w-0 space-y-5">
      <button
        type="button"
        onClick={() => router.push("/user")}
        className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#667085] hover:text-[#101828]"
      >
        <ArrowLeft className="size-4" />
        Back to customers
      </button>

      {actionError ? (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 rounded-xl border border-[#FECDCA] bg-[#FEF3F2] px-4 py-3 text-[13px] text-[#B42318]"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <p>{actionError}</p>
          </div>
          <button
            type="button"
            onClick={() => setActionError(null)}
            aria-label="Dismiss error"
            className="text-[#B42318]/70 hover:text-[#B42318]"
          >
            <X className="size-4" />
          </button>
        </div>
      ) : null}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-center gap-4">
          {user.avatar_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={user.avatar_url}
              alt={user.name}
              className="size-14 shrink-0 rounded-full object-cover"
            />
          ) : (
            <span
              className="inline-flex size-14 shrink-0 items-center justify-center rounded-full text-[18px] font-semibold"
              style={{ backgroundColor: tone.bg, color: tone.text }}
            >
              {userInitials(user.name)}
            </span>
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-[22px] font-semibold text-[#101828]">{user.name}</h1>
              <Pill tone={status.tone}>{status.label}</Pill>
            </div>
            <p className="mt-0.5 text-[13px] text-[#667085]">
              {profile.header_subtitle || user.email || "-"}
            </p>
            <p className="text-[12px] text-[#98A2B3]">
              {[user.email, user.phone].filter(Boolean).join(" · ") || "-"}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            className="h-10 rounded-lg border-[#E4E6EB]"
            onClick={() => router.push("/customer")}
          >
            <LifeBuoy className="size-4" />
            New ticket
          </Button>
          <Button
            type="button"
            variant="outline"
            className="h-10 rounded-lg border-[#E4E6EB]"
            onClick={() => notAvailable("Adjust wallet")}
          >
            <Wallet className="size-4" />
            Adjust wallet
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={actingUser}
            className="h-10 rounded-lg border-[#FDA29B] text-[#B42318] hover:bg-[#FEF3F2]"
            onClick={handleBlock}
          >
            <Ban className="size-4" />
            {blocked ? "Unblock" : "Block"}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {kpiCards.map((card) => (
          <div key={card.label} className="rounded-xl border border-[#E4E6EB] bg-white p-4">
            <p className="text-[12px] text-[#667085]">{card.label}</p>
            <p className="mt-1 text-[22px] font-semibold text-[#101828]">{card.value}</p>
            <p className="mt-0.5 text-[12px] text-[#98A2B3]">{card.sub}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Card title="Orders">
          {orders.length === 0 ? (
            <p className="p-8 text-center text-[13px] text-[#667085]">No orders yet</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-left">
                <thead>
                  <tr className="border-b border-[#F2F4F7] text-[12px] font-medium text-[#667085]">
                    <th className="px-4 py-2.5">Order</th>
                    <th className="px-4 py-2.5">Items</th>
                    <th className="px-4 py-2.5">Total</th>
                    <th className="px-4 py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((order) => (
                    <tr
                      key={order.id}
                      className="cursor-pointer border-b border-[#F2F4F7] last:border-0 hover:bg-[#F9FAFB]"
                      onClick={() => router.push(`/order/${order.id}`)}
                    >
                      <td className="px-4 py-3 text-[13px] font-medium text-[#101828]">
                        {order.order_number}
                      </td>
                      <td className="px-4 py-3 text-[13px] text-[#344054]">
                        {order.items_summary}
                      </td>
                      <td className="px-4 py-3 text-[13px] font-medium text-[#101828]">
                        {order.total_formatted}
                      </td>
                      <td className="px-4 py-3">
                        <Pill tone={toneFor(order.status, order.status_label)}>
                          {order.status_label}
                        </Pill>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <div className="space-y-5">
          <Card title="Addresses">
            {addresses.length === 0 ? (
              <p className="p-6 text-center text-[13px] text-[#667085]">No saved addresses</p>
            ) : (
              <ul className="divide-y divide-[#F2F4F7]">
                {addresses.map((address) => (
                  <li key={address.id} className="flex items-start gap-3 px-4 py-3">
                    <MapPin className="mt-0.5 size-4 shrink-0 text-[#98A2B3]" />
                    <div className="min-w-0">
                      <p className="flex items-center gap-2 text-[13px] font-medium text-[#101828]">
                        {address.label}
                        {address.is_default ? <Pill tone="info">Default</Pill> : null}
                      </p>
                      <p className="text-[12px] text-[#667085]">{address.formatted_address}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card
            title="Pay later"
            aside={
              payLater ? (
                <Pill tone={toneFor(payLater.status, payLater.status_label)}>
                  {payLater.status_label}
                </Pill>
              ) : null
            }
          >
            {payLater ? (
              <dl className="space-y-2 px-4 py-3 text-[13px]">
                <Row label="Limit" value={payLater.limit_formatted} />
                <Row label="In use" value={payLater.in_use_formatted} />
                <Row label="Agreement" value={payLater.active_agreement_reference || "-"} />
                <Row label="Next payment" value={payLater.next_payment_label || "-"} />
                <Row label="History" value={payLater.paid_on_time_label || "-"} />
              </dl>
            ) : (
              <p className="p-6 text-center text-[13px] text-[#667085]">
                Not enrolled in pay later
              </p>
            )}
          </Card>

          <Card title="Support tickets">
            {profile.support_tickets.length === 0 ? (
              <p className="p-6 text-center text-[13px] text-[#667085]">No tickets</p>
            ) : (
              <ul className="divide-y divide-[#F2F4F7]">
                {profile.support_tickets.map((ticket) => (
                  <li
                    key={ticket.id}
                    className="flex items-center justify-between gap-3 px-4 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-medium text-[#101828]">
                        {ticket.subject}
                      </p>
                      <p className="text-[12px] text-[#98A2B3]">{ticket.ticket_number}</p>
                    </div>
                    <Pill tone={toneFor(ticket.status, ticket.status_label)}>
                      {ticket.status_label}
                    </Pill>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-[#667085]">{label}</dt>
      <dd className="text-right font-medium text-[#101828]">{value}</dd>
    </div>
  );
}
