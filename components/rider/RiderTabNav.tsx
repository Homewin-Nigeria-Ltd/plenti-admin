"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { useRiderStore } from "@/store/useRiderStore";
import { formatCount } from "./riderView";

const RIDER_TABS = [
  { href: "/rider", id: "all", label: "All riders", countKey: "all_riders" as const },
  { href: "/rider/onboarding", id: "onboarding", label: "Onboarding", countKey: "onboarding" as const },
  {
    href: "/rider/assignments",
    id: "assignments",
    label: "Order Assignments",
    countKey: "order_assignments" as const,
  },
  { href: "/rider/chat", id: "chat", label: "Chat", countKey: "chat_unread" as const },
] as const;

export function RiderTabNav() {
  const pathname = usePathname();
  const tabCounts = useRiderStore((state) => state.tabCounts);

  const isActive = (href: string) => {
    if (href === "/rider") return pathname === "/rider";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <nav className="w-full min-w-0 overflow-x-auto">
      <ul className="flex min-w-max gap-1 border-b border-[#EAECF0]">
        {RIDER_TABS.map((tab) => {
          const active = isActive(tab.href);
          const count = tabCounts?.[tab.countKey];
          return (
            <li key={tab.href}>
              <Link
                href={tab.href}
                className={cn(
                  "-mb-px inline-flex items-center gap-1.5 border-b-2 px-3 py-2.5 text-[14px] whitespace-nowrap",
                  active
                    ? "border-primary font-semibold text-[#101828]"
                    : "border-transparent font-medium text-[#667085] hover:text-[#101828]",
                )}
              >
                {tab.label}
                {tab.id === "chat" && count != null && count > 0 ? (
                  <span className="inline-flex min-w-4 items-center justify-center rounded-full bg-[#FEF3F2] px-1.5 text-[11px] font-semibold text-[#D92D20]">
                    {count}
                  </span>
                ) : count != null ? (
                  <span className="text-[12px] font-medium text-[#98A2B3]">
                    {formatCount(count)}
                  </span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
