"use client";

import * as React from "react";
import { Skeleton } from "@/components/ui/skeleton";
import {
  integrationTopUpUrl,
  useIntegrationSettingsStore,
  type IntegrationCard,
  type IntegrationStatus,
} from "@/store/useIntegrationSettingsStore";
import { IntegrationCardModal } from "./IntegrationCardModal";
import { cn } from "@/lib/utils";

const AVATARS: Record<string, { initials: string; bg: string; text: string }> = {
  paystack: { initials: "PS", bg: "#EEF4FF", text: "#2E5CDB" },
  monnify: { initials: "MF", bg: "#F4F3FF", text: "#5925DC" },
  termii: { initials: "TM", bg: "#F0F9FF", text: "#0BA5EC" },
  google_maps: { initials: "GM", bg: "#ECFDF3", text: "#027A48" },
  firebase: { initials: "FB", bg: "#FFF6ED", text: "#DC6803" },
  email: { initials: "EM", bg: "#FEF3F2", text: "#D92D20" },
};

export default function IntegrationSettings() {
  const { cards, loading, fetchOverview } = useIntegrationSettingsStore();
  const [active, setActive] = React.useState<IntegrationCard | null>(null);

  React.useEffect(() => {
    void fetchOverview();
  }, [fetchOverview]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-[24px] leading-8 font-semibold tracking-tight text-[#101828]">
          Integration Setting
        </h1>
        <p className="mt-1 text-sm text-[#667085]">
          Payments, SMS, maps and other services Plenti connects to
        </p>
      </div>

      {loading && cards.length === 0 ? (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-40 rounded-xl" />
          ))}
        </div>
      ) : cards.length === 0 ? (
        <p className="rounded-xl border border-[#E4E6EB] bg-white p-10 text-center text-sm text-[#667085]">
          No integrations found
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {cards.map((card) => (
            <IntegrationTile
              key={card.key}
              card={card}
              onAction={() => setActive(card)}
            />
          ))}
        </div>
      )}

      <IntegrationCardModal card={active} onClose={() => setActive(null)} />
    </div>
  );
}

function IntegrationTile({
  card,
  onAction,
}: {
  card: IntegrationCard;
  onAction: () => void;
}) {
  const avatar = AVATARS[card.key] ?? {
    initials: initialsOf(card.name),
    bg: "#F2F4F7",
    text: "#344054",
  };
  return (
    <article className="flex min-h-[168px] flex-col rounded-xl border border-[#E4E6EB] bg-white p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span
            className="flex size-10 shrink-0 items-center justify-center rounded-lg text-[12px] font-semibold"
            style={{ backgroundColor: avatar.bg, color: avatar.text }}
          >
            {avatar.initials}
          </span>
          <div className="min-w-0">
            <h2 className="text-[15px] font-semibold text-[#101828]">
              {card.name}
            </h2>
            <p className="text-[12px] text-[#667085]">{card.category}</p>
          </div>
        </div>
        <StatusPill status={card.status} />
      </div>
      <p className="mt-3 line-clamp-2 text-[13px] text-[#344054]">
        {card.description}
      </p>
      <div className="mt-auto flex items-end justify-between gap-3 pt-4">
        <p className="min-w-0 text-[12px] text-[#667085]">{card.summary}</p>
        <div className="flex shrink-0 items-center gap-3">
          {integrationTopUpUrl(card.details) ? (
            <a
              href={integrationTopUpUrl(card.details)}
              target="_blank"
              rel="noreferrer"
              className="text-[13px] font-medium text-primary"
            >
              Top up
            </a>
          ) : null}
          <button
            type="button"
            className="text-[13px] font-medium text-primary"
            onClick={onAction}
          >
            {card.editable ? "Settings" : "View"}
          </button>
        </div>
      </div>
    </article>
  );
}

function StatusPill({ status }: { status: IntegrationStatus }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[12px] font-medium",
        status === "connected" && "bg-[#ECFDF3] text-[#027A48]",
        status === "not_connected" && "bg-[#F2F4F7] text-[#667085]",
        status === "needs_attention" && "bg-[#FFFAEB] text-[#B54708]",
      )}
    >
      {status === "connected"
        ? "Connected"
        : status === "needs_attention"
          ? "Needs attention"
          : "Not connected"}
    </span>
  );
}

function initialsOf(name: string) {
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map((part) => part[0]?.toUpperCase() ?? "").join("") || "IN";
}
