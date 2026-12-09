"use client";

import * as React from "react";
import { CalendarDays, ChevronDown, Search } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useNotificationsStore } from "@/store/useNotificationsStore";
import { cn } from "@/lib/utils";
import { StatusDotPill } from "../ChannelPills";
import {
  mapAuditLogEntry,
  NOTIFICATION_DESIGN_DEFAULTS,
  statusTone,
} from "../notificationView";

const PERIODS = [
  { id: "7d", label: "Past 7 days" },
  { id: "30d", label: "Past 30 days" },
  { id: "all", label: "All time" },
] as const;

export function AuditLogTab() {
  const auditLog = useNotificationsStore((s) => s.auditLog);
  const loading = useNotificationsStore((s) => s.auditLoading);
  const getAuditLog = useNotificationsStore((s) => s.getAuditLog);
  const [search, setSearch] = React.useState("");
  const [debouncedSearch, setDebouncedSearch] = React.useState("");
  const [period, setPeriod] = React.useState<(typeof PERIODS)[number]["id"]>("7d");
  const [statusFilter, setStatusFilter] = React.useState<"all" | "failed">(
    "all",
  );

  React.useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  React.useEffect(() => {
    void getAuditLog({
      search: debouncedSearch || undefined,
      status: statusFilter === "failed" ? "failed" : undefined,
      range: period === "all" ? undefined : period,
    });
  }, [getAuditLog, debouncedSearch, statusFilter, period]);

  const rows = auditLog.map(mapAuditLogEntry);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative w-full lg:max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#98A2B3]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search recipient, campaign or person"
            className="h-10 w-full rounded-lg border border-[#E4E6EB] bg-white pl-9 pr-3 text-[14px] outline-none placeholder:text-[#98A2B3]"
          />
        </div>

        <div className="relative">
          <CalendarDays className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-[#667085]" />
          <select
            value={period}
            onChange={(e) =>
              setPeriod(e.target.value as (typeof PERIODS)[number]["id"])
            }
            className="h-10 appearance-none rounded-lg border border-[#E4E6EB] bg-white pl-9 pr-8 text-[13px] text-[#344054] outline-none"
          >
            {PERIODS.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 size-3.5 -translate-y-1/2 text-[#98A2B3]" />
        </div>

        <div className="inline-flex rounded-xl bg-[#F2F4F7] p-1">
          {(
            [
              { id: "all", label: "All" },
              { id: "failed", label: "Failed" },
            ] as const
          ).map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => setStatusFilter(option.id)}
              className={cn(
                "rounded-lg px-3 py-1.5 text-[13px] font-medium",
                statusFilter === option.id
                  ? "bg-white text-[#101828] shadow-sm"
                  : "text-[#667085]",
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#E4E6EB] bg-white">
        <div className="overflow-x-auto">
          <table className="min-w-full text-left">
            <thead>
              <tr className="border-b border-[#E4E6EB] text-[12px] font-medium text-[#667085]">
                <th className="px-4 py-3">Time</th>
                <th className="px-4 py-3">What was sent</th>
                <th className="px-4 py-3">By</th>
                <th className="px-4 py-3">Channel</th>
                <th className="px-4 py-3">Delivered</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {loading && rows.length === 0
                ? Array.from({ length: 6 }).map((_, i) => (
                    <tr key={i} className="border-b border-[#F2F4F7]">
                      <td colSpan={6} className="px-4 py-3">
                        <Skeleton className="h-10 w-full" />
                      </td>
                    </tr>
                  ))
                : rows.map((row) => (
                    <tr
                      key={String(row.id)}
                      className="border-b border-[#F2F4F7] text-[13px] last:border-0"
                    >
                      <td className="px-4 py-3 text-[#475467]">{row.time}</td>
                      <td className="max-w-[320px] px-4 py-3">
                        <p className="font-medium text-[#101828]">{row.title}</p>
                        <p className="mt-0.5 line-clamp-1 text-[12px] text-[#667085]">
                          {row.subtitle}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-[#475467]">{row.by}</td>
                      <td className="px-4 py-3 text-[#475467]">{row.channel}</td>
                      <td className="px-4 py-3 text-[#101828]">
                        {row.deliveredLabel}
                      </td>
                      <td className="px-4 py-3">
                        <StatusDotPill
                          label={row.status}
                          tone={statusTone(row.status)}
                        />
                      </td>
                    </tr>
                  ))}
              {!loading && rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-10 text-center text-[13px] text-[#667085]"
                  >
                    {NOTIFICATION_DESIGN_DEFAULTS.auditEmptyHint}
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
