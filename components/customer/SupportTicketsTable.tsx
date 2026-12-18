"use client";

import * as React from "react";
import { MessageCircle } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { SupportTicketApi } from "@/types/SupportTypes";
import {
  dueToneClass,
  formatCategory,
  initials,
  priorityMeta,
  replyDue,
  ticketOrder,
  ticketStatusMeta,
  userAvatarUrl,
} from "./supportView";

const GRID =
  "grid grid-cols-[96px_minmax(220px,2.4fr)_minmax(90px,1fr)_84px_minmax(90px,1fr)_minmax(130px,1.3fr)_minmax(150px,1.3fr)_minmax(100px,1fr)] items-center gap-4 px-5";

const HEADERS = [
  "Ticket",
  "Subject",
  "Category",
  "Priority",
  "Order",
  "Assigned",
  "Status",
  "Reply due",
];

type Props = {
  tickets: SupportTicketApi[];
  loading: boolean;
  error: string | null;
  now: number;
  onOpen: (ticket: SupportTicketApi) => void;
};

export function StatusPill({
  ticket,
}: {
  ticket: Parameters<typeof ticketStatusMeta>[0];
}) {
  const meta = ticketStatusMeta(ticket);
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-0.5 text-[12px] font-medium",
        meta.className,
      )}
    >
      <span className={cn("size-1.5 rounded-full", meta.dot)} />
      {meta.label}
    </span>
  );
}

export function PriorityPill({ priority }: { priority: string }) {
  const meta = priorityMeta(priority);
  return (
    <span
      className={cn(
        "inline-flex items-center whitespace-nowrap rounded-md px-2 py-0.5 text-[12px] font-medium",
        meta.className,
      )}
    >
      {meta.label}
    </span>
  );
}

export default function SupportTicketsTable({
  tickets,
  loading,
  error,
  now,
  onOpen,
}: Props) {
  return (
    <div className="overflow-x-auto">
      <div className="min-w-245">
        <div
          className={cn(
            GRID,
            "h-11 border-b border-[#E4E6EB] text-[12px] font-medium text-[#667085]",
          )}
        >
          {HEADERS.map((header) => (
            <span key={header}>{header}</span>
          ))}
        </div>

        {loading && tickets.length === 0 ? (
          Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className={cn(GRID, "h-16 border-b border-[#EEF0F3] last:border-b-0")}
            >
              {HEADERS.map((header) => (
                <Skeleton key={header} className="h-4 w-4/5" />
              ))}
            </div>
          ))
        ) : error && tickets.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-[#D92D20]">
            {error}
          </p>
        ) : tickets.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-[#667085]">
            No tickets match your filters.
          </p>
        ) : (
          tickets.map((ticket) => {
            const order = ticketOrder(ticket);
            const due = replyDue(ticket, now);
            const assignee = ticket.assigned_admin;
            return (
              <div
                key={ticket.id}
                role="button"
                tabIndex={0}
                onClick={() => onOpen(ticket)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onOpen(ticket);
                  }
                }}
                className={cn(
                  GRID,
                  "min-h-16 cursor-pointer border-b border-[#EEF0F3] py-3 text-[13px] text-[#344054] transition-colors last:border-b-0 hover:bg-[#F9FAFB] focus-visible:bg-[#F9FAFB] focus-visible:outline-none",
                )}
              >
                <span className="truncate text-[13px] font-medium text-primary">
                  {ticket.ticket_number || `#${ticket.id}`}
                </span>

                <div className="min-w-0">
                  <p className="truncate text-[14px] font-medium text-[#101828]">
                    {ticket.subject || "-"}
                  </p>
                  <p className="mt-0.5 flex items-center gap-1.5 truncate text-[12px] text-[#667085]">
                    <MessageCircle className="size-3.5 shrink-0 text-[#98A2B3]" />
                    <span className="truncate">{ticket.user?.name ?? "-"}</span>
                  </p>
                </div>

                <span className="truncate">{formatCategory(ticket.category)}</span>

                <span>
                  <PriorityPill priority={ticket.priority} />
                </span>

                <span className="truncate text-[#475467]">
                  {order?.label ?? "-"}
                </span>

                <div className="flex min-w-0 items-center gap-2">
                  {assignee ? (
                    <>
                      <Avatar className="size-6 shrink-0">
                        <AvatarImage src={userAvatarUrl(assignee)} />
                        <AvatarFallback className="bg-[#EEF4FF] text-[10px] font-medium text-primary">
                          {initials(assignee.name)}
                        </AvatarFallback>
                      </Avatar>
                      <span className="truncate">{assignee.name}</span>
                    </>
                  ) : (
                    <>
                      <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-[#F2F4F7] text-[11px] text-[#98A2B3]">
                        ?
                      </span>
                      <span className="truncate text-[#98A2B3]">Not assigned</span>
                    </>
                  )}
                </div>

                <span>
                  <StatusPill ticket={ticket} />
                </span>

                <span className={cn("truncate", dueToneClass(due.tone))}>
                  {due.label}
                </span>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
