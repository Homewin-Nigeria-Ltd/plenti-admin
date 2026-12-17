"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  BookText,
  ChevronDown,
  FileText,
  ImageIcon,
  Package,
  RefreshCw,
  Send,
} from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { useSupportStore } from "@/store/useSupportStore";
import { useAccountStore } from "@/store/useAccountStore";
import type {
  SupportTicketAttachment,
  SupportTicketDetail,
  SupportTicketReply,
} from "@/types/SupportTypes";
import { PriorityPill, StatusPill } from "./SupportTicketsTable";
import { ResolveTicketModal } from "./ResolveTicketModal";
import { AssignTicketModal } from "./AssignTicketModal";
import { SUPPORT_DESIGN_DEFAULTS } from "./supportDesignDefaults";
import {
  channelLabel,
  dueToneClass,
  formatCategory,
  formatClock,
  initials,
  isClosedStatus,
  priorityMeta,
  replyDue,
  ticketOrder,
  userAvatarUrl,
} from "./supportView";

const ATTACHMENT_EXTENSIONS = [
  "jpg",
  "jpeg",
  "png",
  "pdf",
  "doc",
  "docx",
  "txt",
  "xls",
  "xlsx",
];
const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;

const PRIORITY_OPTIONS = ["normal", "low", "medium", "high", "urgent"] as const;

const compactMoney = new Intl.NumberFormat("en-NG", {
  notation: "compact",
  maximumFractionDigits: 2,
});

function isInternalNote(reply: SupportTicketReply) {
  return (
    reply.is_internal_note === true ||
    reply.is_internal === true ||
    reply.is_note === true ||
    reply.type === "internal_note" ||
    reply.type === "note" ||
    reply.visibility === "internal"
  );
}

function isImageAttachment(file: SupportTicketAttachment) {
  const name = String(file.file_name ?? file.url ?? "").toLowerCase();
  return /\.(png|jpe?g|gif|webp|avif)(\?|$)/.test(name);
}

type Message = {
  key: string;
  kind: "customer" | "staff" | "note";
  name: string;
  time: string;
  text: string;
  mine: boolean;
  attachments: SupportTicketAttachment[];
};

function Card({
  title,
  action,
  children,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-[#E4E6EB] bg-white p-5">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="text-[15px] font-semibold text-[#101828]">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2 text-[13px]">
      <span className="text-[#667085]">{label}</span>
      <span className="text-right font-medium text-[#101828]">{value}</span>
    </div>
  );
}

function DetailSkeleton() {
  return (
    <div className="space-y-5">
      <Skeleton className="h-5 w-40" />
      <Skeleton className="h-8 w-2/3" />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <Skeleton className="h-130 rounded-2xl" />
        <div className="space-y-5">
          <Skeleton className="h-56 rounded-2xl" />
          <Skeleton className="h-48 rounded-2xl" />
        </div>
      </div>
    </div>
  );
}

export default function TicketDetailView({ ticketId }: { ticketId: number }) {
  const router = useRouter();
  const account = useAccountStore((s) => s.account);
  const fetchAccountSettings = useAccountStore((s) => s.fetchAccountSettings);

  const {
    singleTicket,
    loadingSingleTicket,
    singleTicketError,
    fetchSingleTicket,
    clearSingleTicket,
    updateTicketPriority,
    updateTicketStatus,
    updatingPriority,
    updatingStatus,
    addTicketReply,
    addingReply,
    uploadTicketAttachment,
    uploadingAttachment,
  } = useSupportStore();

  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const [assignOpen, setAssignOpen] = React.useState(false);

  const [mode, setMode] = React.useState<"reply" | "note">("reply");
  const [draft, setDraft] = React.useState("");
  const [resolveOpen, setResolveOpen] = React.useState(false);
  const [now, setNow] = React.useState(() => Date.now());
  const scrollRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    clearSingleTicket();
    void fetchSingleTicket(ticketId);
    if (!useAccountStore.getState().account) void fetchAccountSettings();
    return () => clearSingleTicket();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ticketId]);

  React.useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);

  const ticket: SupportTicketDetail | null =
    singleTicket && singleTicket.id === ticketId ? singleTicket : null;

  const messages = React.useMemo<Message[]>(() => {
    if (!ticket) return [];
    const list: Message[] = [
      {
        key: "opening",
        kind: "customer",
        name: ticket.user?.name ?? "Customer",
        time: formatClock(ticket.created_at),
        text: ticket.description,
        mine: false,
        attachments: ticket.attachments ?? [],
      },
    ];
    for (const reply of ticket.replies ?? []) {
      const sender = String(reply.sender_type ?? "").toLowerCase();
      const staff =
        sender === "admin" ||
        reply.is_staff === true ||
        (sender === "" &&
          reply.user_id != null &&
          reply.user_id !== ticket.user_id);
      const kind: Message["kind"] = isInternalNote(reply)
        ? "note"
        : staff
          ? "staff"
          : "customer";
      const mine = Boolean(account?.id && reply.user?.id === account.id);
      list.push({
        key: `reply-${reply.id}`,
        kind,
        name: mine
          ? "You"
          : (reply.user?.name ?? (staff ? "Support" : "Customer")),
        time: formatClock(reply.created_at),
        text: reply.message,
        mine,
        attachments: reply.attachments ?? [],
      });
    }
    return list;
  }, [ticket, account?.id]);

  React.useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight });
  }, [messages.length]);

  if (singleTicketError && !ticket) {
    return (
      <div className="space-y-3">
        <Link
          href="/customer"
          className="inline-flex items-center gap-1.5 text-[13px] text-[#667085] hover:text-[#101828]"
        >
          <ArrowLeft className="size-4" /> Customer Support
        </Link>
        <p className="text-sm text-[#D92D20]">{singleTicketError}</p>
      </div>
    );
  }

  if (!ticket) return <DetailSkeleton />;

  const closed = isClosedStatus(ticket.status);
  const due = replyDue(ticket, now);
  const order = ticketOrder(ticket);
  const customer = ticket.user;
  const context = ticket.customer_context;
  const previousTickets = context?.previous_tickets ?? [];
  const recentOrders = context?.recent_orders ?? [];
  const contextOrder = recentOrders[0] ?? null;
  const firstName = customer?.name?.trim().split(/\s+/)[0] || "the customer";
  const assignee = ticket.assigned_admin;
  const spent = Number(customer?.amount_spent);
  const pastTicketsLabel =
    previousTickets.length > 0
      ? `${previousTickets.length}, ${
          previousTickets.every((t) =>
            ["resolved", "closed"].includes(String(t.status)),
          )
            ? "all resolved"
            : `${previousTickets.filter((t) => t.status === "resolved" || t.status === "closed").length} resolved`
        }`
      : "None";

  const handlePriority = async (priority: string) => {
    if (priority === ticket.priority) return;
    const ok = await updateTicketPriority(ticket.id, priority);
    if (ok) toast.success("Priority updated");
    else toast.error("Failed to update priority");
  };

  const handleReopen = async () => {
    const ok = await updateTicketStatus(ticket.id, "open");
    if (ok) toast.success("Ticket reopened");
    else toast.error("Failed to reopen ticket");
  };

  const handleSend = async () => {
    const message = draft.trim();
    if (!message) return;
    const internal = mode === "note";
    const ok = await addTicketReply(ticket.id, message, internal);
    if (ok) {
      setDraft("");
      toast.success(internal ? "Note added" : "Reply sent");
    } else {
      toast.error(internal ? "Failed to add note" : "Failed to send reply");
    }
  };

  const handleAttach = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (picked.length === 0) return;
    const valid = picked.filter((file) => {
      const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
      return ATTACHMENT_EXTENSIONS.includes(ext) && file.size <= MAX_ATTACHMENT_BYTES;
    });
    if (valid.length !== picked.length) {
      toast.error("Use jpg, png, pdf, doc, txt or xls files under 10 MB");
    }
    if (valid.length === 0) return;
    const outcomes = await Promise.all(
      valid.map((file) => uploadTicketAttachment(ticket.id, file)),
    );
    const failed = outcomes.filter((o) => !o.ok).length;
    if (failed < valid.length) {
      await fetchSingleTicket(ticket.id);
      toast.success("Attachment uploaded");
    }
    if (failed > 0) toast.error("Some attachments failed to upload");
  };

  const activity: { time: string; text: string }[] = [
    {
      time: formatClock(ticket.created_at),
      text: `Opened from ${channelLabel(ticket.channel, SUPPORT_DESIGN_DEFAULTS.channelLabel)}`,
    },
  ];
  if (assignee) {
    activity.push({
      time: formatClock(ticket.assigned_at ?? ticket.created_at),
      text: `Assigned to ${assignee.name}`,
    });
  }
  if (ticket.first_response_at) {
    activity.push({
      time: formatClock(ticket.first_response_at),
      text: "First reply sent",
    });
  }
  if (ticket.resolved_at) {
    activity.push({ time: formatClock(ticket.resolved_at), text: "Marked resolved" });
  }
  if (ticket.closed_at) {
    activity.push({ time: formatClock(ticket.closed_at), text: "Ticket closed" });
  }

  const linkedOrderNumber =
    order?.label ??
    (typeof contextOrder?.order_number === "string"
      ? contextOrder.order_number
      : null);
  const linkedOrderId =
    order?.id ??
    (typeof contextOrder?.id === "number" ? contextOrder.id : null);
  const linkedOrderStatus =
    typeof contextOrder?.status === "string" ? contextOrder.status : null;
  const orderHref = linkedOrderId ? `/order/${linkedOrderId}` : null;
  const hasLinkedOrder = Boolean(linkedOrderNumber || linkedOrderId);

  return (
    <div className="min-w-0 space-y-5">
      <div>
        <Link
          href="/customer"
          className="inline-flex items-center gap-1.5 text-[13px] text-[#667085] transition-colors hover:text-[#101828]"
        >
          <ArrowLeft className="size-4" /> Customer Support
        </Link>

        <div className="mt-3 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-[24px] font-semibold leading-8 text-[#101828]">
                {ticket.subject || "-"}
              </h1>
              <StatusPill ticket={ticket} />
              <DropdownMenu>
                <DropdownMenuTrigger asChild disabled={updatingPriority}>
                  <button
                    type="button"
                    aria-label="Change priority"
                    className="rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 disabled:opacity-60"
                  >
                    <PriorityPill priority={ticket.priority} />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="min-w-36">
                  {PRIORITY_OPTIONS.map((p) => (
                    <DropdownMenuItem key={p} onClick={() => void handlePriority(p)}>
                      {priorityMeta(p).label}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
            <p className="mt-1.5 flex flex-wrap items-center gap-x-1.5 text-[13px] text-[#667085]">
              <span>{ticket.ticket_number}</span>
              <span>·</span>
              <span>{customer?.name ?? "-"}</span>
              <span>·</span>
              <span>
                {channelLabel(ticket.channel, SUPPORT_DESIGN_DEFAULTS.channelLabel)}
              </span>
              <span>·</span>
              <span>opened {formatClock(ticket.created_at)}</span>
              {due.label !== "-" && (
                <>
                  <span>·</span>
                  <span className={dueToneClass(due.tone)}>
                    {`reply ${due.label.toLowerCase()}`}
                  </span>
                </>
              )}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setAssignOpen(true)}
              className="flex h-10 items-center gap-2 rounded-lg border border-[#E4E6EB] bg-white px-3 text-[14px] text-[#344054] transition-colors hover:bg-[#F9FAFB]"
            >
              <Avatar className="size-6">
                <AvatarImage src={userAvatarUrl(assignee)} />
                <AvatarFallback className="bg-[#EEF4FF] text-[10px] font-medium text-primary">
                  {assignee ? initials(assignee.name) : "?"}
                </AvatarFallback>
              </Avatar>
              <span className="max-w-40 truncate">
                {assignee?.name ?? "Not assigned"}
              </span>
              <ChevronDown className="size-4 text-[#98A2B3]" />
            </button>
            {closed ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => void handleReopen()}
                disabled={updatingStatus}
                className="h-10 rounded-lg border-[#E4E6EB] px-4 text-[14px] font-medium text-[#344054]"
              >
                Reopen
              </Button>
            ) : (
              <Button
                type="button"
                onClick={() => setResolveOpen(true)}
                className="h-10 rounded-lg bg-primary px-4 text-[14px] font-medium text-white hover:bg-primary/90"
              >
                Resolve
              </Button>
            )}
          </div>
        </div>
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <section className="flex flex-col overflow-hidden rounded-2xl border border-[#E4E6EB] bg-white">
          <div
            ref={scrollRef}
            className="min-h-80 max-h-[calc(100dvh-24rem)] space-y-4 overflow-y-auto bg-[#F2F4F7] p-5"
          >
            {messages.map((message) => {
              if (message.kind === "note") {
                return (
                  <div
                    key={message.key}
                    className="rounded-xl border border-[#FEDF89] bg-[#FFFAEB] p-3.5"
                  >
                    <p className="mb-1 text-[12px] font-medium text-[#B54708]">
                      Internal note · {message.name} · {message.time}
                    </p>
                    <p className="whitespace-pre-wrap text-[14px] leading-relaxed text-[#344054]">
                      {message.text}
                    </p>
                  </div>
                );
              }
              const staff = message.kind === "staff";
              return (
                <div
                  key={message.key}
                  className={cn("flex flex-col", staff ? "items-end" : "items-start")}
                >
                  <p className="mb-1 text-[12px] text-[#667085]">
                    {message.name} · {message.time}
                  </p>
                  <div
                    className={cn(
                      "max-w-[78%] whitespace-pre-wrap break-words rounded-2xl px-4 py-2.5 text-[14px] leading-relaxed",
                      staff
                        ? "rounded-tr-md bg-primary text-white"
                        : "rounded-tl-md border border-[#E4E6EB] bg-white text-[#101828]",
                    )}
                  >
                    {message.text}
                  </div>
                  {message.attachments.length > 0 && (
                    <div className="mt-2 flex max-w-[78%] flex-wrap gap-2">
                      {message.attachments.map((file, index) =>
                        file.url && isImageAttachment(file) ? (
                          <a
                            key={file.id ?? index}
                            href={file.url}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={file.url}
                              alt={file.file_name ?? "Attachment"}
                              className="h-20 w-28 rounded-lg border border-[#E4E6EB] object-cover"
                            />
                          </a>
                        ) : (
                          <a
                            key={file.id ?? index}
                            href={file.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-2 rounded-lg border border-[#E4E6EB] bg-white px-3 py-2 text-[12px] text-[#344054]"
                          >
                            <FileText className="size-4 text-[#667085]" />
                            <span className="max-w-40 truncate">
                              {file.file_name ?? "Attachment"}
                            </span>
                          </a>
                        ),
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="border-t border-[#E4E6EB] bg-white">
            <div className="flex gap-5 border-b border-[#EEF0F3] px-5">
              {(
                [
                  { key: "reply", label: "Reply" },
                  { key: "note", label: "Internal note" },
                ] as const
              ).map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setMode(item.key)}
                  className={cn(
                    "-mb-px h-11 border-b-2 text-[14px] transition-colors",
                    mode === item.key
                      ? "border-primary font-semibold text-[#101828]"
                      : "border-transparent text-[#667085] hover:text-[#344054]",
                  )}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              rows={3}
              placeholder={
                mode === "reply"
                  ? `Write a reply to ${firstName}...`
                  : "Write a note only your team can see..."
              }
              className="block w-full resize-none bg-white px-5 py-4 text-[14px] text-[#101828] outline-none placeholder:text-[#98A2B3]"
            />
            <div className="flex items-center justify-between gap-3 px-5 pb-4">
              <div className="flex items-center gap-1 text-[#667085]">
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept={ATTACHMENT_EXTENSIONS.map((ext) => `.${ext}`).join(",")}
                  onChange={(e) => void handleAttach(e)}
                  className="hidden"
                />
                <button
                  type="button"
                  aria-label="Attach file"
                  disabled={uploadingAttachment}
                  onClick={() => fileInputRef.current?.click()}
                  className="flex size-8 items-center justify-center rounded-lg hover:bg-[#F2F4F7] disabled:opacity-60"
                >
                  <ImageIcon className="size-4" />
                </button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      className="flex h-8 items-center gap-1.5 rounded-lg px-2 text-[13px] hover:bg-[#F2F4F7]"
                    >
                      <BookText className="size-4" />
                      Saved replies
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start" className="w-64">
                    {SUPPORT_DESIGN_DEFAULTS.savedReplies.map((saved) => (
                      <DropdownMenuItem
                        key={saved.title}
                        onClick={() => {
                          setMode("reply");
                          setDraft(saved.body);
                        }}
                      >
                        {saved.title}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
              <Button
                type="button"
                onClick={() => void handleSend()}
                disabled={addingReply || !draft.trim()}
                className="h-10 rounded-lg bg-primary px-4 text-[14px] font-medium text-white hover:bg-primary/90 disabled:opacity-60"
              >
                {addingReply ? "Sending..." : mode === "reply" ? "Send reply" : "Add note"}
                <Send className="size-4" />
              </Button>
            </div>
          </div>
        </section>

        <div className="space-y-5">
          <Card
            title="Customer"
            action={
              customer?.id ? (
                <Link
                  href={`/user/${customer.id}`}
                  className="text-[13px] font-medium text-primary hover:underline"
                >
                  Profile
                </Link>
              ) : null
            }
          >
            <div className="flex items-center gap-3">
              <Avatar className="size-11">
                <AvatarImage src={userAvatarUrl(customer)} />
                <AvatarFallback className="bg-[#FDF2FA] text-[14px] font-medium text-[#C11574]">
                  {initials(customer?.name)}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <p className="truncate text-[15px] font-semibold text-[#101828]">
                  {customer?.name ?? "-"}
                </p>
                <p className="truncate text-[13px] text-[#667085]">
                  {customer?.phone || customer?.email || "-"}
                </p>
              </div>
            </div>
            <div className="mt-3 divide-y divide-[#EEF0F3]">
              <InfoRow
                label="Orders"
                value={
                  customer?.total_orders != null
                    ? `${customer.total_orders}${
                        Number.isFinite(spent) && spent > 0
                          ? ` · ₦${compactMoney.format(spent)}`
                          : ""
                      }`
                    : "-"
                }
              />
              <InfoRow label="Past tickets" value={pastTicketsLabel} />
              <InfoRow
                label="Category"
                value={formatCategory(ticket.category)}
              />
            </div>
          </Card>

          <Card
            title="Order"
            action={
              linkedOrderStatus ? (
                <span className="rounded-md bg-[#ECFDF3] px-2 py-0.5 text-[12px] font-medium capitalize text-[#027A48]">
                  {linkedOrderStatus.replace(/_/g, " ")}
                </span>
              ) : null
            }
          >
            {hasLinkedOrder ? (
              <>
                <p className="text-[13px] font-medium text-primary">
                  {linkedOrderNumber ??
                    (linkedOrderId != null ? `#${linkedOrderId}` : "-")}
                </p>
                <div className="mt-3 flex items-center gap-3 rounded-xl border border-[#EEF0F3] p-3">
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-[#F2F4F7] text-[#667085]">
                    <Package className="size-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-medium text-[#101828]">
                      {linkedOrderNumber ?? "Linked order"}
                    </p>
                    <p className="truncate text-[12px] text-[#667085]">
                      {linkedOrderStatus
                        ? linkedOrderStatus.replace(/_/g, " ")
                        : "Linked to this ticket"}
                    </p>
                  </div>
                </div>
              </>
            ) : (
              <p className="text-[13px] text-[#667085]">No order linked</p>
            )}
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <Button
                type="button"
                variant="outline"
                disabled={!orderHref}
                onClick={() => orderHref && router.push(orderHref)}
                className="h-10 rounded-lg border-[#E4E6EB] text-[13px] font-medium text-[#344054]"
              >
                Open order
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => router.push("/finance")}
                className="h-10 rounded-lg border-[#E4E6EB] text-[13px] font-medium text-[#344054]"
              >
                Start refund
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => toast.info("Exchanges are not available yet")}
                className="col-span-2 h-10 rounded-lg border-[#E4E6EB] text-[13px] font-medium text-[#344054]"
              >
                <RefreshCw className="size-4" />
                Arrange exchange
              </Button>
            </div>
          </Card>

          <Card title="Activity">
            <ol className="space-y-3">
              {activity.map((item, index) => (
                <li key={`${item.text}-${index}`} className="flex gap-3 text-[13px]">
                  <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-[#98A2B3]" />
                  <p className="text-[#344054]">
                    <span className="text-[#667085]">{item.time}</span>
                    <span className="mx-1.5 text-[#98A2B3]">·</span>
                    {item.text}
                  </p>
                </li>
              ))}
            </ol>
          </Card>
        </div>
      </div>

      <AssignTicketModal
        isOpen={assignOpen}
        onClose={() => setAssignOpen(false)}
        ticketId={ticket.id}
        currentAssigneeId={ticket.assigned_to ?? assignee?.id ?? null}
      />

      <ResolveTicketModal
        isOpen={resolveOpen}
        onClose={() => setResolveOpen(false)}
        ticketId={ticket.id}
        ticketNumber={ticket.ticket_number}
        customerName={customer?.name ?? ""}
      />
    </div>
  );
}
