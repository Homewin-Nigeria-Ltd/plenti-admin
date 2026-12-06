"use client";

import { cn } from "@/lib/utils";
import type { AnalyticsTabId } from "@/types/AnalyticsTypes";
import { ANALYTICS_TABS } from "./analyticsView";

export function AnalyticsTabNav({
  activeTab,
  onSelect,
}: {
  activeTab: AnalyticsTabId;
  onSelect: (id: AnalyticsTabId) => void;
}) {
  return (
    <nav className="w-full min-w-0 overflow-x-auto">
      <ul className="flex min-w-max gap-1 border-b border-[#EAECF0]">
        {ANALYTICS_TABS.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <li key={tab.id}>
              <button
                type="button"
                onClick={() => onSelect(tab.id)}
                className={cn(
                  "inline-flex items-center border-b-2 px-3 py-2.5 text-[13px] font-medium whitespace-nowrap -mb-px",
                  active
                    ? "border-primary text-primary"
                    : "border-transparent text-[#667085] hover:text-[#101828]",
                )}
              >
                {tab.label}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
