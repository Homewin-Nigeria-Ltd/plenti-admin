"use client";

import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";

export const SALES_TABS = [
  { id: "overview", label: "Overview" },
  { id: "team", label: "Team Members" },
  { id: "leaderboard", label: "Leader Board" },
  { id: "withdrawal", label: "Withdrawal Requests" },
  { id: "affiliates", label: "Affiliates" },
  { id: "links", label: "Rep Links" },
  { id: "attribution", label: "Attribution" },
] as const;

export type SalesTabId = (typeof SALES_TABS)[number]["id"];

export function SalesTabNav({
  activeTab,
  memberCount,
  waitingCount,
  affiliateCount,
  onSelect,
}: {
  activeTab: SalesTabId;
  memberCount?: string | number | null;
  waitingCount?: string | number | null;
  affiliateCount?: string | number | null;
  onSelect?: (id: SalesTabId) => void;
}) {
  const router = useRouter();
  return (
    <nav className="w-full min-w-0 overflow-x-auto">
      <ul className="flex min-w-max gap-1 border-b border-[#EAECF0]">
        {SALES_TABS.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <li key={tab.id}>
              <button
                type="button"
                onClick={() => {
                  if (onSelect) {
                    onSelect(tab.id);
                    router.replace(`/sales?tab=${tab.id}`);
                    return;
                  }
                  router.push(`/sales?tab=${tab.id}`);
                }}
                className={cn(
                  "inline-flex items-center gap-1.5 border-b-2 px-3 py-2.5 text-[13px] font-medium whitespace-nowrap -mb-px",
                  active
                    ? "border-primary text-primary"
                    : "border-transparent text-[#667085] hover:text-[#101828]",
                )}
              >
                {tab.label}
                {tab.id === "team" && memberCount != null ? (
                  <span className="text-[13px] font-medium text-[#98A2B3]">
                    {memberCount}
                  </span>
                ) : null}
                {tab.id === "affiliates" && affiliateCount != null ? (
                  <span className="text-[13px] font-medium text-[#98A2B3]">
                    {affiliateCount}
                  </span>
                ) : null}
                {tab.id === "withdrawal" &&
                waitingCount != null &&
                (waitingCount === "-" || Number(waitingCount) > 0) ? (
                  <span className="inline-flex min-w-4 items-center justify-center rounded-full bg-[#FEF3F2] px-1.5 text-[11px] font-semibold text-[#D92D20]">
                    {waitingCount}
                  </span>
                ) : null}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
