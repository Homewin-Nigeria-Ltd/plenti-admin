"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Clock,
  MessageSquare,
  Plus,
  Search,
  SlidersHorizontal,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { useSupportStore } from "@/store/useSupportStore";
import { useAccountStore } from "@/store/useAccountStore";
import { CreateTicketModal } from "./CreateTicketModal";
import SupportTicketsTable from "./SupportTicketsTable";
import { TICKET_CATEGORIES } from "./createTicketForm";
import { SUPPORT_DESIGN_DEFAULTS } from "./supportDesignDefaults";
import type { TicketListOptions, TicketStatusApi } from "@/types/SupportTypes";

const PAGE_SIZE = 100;

/**
 * Documented ticket statuses (GET /admin/support/tickets `status`):
 * open | in_progress | waiting_user | resolved | closed
 */
const ACTIVE_STATUSES: TicketStatusApi[] = [
  "open",
  "in_progress",
  "waiting_user",
];
const ACTIVE_STATUS_SET = new Set<string>(ACTIVE_STATUSES);

type TabKey = "open" | "mine" | "unassigned" | "resolved";

const TABS: { key: TabKey; label: string }[] = [
  { key: "open", label: "All open" },
  { key: "mine", label: "Mine" },
  { key: "unassigned", label: "Not assigned" },
  { key: "resolved", label: "Resolved" },
];

type MetricProps = {
  label: string;
  value: string;
  sub: string;
  subClassName?: string;
  icon: React.ReactNode;
  loading: boolean;
};

function MetricCard({ label, value, sub, subClassName, icon, loading }: MetricProps) {
  return (
    <div className="rounded-2xl border border-[#E4E6EB] bg-white p-5">
      <div className="flex items-start justify-between gap-2">
        <p className="text-[13px] text-[#667085]">{label}</p>
        <span className="text-[#98A2B3]">{icon}</span>
      </div>
      {loading ? (
        <>
          <Skeleton className="mt-3 h-8 w-16" />
          <Skeleton className="mt-3 h-3.5 w-32" />
        </>
      ) : (
        <>
          <p className="mt-2 text-[30px] font-semibold leading-9 text-[#101828]">
            {value}
          </p>
          <p className={cn("mt-1 text-[12px] text-[#667085]", subClassName)}>
            {sub}
          </p>
        </>
      )}
    </div>
  );
}

function formatCount(value: number | null | undefined) {
  return typeof value === "number" && Number.isFinite(value) ? String(value) : "-";
}

export default function CustomerSupportContent() {
  const router = useRouter();
  const [isCreateOpen, setIsCreateOpen] = React.useState(false);
  const [tab, setTab] = React.useState<TabKey>("open");
  const [search, setSearch] = React.useState("");
  const [category, setCategory] = React.useState("all");
  const [now, setNow] = React.useState(() => Date.now());

  const account = useAccountStore((s) => s.account);
  const fetchAccountSettings = useAccountStore((s) => s.fetchAccountSettings);

  const {
    tickets,
    pagination,
    loadingTickets,
    ticketsError,
    statistics,
    loadingStatistics,
    fetchTickets,
    fetchSupportStatistics,
  } = useSupportStore();

  const [debouncedSearch, setDebouncedSearch] = React.useState("");

  React.useEffect(() => {
    void fetchSupportStatistics();
    if (!useAccountStore.getState().account) void fetchAccountSettings();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  React.useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 400);
    return () => clearTimeout(timer);
  }, [search]);

  React.useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);

  /**
   * Server filters. Docs only allow one `status` value, so:
   * - Resolved → status=resolved
   * - All open / Mine / Not assigned → no status param; trim to open|in_progress|waiting_user client-side
   */
  const listOptions = React.useMemo<TicketListOptions | null>(() => {
    if (tab === "mine" && !account?.id) return null;
    return {
      search: debouncedSearch,
      category: category === "all" ? undefined : category,
      status: tab === "resolved" ? "resolved" : undefined,
      assigned_to: tab === "mine" ? account?.id : undefined,
    };
  }, [tab, debouncedSearch, category, account?.id]);

  const reloadTickets = React.useCallback(() => {
    if (listOptions) void fetchTickets(1, PAGE_SIZE, listOptions);
  }, [listOptions, fetchTickets]);

  React.useEffect(() => {
    reloadTickets();
  }, [reloadTickets]);

  const filtered = React.useMemo(() => {
    return tickets.filter((ticket) => {
      const isActive = ACTIVE_STATUS_SET.has(ticket.status);
      if (tab === "open") return isActive;
      if (tab === "mine") return isActive;
      if (tab === "unassigned") {
        return isActive && !ticket.assigned_to && !ticket.assigned_admin;
      }
      return ticket.status === "resolved";
    });
  }, [tickets, tab]);

  const metrics = React.useMemo(() => {
    if (!statistics) {
      return {
        open: "-",
        pastDue: "-",
        pastDueClass: undefined as string | undefined,
        waiting: "-",
        waitingSub: SUPPORT_DESIGN_DEFAULTS.autoCloseNote,
        resolvedToday: "-",
        happy: "-",
        firstReply: "-",
        firstReplySub: SUPPORT_DESIGN_DEFAULTS.firstReplyTarget,
        headerSubtitle: "Tickets from customers, riders and vendors",
      };
    }

    const cards = statistics.cards;
    const openCount = cards?.open?.count ?? statistics.open_tickets;
    const pastDue =
      cards?.open?.past_due_count ??
      statistics.past_due_count ??
      statistics.tat_breakdown?.exceeded_tat;
    const pastDueSub =
      cards?.open?.subtitle ??
      (typeof pastDue === "number" ? `${pastDue} past due` : "-");

    const waiting =
      cards?.waiting_on_customer?.count ??
      statistics.waiting_on_customer_count ??
      statistics.by_status?.waiting_user;
    const waitingSub =
      cards?.waiting_on_customer?.subtitle ??
      (typeof statistics.auto_close_days === "number"
        ? `Auto close after ${statistics.auto_close_days} days`
        : SUPPORT_DESIGN_DEFAULTS.autoCloseNote);

    const resolvedToday =
      cards?.resolved_today?.count ?? statistics.resolved_today_count;
    const happyPct =
      cards?.resolved_today?.happy_percentage ?? statistics.happy_percentage;
    const happySub =
      cards?.resolved_today?.subtitle ??
      (typeof happyPct === "number"
        ? `${Math.round(happyPct)}% happy with the answer`
        : "-");

    const firstReply =
      cards?.first_reply?.formatted ??
      (typeof (cards?.first_reply?.minutes ?? statistics.avg_first_reply_minutes) ===
      "number"
        ? `${cards?.first_reply?.minutes ?? statistics.avg_first_reply_minutes} min`
        : "-");
    const firstReplySub =
      cards?.first_reply?.subtitle ??
      (typeof (cards?.first_reply?.target_minutes ??
        statistics.first_reply_target_minutes) === "number"
        ? `Target is ${cards?.first_reply?.target_minutes ?? statistics.first_reply_target_minutes} min`
        : SUPPORT_DESIGN_DEFAULTS.firstReplyTarget);

    return {
      open: formatCount(openCount),
      pastDue: pastDueSub,
      pastDueClass:
        typeof pastDue === "number" && pastDue > 0
          ? "text-[#D92D20] font-medium"
          : undefined,
      waiting: formatCount(waiting),
      waitingSub,
      resolvedToday: formatCount(resolvedToday),
      happy: happySub,
      firstReply,
      firstReplySub,
      headerSubtitle:
        statistics.header_subtitle ??
        "Tickets from customers, riders and vendors",
    };
  }, [statistics]);

  const statsLoading = loadingStatistics && !statistics;
  const ticketsLoading = loadingTickets && tickets.length === 0;
  const total = pagination?.total ?? tickets.length;
  const hasMore = pagination
    ? pagination.current_page < pagination.last_page
    : false;

  const loadMore = () => {
    if (!pagination || loadingTickets || !listOptions) return;
    void fetchTickets(pagination.current_page + 1, PAGE_SIZE, {
      ...listOptions,
      append: true,
    });
  };

  return (
    <div className="min-w-0 space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-[24px] font-semibold leading-8 text-[#101828]">
            Customer Support
          </h1>
          <p className="mt-1 text-[14px] text-[#667085]">
            {metrics.headerSubtitle}
          </p>
        </div>
        <Button
          onClick={() => setIsCreateOpen(true)}
          className="h-10 rounded-lg bg-primary px-4 text-[14px] font-medium text-white hover:bg-primary/90"
        >
          <Plus className="size-4" />
          Create Ticket
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Open"
          value={metrics.open}
          sub={metrics.pastDue}
          subClassName={metrics.pastDueClass}
          icon={<MessageSquare className="size-4" />}
          loading={statsLoading}
        />
        <MetricCard
          label="Waiting on customer"
          value={metrics.waiting}
          sub={metrics.waitingSub}
          icon={<Clock className="size-4" />}
          loading={statsLoading}
        />
        <MetricCard
          label="Resolved today"
          value={metrics.resolvedToday}
          sub={metrics.happy}
          subClassName={
            metrics.happy !== "-" ? "text-[#027A48]" : undefined
          }
          icon={<CheckCircle2 className="size-4" />}
          loading={statsLoading}
        />
        <MetricCard
          label="First reply"
          value={metrics.firstReply}
          sub={metrics.firstReplySub}
          icon={<Zap className="size-4" />}
          loading={statsLoading}
        />
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#E4E6EB] bg-white">
        <div className="flex flex-col gap-3 border-b border-[#E4E6EB] p-4 lg:flex-row lg:items-center">
          <div className="relative w-full lg:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#98A2B3]" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ticket, customer or order"
              className="h-10 w-full rounded-lg border border-[#E4E6EB] bg-white pl-9 pr-3 text-[14px] text-[#101828] outline-none placeholder:text-[#98A2B3] focus:border-[#98A2B3]"
            />
          </div>

          <div className="inline-flex w-fit max-w-full overflow-x-auto rounded-xl bg-[#F2F4F7] p-1">
            {TABS.map((item) => {
              const active = tab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setTab(item.key)}
                  className={cn(
                    "h-8 whitespace-nowrap rounded-lg px-3 text-[13px] font-medium transition-colors",
                    active
                      ? "bg-white text-[#101828] shadow-sm"
                      : "text-[#667085] hover:text-[#344054]",
                  )}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <div className="lg:ml-auto">
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger
                aria-label="Filter by category"
                className="h-10! w-full gap-2 rounded-lg border-[#E4E6EB] bg-white text-[14px] shadow-none focus-visible:ring-0 lg:w-44"
              >
                <SlidersHorizontal className="size-4 shrink-0 text-[#667085]" />
                <SelectValue placeholder="Category" />
              </SelectTrigger>
              <SelectContent align="end">
                <SelectItem value="all">All categories</SelectItem>
                {TICKET_CATEGORIES.map((cat) => (
                  <SelectItem key={cat.value} value={cat.value}>
                    {cat.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <SupportTicketsTable
          tickets={filtered}
          loading={ticketsLoading}
          error={ticketsError}
          now={now}
          onOpen={(ticket) => router.push(`/customer/${ticket.id}`)}
        />

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E4E6EB] px-5 py-3 text-[13px] text-[#667085]">
          <span>
            {tickets.length > 0
              ? `Showing ${filtered.length} of ${total} tickets`
              : "-"}
          </span>
          {hasMore && (
            <button
              type="button"
              onClick={loadMore}
              disabled={loadingTickets}
              className="rounded-lg border border-[#E4E6EB] px-3 py-1.5 text-[13px] font-medium text-[#344054] transition-colors hover:bg-[#F9FAFB] disabled:opacity-60"
            >
              {loadingTickets ? "Loading..." : "Load more"}
            </button>
          )}
        </div>
      </div>

      <CreateTicketModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onCreated={reloadTickets}
      />
    </div>
  );
}
