"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  CalendarClock,
  Database,
  Home,
  LayoutGrid,
  Link2,
  MessageSquare,
  Percent,
  ScrollText,
  Shield,
  UserCog,
} from "lucide-react";
import { cn } from "@/lib/utils";

const CONFIG_NAV = [
  {
    href: "/configuration/account",
    label: "Account Settings",
    icon: UserCog,
  },
  {
    href: "/configuration/permission",
    label: "Control and Permission",
    icon: Shield,
  },
  {
    href: "/configuration/notifications",
    label: "Notifications",
    icon: Bell,
  },
  {
    href: "/configuration/integration",
    label: "Integration Setting",
    icon: Link2,
  },
  {
    href: "/configuration/data-backup",
    label: "Data & Backup",
    icon: Database,
    disabled: true,
  },
  {
    href: "/configuration/chatbot-configuration",
    label: "Chatbot Configuration",
    icon: MessageSquare,
    disabled: true,
  },
  {
    href: "/configuration/commissions-structure",
    label: "Commission Structure",
    icon: Percent,
  },
  {
    href: "/configuration/categories",
    label: "Categories",
    icon: LayoutGrid,
  },
  {
    href: "/configuration/home-sections",
    label: "Home Sections",
    icon: Home,
  },
  {
    href: "/configuration/pay-later",
    label: "Pay Later Credit",
    icon: CalendarClock,
    disabled: true,
  },
  {
    href: "/configuration/audit-log",
    label: "Audit Log",
    icon: ScrollText,
    disabled: true,
  },
] as const;

export function ConfigSidebar() {
  const pathname = usePathname();

  return (
    <aside className="w-full shrink-0 lg:w-[220px]">
      <p className="mb-2 px-3 text-[11px] font-semibold tracking-[0.08em] text-[#98A2B3]">
        SYSTEM CONFIG
      </p>
      <nav className="flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible">
        {CONFIG_NAV.map((item) => {
          const Icon = item.icon;
          const disabled = "disabled" in item && item.disabled;
          if (disabled) {
            return (
              <span
                key={item.href}
                aria-disabled="true"
                className="inline-flex shrink-0 cursor-not-allowed items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium whitespace-nowrap text-[#98A2B3] opacity-60"
              >
                <Icon className="size-4 shrink-0" strokeWidth={1.75} />
                {item.label}
              </span>
            );
          }
          const active =
            pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "inline-flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium whitespace-nowrap",
                active
                  ? "bg-[#EEF4FF] text-primary"
                  : "text-[#667085] hover:bg-[#F9FAFB] hover:text-[#101828]",
              )}
            >
              <Icon className="size-4 shrink-0" strokeWidth={1.75} />
              {item.label}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
