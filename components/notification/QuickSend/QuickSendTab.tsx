"use client";

import * as React from "react";
import { Bell, Mail, MessageSquare, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useNotificationsStore } from "@/store/useNotificationsStore";
import type {
  QuickSendGroup,
  QuickSendRecipientUser,
} from "@/types/NotificationTypes";
import { cn } from "@/lib/utils";
import {
  CHANNEL_OPTIONS,
  NOTIFICATION_DESIGN_DEFAULTS,
  channelLabel,
} from "../notificationView";

const CHANNEL_ICONS = {
  push: Bell,
  sms: MessageSquare,
  email: Mail,
  whatsapp: Send,
} as const;

export function QuickSendTab() {
  const sendNotification = useNotificationsStore((s) => s.sendNotification);
  const searchQuickSendRecipients = useNotificationsStore(
    (s) => s.searchQuickSendRecipients,
  );
  const getQuickSends = useNotificationsStore((s) => s.getQuickSends);
  const history = useNotificationsStore((s) => s.quickSendHistory);
  const historyLoading = useNotificationsStore((s) => s.quickSendHistoryLoading);

  const [mode, setMode] = React.useState<"one" | "group">("one");
  const [query, setQuery] = React.useState("");
  const [users, setUsers] = React.useState<QuickSendRecipientUser[]>([]);
  const [groups, setGroups] = React.useState<QuickSendGroup[]>([]);
  const [placeholders, setPlaceholders] = React.useState<string[]>(
    NOTIFICATION_DESIGN_DEFAULTS.variableChips.slice(0, 3).map((c) =>
      c.replace(/\s+/g, "_"),
    ),
  );
  const [smsPricing, setSmsPricing] = React.useState<{
    segment_length?: number;
    cost_per_segment_ngn?: number;
  } | null>(null);
  const [searching, setSearching] = React.useState(false);
  const [userId, setUserId] = React.useState<number | null>(null);
  const [userName, setUserName] = React.useState("");
  const [userRole, setUserRole] = React.useState("");
  const [userMeta, setUserMeta] = React.useState("");
  const [groupKey, setGroupKey] = React.useState("");
  const [groupLabel, setGroupLabel] = React.useState("");
  const [channels, setChannels] = React.useState<string[]>(["push", "sms"]);
  const [message, setMessage] = React.useState("");
  const [title, setTitle] = React.useState("");
  const [sendLater, setSendLater] = React.useState(false);
  const [scheduledAt, setScheduledAt] = React.useState("");
  const [sending, setSending] = React.useState(false);

  const smsLimit = smsPricing?.segment_length || 160;

  React.useEffect(() => {
    void getQuickSends();
    void (async () => {
      const result = await searchQuickSendRecipients({});
      setGroups(result.groups);
      if (result.placeholders?.length) setPlaceholders(result.placeholders);
      if (result.sms_pricing) setSmsPricing(result.sms_pricing);
    })();
  }, [getQuickSends, searchQuickSendRecipients]);

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      void (async () => {
        setSearching(true);
        const result = await searchQuickSendRecipients({
          search: query.trim() || undefined,
        });
        setUsers(result.users);
        setGroups(result.groups);
        if (result.placeholders?.length) setPlaceholders(result.placeholders);
        if (result.sms_pricing) setSmsPricing(result.sms_pricing);
        setSearching(false);
      })();
    }, 250);
    return () => window.clearTimeout(timer);
  }, [query, searchQuickSendRecipients]);

  const toggleChannel = (id: string) => {
    setChannels((prev) =>
      prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id],
    );
  };

  const insertChip = (chip: string) => {
    const token = `{{${chip.replace(/\s+/g, "_")}}}`;
    setMessage((prev) => `${prev}${prev ? " " : ""}${token}`);
  };

  const handleSend = async () => {
    if (mode === "one" && !userId) {
      toast.error("Pick a recipient");
      return;
    }
    if (mode === "group" && !groupKey) {
      toast.error("Pick a group");
      return;
    }
    if (!message.trim()) {
      toast.error("Write a message");
      return;
    }
    if (channels.length === 0) {
      toast.error("Pick at least one channel");
      return;
    }
    if (sendLater && !scheduledAt) {
      toast.error("Pick a send time");
      return;
    }

    setSending(true);
    const primary = channels[0] === "push" ? "push" : channels[0];
    const ok = await sendNotification({
      send_to: mode === "one" ? "person" : "group",
      channel: primary,
      channels,
      recipient: userId ?? undefined,
      user_id: userId ?? undefined,
      group_key: mode === "group" ? groupKey : undefined,
      group_label: mode === "group" ? groupLabel : undefined,
      title: title.trim() || "Plenti",
      subject: title.trim() || "Plenti",
      message: message.trim(),
      scheduled_at:
        sendLater && scheduledAt
          ? new Date(scheduledAt).toISOString()
          : undefined,
    });
    setSending(false);
    if (ok) {
      setMessage("");
      setTitle("");
      setSendLater(false);
      setScheduledAt("");
    }
  };

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(300px,1fr)]">
      <section className="rounded-2xl border border-[#E4E6EB] bg-white p-5">
        <div className="space-y-5">
          <div>
            <p className="mb-2 text-[13px] font-medium text-[#101828]">Send to</p>
            <div className="mb-3 inline-flex rounded-xl bg-[#F2F4F7] p-1">
              {(
                [
                  { id: "one", label: "One person" },
                  { id: "group", label: "A group" },
                ] as const
              ).map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => {
                    setMode(option.id);
                    setQuery("");
                  }}
                  className={cn(
                    "rounded-lg px-3 py-1.5 text-[13px] font-medium",
                    mode === option.id
                      ? "bg-white text-[#101828] shadow-sm"
                      : "text-[#667085]",
                  )}
                >
                  {option.label}
                </button>
              ))}
            </div>

            {mode === "one" && userId ? (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-[#E4E6EB] bg-[#F9FAFB] px-3 py-3">
                <div className="min-w-0">
                  <p className="truncate text-[14px] font-medium text-[#101828]">
                    {userName || `User #${userId}`}
                  </p>
                  <p className="text-[12px] text-[#667085]">
                    {[userRole, userMeta].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setUserId(null);
                    setUserName("");
                    setUserRole("");
                    setUserMeta("");
                  }}
                  className="shrink-0 text-[13px] font-medium text-primary"
                >
                  Change
                </button>
              </div>
            ) : mode === "group" && groupKey ? (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-[#E4E6EB] bg-[#F9FAFB] px-3 py-3">
                <div className="min-w-0">
                  <p className="truncate text-[14px] font-medium text-[#101828]">
                    {groupLabel}
                  </p>
                  <p className="text-[12px] text-[#667085]">Preset group</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setGroupKey("");
                    setGroupLabel("");
                  }}
                  className="shrink-0 text-[13px] font-medium text-primary"
                >
                  Change
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={
                    mode === "one"
                      ? "Search name, phone or email"
                      : "Search groups"
                  }
                  className="h-10 w-full rounded-lg border border-[#E4E6EB] px-3 text-[14px] outline-none"
                />
                <div className="max-h-48 overflow-y-auto rounded-lg border border-[#E4E6EB]">
                  {searching ? (
                    <p className="px-3 py-3 text-[13px] text-[#98A2B3]">
                      Searching…
                    </p>
                  ) : mode === "one" ? (
                    users.length ? (
                      users.map((user) => (
                        <button
                          key={user.id}
                          type="button"
                          onClick={() => {
                            setUserId(user.id);
                            setUserName(user.name);
                            setUserRole(user.role_label || user.role || "");
                            setUserMeta(
                              [
                                user.phone_masked || user.phone,
                                user.has_app ? "has the app" : null,
                              ]
                                .filter(Boolean)
                                .join(" · "),
                            );
                            setQuery("");
                          }}
                          className="flex w-full flex-col items-start border-b border-[#F2F4F7] px-3 py-2.5 text-left last:border-0 hover:bg-[#F9FAFB]"
                        >
                          <span className="text-[13px] font-medium text-[#101828]">
                            {user.name}
                          </span>
                          <span className="text-[12px] text-[#667085]">
                            {[
                              user.role_label || user.role,
                              user.phone_masked || user.phone || user.email,
                              user.has_app ? "has the app" : null,
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                        </button>
                      ))
                    ) : (
                      <p className="px-3 py-3 text-[13px] text-[#98A2B3]">
                        No recipients found
                      </p>
                    )
                  ) : groups.length ? (
                    groups.map((group) => (
                      <button
                        key={group.key}
                        type="button"
                        onClick={() => {
                          setGroupKey(group.key);
                          setGroupLabel(group.label);
                          setQuery("");
                        }}
                        className="flex w-full items-center justify-between border-b border-[#F2F4F7] px-3 py-2.5 text-left last:border-0 hover:bg-[#F9FAFB]"
                      >
                        <span className="text-[13px] font-medium text-[#101828]">
                          {group.label}
                        </span>
                        <span className="text-[12px] text-[#667085]">
                          {group.count}
                        </span>
                      </button>
                    ))
                  ) : (
                    <p className="px-3 py-3 text-[13px] text-[#98A2B3]">
                      No groups found
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>

          <div>
            <p className="mb-2 text-[13px] font-medium text-[#101828]">Channels</p>
            <div className="flex flex-wrap gap-2">
              {CHANNEL_OPTIONS.map((option) => {
                const Icon = CHANNEL_ICONS[option.id];
                const active = channels.includes(option.id);
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => toggleChannel(option.id)}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-[13px] font-medium",
                      active
                        ? "border-primary/30 bg-[#EEF4FF] text-primary"
                        : "border-[#E4E6EB] bg-white text-[#475467]",
                    )}
                  >
                    <Icon className="size-3.5" />
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="mb-2 text-[13px] font-medium text-[#101828]">Title</p>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Optional title"
              className="mb-3 h-10 w-full rounded-lg border border-[#E4E6EB] px-3 text-[14px] outline-none"
            />
            <p className="mb-2 text-[13px] font-medium text-[#101828]">Message</p>
            <textarea
              value={message}
              onChange={(e) =>
                setMessage(e.target.value.slice(0, smsLimit * 3))
              }
              rows={5}
              placeholder="Write your message"
              className="w-full resize-none rounded-lg border border-[#E4E6EB] px-3 py-2.5 text-[14px] outline-none"
            />
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {placeholders.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => insertChip(chip)}
                    className="rounded-full border border-[#E4E6EB] bg-[#F9FAFB] px-2.5 py-1 text-[12px] text-[#475467]"
                  >
                    + {chip.replace(/_/g, " ")}
                  </button>
                ))}
              </div>
              <p className="text-[12px] text-[#98A2B3]">
                {message.length} / {smsLimit}
                {smsPricing?.cost_per_segment_ngn
                  ? ` · ₦${smsPricing.cost_per_segment_ngn}/SMS`
                  : ""}
              </p>
            </div>
          </div>

          <div className="space-y-3 border-t border-[#E4E6EB] pt-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="flex items-center gap-2 text-[13px] text-[#475467]">
                <input
                  type="checkbox"
                  checked={sendLater}
                  onChange={(e) => setSendLater(e.target.checked)}
                  className="size-4 accent-primary"
                />
                Send later
              </label>
              <Button
                type="button"
                disabled={sending}
                onClick={() => void handleSend()}
                className="h-10 rounded-lg bg-primary px-4 text-[14px] font-medium text-white hover:bg-primary/90"
              >
                <Send className="size-4" />
                {sending ? "Sending…" : sendLater ? "Schedule" : "Send now"}
              </Button>
            </div>
            {sendLater ? (
              <input
                type="datetime-local"
                value={scheduledAt}
                onChange={(e) => setScheduledAt(e.target.value)}
                className="h-10 w-full rounded-lg border border-[#E4E6EB] px-3 text-[14px] outline-none"
              />
            ) : null}
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-[#E4E6EB] bg-white p-5">
        <h2 className="text-[15px] font-semibold text-[#101828]">
          Recent quick sends
        </h2>
        {historyLoading && history.length === 0 ? (
          <div className="mt-4 space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-16 w-full rounded-xl" />
            ))}
          </div>
        ) : history.length ? (
          <ul className="mt-4 space-y-3">
            {history.map((item) => (
              <li
                key={item.id}
                className="rounded-xl border border-[#F2F4F7] px-3 py-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-[13px] font-medium text-[#101828]">
                    {item.recipient_label}
                  </p>
                  <p className="shrink-0 text-[11px] text-[#98A2B3]">
                    {item.sent_at || item.created_at
                      ? new Date(
                          item.sent_at || item.created_at || "",
                        ).toLocaleString()
                      : item.status}
                  </p>
                </div>
                <p className="mt-1 line-clamp-2 text-[12px] text-[#667085]">
                  {item.subject || item.title || item.message || "—"}
                </p>
                <p className="mt-1 text-[12px] text-[#475467]">
                  {(item.channels || []).map(channelLabel).join(", ")} ·{" "}
                  {item.status}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-8 text-center text-[13px] text-[#667085]">
            {NOTIFICATION_DESIGN_DEFAULTS.quickSendHistoryEmptyHint}
          </p>
        )}
      </section>
    </div>
  );
}
