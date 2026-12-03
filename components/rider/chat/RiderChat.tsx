"use client";

import { ChatEmojiPicker } from "@/components/rider/chat/ChatEmojiPicker";
import { ChatMessageBody } from "@/components/rider/chat/ChatMessageBody";
import { userAvatarTone } from "@/components/user/userView";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { getInitialsFromName } from "@/lib/riderDisplay";
import {
  formatChatSentAt,
  getActiveChatThread,
  isAdminChatMessage,
} from "@/lib/riderChatDisplay";
import { cn } from "@/lib/utils";
import { useAccountStore } from "@/store/useAccountStore";
import { useRiderChatStore } from "@/store/useRiderChatStore";
import { useRiderStore } from "@/store/useRiderStore";
import {
  ChevronLeft,
  Image as ImageIcon,
  Loader2,
  Mic,
  Phone,
  Search,
  Send,
  X,
} from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import * as React from "react";
import { toast } from "sonner";
import { useDebounce } from "use-debounce";

function RiderAvatar({
  name,
  src,
  className,
}: {
  name: string;
  src?: string | null;
  className?: string;
}) {
  const tone = userAvatarTone(name);
  return (
    <Avatar className={cn("size-8 shrink-0", className)}>
      {src ? <AvatarImage src={src} alt={name} /> : null}
      <AvatarFallback
        className="text-[12px] font-semibold"
        style={{ backgroundColor: tone.bg, color: tone.text }}
      >
        {getInitialsFromName(name)}
      </AvatarFallback>
    </Avatar>
  );
}

export default function RiderChat() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const riderIdParam = searchParams.get("riderId");

  const [search, setSearch] = React.useState("");
  const [debouncedSearch] = useDebounce(search, 400);
  const [messageSearchOpen, setMessageSearchOpen] = React.useState(false);
  const [messageSearch, setMessageSearch] = React.useState("");
  const [debouncedMessageSearch] = useDebounce(messageSearch, 400);
  const [draft, setDraft] = React.useState("");
  const [emojiOpen, setEmojiOpen] = React.useState(false);
  const draftInputRef = React.useRef<HTMLInputElement>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const mediaRecorderRef = React.useRef<MediaRecorder | null>(null);
  const mediaStreamRef = React.useRef<MediaStream | null>(null);
  const voiceChunksRef = React.useRef<Blob[]>([]);
  const recordStartedAtRef = React.useRef(0);
  const recordTimerRef = React.useRef<number | null>(null);
  const [isRecording, setIsRecording] = React.useState(false);
  const [recordSeconds, setRecordSeconds] = React.useState(0);
  const [mobileThreadOpen, setMobileThreadOpen] = React.useState(
    Boolean(riderIdParam),
  );
  const hasAutoSelectedConversation = React.useRef(false);

  const fetchAccountSettings = useAccountStore((s) => s.fetchAccountSettings);
  const accountId = useAccountStore((s) => s.account?.id);
  const singleRider = useRiderStore((s) => s.singleRider);
  const fetchRiderDetail = useRiderStore((s) => s.fetchRiderDetail);

  const {
    conversations,
    threadByDeliveryId,
    messagesByDeliveryId,
    activeDeliveryId,
    loadingConversations,
    loadingMessages,
    sendingMessage,
    conversationsError,
    messagesError,
    fetchConversations,
    fetchMessages,
    openRiderChat,
    sendMessage,
    markConversationRead,
    startCall,
    setActiveDeliveryId,
  } = useRiderChatStore();

  React.useEffect(() => {
    void fetchAccountSettings();
  }, [fetchAccountSettings]);

  React.useEffect(() => {
    void fetchConversations({ search: debouncedSearch, per_page: 20 });
  }, [debouncedSearch, fetchConversations]);

  React.useEffect(() => {
    const riderId = Number(riderIdParam);
    if (!Number.isFinite(riderId) || riderId <= 0) return;
    void openRiderChat(riderId).then((ok) => {
      if (ok) setMobileThreadOpen(true);
      else toast.error("Could not open chat for this rider");
    });
  }, [riderIdParam, openRiderChat]);

  React.useEffect(() => {
    if (hasAutoSelectedConversation.current || loadingConversations) return;
    if (riderIdParam) return;
    if (
      typeof window !== "undefined" &&
      !window.matchMedia("(min-width: 768px)").matches
    ) {
      return;
    }

    const first = conversations[0];
    if (!first || activeDeliveryId != null) return;

    hasAutoSelectedConversation.current = true;
    setActiveDeliveryId(first.plenti_delivery_id);
  }, [
    activeDeliveryId,
    conversations,
    loadingConversations,
    riderIdParam,
    setActiveDeliveryId,
  ]);

  const lastMessageQueryRef = React.useRef<{
    deliveryId: number | null;
    search: string;
  }>({ deliveryId: null, search: "" });

  React.useEffect(() => {
    if (activeDeliveryId == null || accountId == null) return;
    const query = messageSearchOpen ? debouncedMessageSearch.trim() : "";
    const last = lastMessageQueryRef.current;
    const cached = messagesByDeliveryId[activeDeliveryId];
    if (
      cached &&
      last.deliveryId === activeDeliveryId &&
      last.search === query
    ) {
      return;
    }
    lastMessageQueryRef.current = { deliveryId: activeDeliveryId, search: query };
    void fetchMessages(activeDeliveryId, query);
  }, [
    activeDeliveryId,
    accountId,
    fetchMessages,
    messagesByDeliveryId,
    messageSearchOpen,
    debouncedMessageSearch,
  ]);

  const activeConversation = React.useMemo(() => {
    if (activeDeliveryId == null) return null;
    return (
      conversations.find((c) => c.plenti_delivery_id === activeDeliveryId) ??
      null
    );
  }, [activeDeliveryId, conversations]);

  const activeThread = React.useMemo(() => {
    if (activeDeliveryId == null) return null;
    return getActiveChatThread(activeDeliveryId, conversations, threadByDeliveryId);
  }, [activeDeliveryId, conversations, threadByDeliveryId]);

  const messages =
    activeDeliveryId != null ? (messagesByDeliveryId[activeDeliveryId] ?? []) : [];
  const messagesScrollRef = React.useRef<HTMLDivElement>(null);
  const lastMessage = messages[messages.length - 1];

  React.useEffect(() => {
    // Scroll only the message list; scrollIntoView would also scroll the page
    // and push the chat header under the tabs.
    const el = messagesScrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [activeDeliveryId, messages.length, lastMessage?.id, lastMessage?.sent_at]);

  const messageContext = React.useMemo(
    () => ({
      adminUserId: accountId ?? null,
      riderId: activeThread?.rider?.id ?? activeConversation?.rider?.id ?? null,
      customerId: activeThread?.customer?.id ?? activeConversation?.customer?.id ?? null,
    }),
    [accountId, activeConversation, activeThread],
  );

  const handleSelectConversation = (deliveryId: number) => {
    setMessageSearch("");
    setMessageSearchOpen(false);
    setActiveDeliveryId(deliveryId);
    setMobileThreadOpen(true);
    void markConversationRead(deliveryId);
  };

  const handleBackToList = () => {
    setMobileThreadOpen(false);
    setMessageSearch("");
    setMessageSearchOpen(false);
    setEmojiOpen(false);
    if (riderIdParam) router.replace("/rider/chat");
  };

  const insertEmoji = (emoji: string) => {
    const input = draftInputRef.current;
    const start = input?.selectionStart ?? draft.length;
    const end = input?.selectionEnd ?? draft.length;
    const next = `${draft.slice(0, start)}${emoji}${draft.slice(end)}`;
    setDraft(next);
    setEmojiOpen(false);
    requestAnimationFrame(() => {
      input?.focus();
      const cursor = start + emoji.length;
      input?.setSelectionRange(cursor, cursor);
    });
  };

  const stopRecordTimer = () => {
    if (recordTimerRef.current != null) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
  };

  const stopMediaTracks = () => {
    mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
    mediaStreamRef.current = null;
  };

  const cancelRecording = () => {
    const recorder = mediaRecorderRef.current;
    if (recorder) recorder.onstop = null;
    if (recorder && recorder.state !== "inactive") recorder.stop();
    mediaRecorderRef.current = null;
    stopMediaTracks();
    stopRecordTimer();
    voiceChunksRef.current = [];
    setIsRecording(false);
    setRecordSeconds(0);
  };

  const startRecording = async () => {
    if (activeDeliveryId == null || sendingMessage || isRecording) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      const types = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"];
      const mimeType = types.find((type) => MediaRecorder.isTypeSupported(type));
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);
      voiceChunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) voiceChunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        void (async () => {
          const blob = new Blob(voiceChunksRef.current, {
            type: recorder.mimeType || "audio/webm",
          });
          stopMediaTracks();
          mediaRecorderRef.current = null;
          if (blob.size < 1 || activeDeliveryId == null) return;
          const extension = blob.type.includes("mp4") ? "m4a" : "webm";
          const file = new File([blob], `voice-note.${extension}`, {
            type: blob.type || "audio/webm",
          });
          const duration = Math.max(
            1,
            Math.round((Date.now() - recordStartedAtRef.current) / 1000),
          );
          const ok = await sendMessage(activeDeliveryId, undefined, file, duration);
          if (!ok) toast.error("Failed to send voice message");
        })();
      };
      recorder.start();
      mediaRecorderRef.current = recorder;
      recordStartedAtRef.current = Date.now();
      setRecordSeconds(0);
      setIsRecording(true);
      recordTimerRef.current = window.setInterval(() => {
        setRecordSeconds(
          Math.floor((Date.now() - recordStartedAtRef.current) / 1000),
        );
      }, 250);
    } catch {
      toast.error("Microphone access is required to record a voice note");
    }
  };

  const stopRecordingAndSend = () => {
    stopRecordTimer();
    setIsRecording(false);
    setRecordSeconds(0);
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      if (recorder.state === "recording") recorder.requestData();
      recorder.stop();
    }
  };

  React.useEffect(() => {
    return () => {
      cancelRecording();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSend = async () => {
    if (activeDeliveryId == null || !draft.trim() || sendingMessage) return;
    const text = draft.trim();
    setDraft("");
    const ok = await sendMessage(activeDeliveryId, text);
    if (!ok) {
      setDraft(text);
      toast.error("Failed to send message");
    }
  };

  const headerRider = activeThread?.rider ?? activeConversation?.rider;
  React.useEffect(() => {
    if (!headerRider?.id) return;
    if (
      singleRider?.id === headerRider.id &&
      (singleRider.phone || singleRider.phone_number)
    ) {
      return;
    }
    void fetchRiderDetail(headerRider.id);
  }, [
    headerRider?.id,
    singleRider?.id,
    singleRider?.phone,
    singleRider?.phone_number,
    fetchRiderDetail,
  ]);

  const orderNumber =
    activeThread?.order_number || activeConversation?.order_number || "Order";
  const customerName =
    activeThread?.customer?.name || activeConversation?.customer?.name || "-";
  const customerPhone =
    activeThread?.customer?.phone_number || activeThread?.customer?.phone || "";

  const dayLabel = (iso: string) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    const now = new Date();
    const startOf = (x: Date) =>
      new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
    const diff = Math.round((startOf(now) - startOf(d)) / 86400000);
    if (diff === 0) return "Today";
    if (diff === 1) return "Yesterday";
    return d.toLocaleDateString("en-US", { month: "long", day: "numeric" });
  };

  return (
    <div className="flex h-[calc(100dvh-11rem)] flex-col overflow-hidden rounded-xl border border-[#E4E6EB] bg-white md:h-[calc(100dvh-14.5rem)]">
      <div className="flex h-full min-h-0 flex-1">
        {/* Conversation list */}
        <div
          className={cn(
            "h-full min-h-0 w-full shrink-0 flex-col border-[#E4E6EB] md:w-[250px] md:border-r",
            mobileThreadOpen ? "hidden md:flex" : "flex",
          )}
        >
          <div className="border-b border-[#E4E6EB] p-3">
            <div className="flex h-10 items-center gap-2 rounded-lg border border-[#E4E6EB] bg-white px-3">
              <Search className="size-4 shrink-0 text-[#98A2B3]" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search riders"
                className="h-9 border-0 p-0 text-[13px] shadow-none placeholder:text-[#98A2B3] focus-visible:ring-0"
              />
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            {loadingConversations ? (
              <div className="space-y-3 p-4">
                {Array.from({ length: 8 }).map((_, idx) => (
                  <div key={idx} className="flex items-center gap-3">
                    <Skeleton className="size-9 rounded-full" />
                    <div className="flex-1 space-y-2">
                      <Skeleton className="h-3.5 w-28" />
                      <Skeleton className="h-3 w-40" />
                    </div>
                  </div>
                ))}
              </div>
            ) : conversationsError ? (
              <p className="px-4 py-8 text-center text-[13px] text-[#667085]">
                {conversationsError}
              </p>
            ) : conversations.length === 0 ? (
              <p className="px-4 py-8 text-center text-[13px] text-[#667085]">
                {debouncedSearch.trim() ? "No conversations found" : "No conversations yet"}
              </p>
            ) : (
              conversations.map((conversation) => {
                const isActive = conversation.plenti_delivery_id === activeDeliveryId;
                const riderName = conversation.rider?.name ?? "Rider";
                return (
                  <button
                    key={conversation.conversation_id}
                    type="button"
                    onClick={() => handleSelectConversation(conversation.plenti_delivery_id)}
                    className={cn(
                      "flex w-full items-start gap-2.5 border-b border-[#F2F4F7] px-3 py-2.5 text-left transition-colors",
                      isActive ? "bg-[#EEF4FF]" : "hover:bg-[#F9FAFB]",
                    )}
                  >
                    <RiderAvatar
                      name={riderName}
                      src={conversation.rider?.avatar}
                      className="mt-0.5"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-[13px] font-semibold text-[#101828]">
                          {riderName}
                        </p>
                        <span className="shrink-0 text-[11px] text-[#98A2B3]">
                          {formatChatSentAt(conversation.last_message_at)}
                        </span>
                      </div>
                      <div className="mt-0.5 flex items-center justify-between gap-2">
                        <p className="truncate text-[12px] text-[#667085]">
                          {conversation.last_message_preview}
                        </p>
                        {conversation.unread_count > 0 ? (
                          <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-[#101828] text-[10px] font-semibold text-white">
                            {conversation.unread_count}
                          </span>
                        ) : null}
                      </div>
                      {conversation.order_number ? (
                        <p className="mt-0.5 text-[11px] text-[#98A2B3]">
                          {conversation.order_number}
                        </p>
                      ) : null}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Thread */}
        <div
          className={cn(
            "h-full min-h-0 min-w-0 flex-1 flex-col",
            mobileThreadOpen ? "flex" : "hidden md:flex",
          )}
        >
          {headerRider ? (
            <>
              <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[#E4E6EB] px-4 py-3">
                <div className="flex min-w-0 items-center gap-3">
                  <button
                    type="button"
                    aria-label="Back to conversations"
                    onClick={handleBackToList}
                    className="-ml-1 flex size-9 shrink-0 items-center justify-center rounded-full hover:bg-[#F2F4F7] md:hidden"
                  >
                    <ChevronLeft className="size-5 text-[#101828]" />
                  </button>
                  <RiderAvatar name={headerRider.name} src={headerRider.avatar} />
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-semibold text-[#101828]">
                      {headerRider.name}
                    </p>
                    <p className="truncate text-[11px] text-[#027A48]">
                      {["On delivery", orderNumber !== "Order" ? orderNumber : null, headerRider.last_seen_label]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    aria-label="Call rider"
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#E4E6EB] bg-white px-3 text-[13px] font-medium text-[#344054] hover:bg-[#F9FAFB]"
                    onClick={async () => {
                      if (activeDeliveryId == null) return;
                      const res = await startCall(activeDeliveryId);
                      if (res.ok) toast.success(res.message ?? "Calling rider");
                      else toast.error(res.message ?? "Could not start call");
                    }}
                  >
                    <Phone className="size-3.5" />
                    Call
                  </button>
                  {headerRider?.id ? (
                    <button
                      type="button"
                      className="inline-flex h-8 items-center rounded-lg border border-[#E4E6EB] bg-white px-3 text-[13px] font-medium text-[#344054] hover:bg-[#F9FAFB]"
                      onClick={() => router.push(`/rider/${headerRider.id}`)}
                    >
                      Profile
                    </button>
                  ) : null}
                  <button
                    type="button"
                    aria-label={messageSearchOpen ? "Close message search" : "Search in conversation"}
                    aria-pressed={messageSearchOpen}
                    onClick={() => {
                      setMessageSearchOpen((open) => {
                        if (open) setMessageSearch("");
                        return !open;
                      });
                    }}
                    className={cn(
                      "flex size-8 items-center justify-center rounded-lg border border-[#E4E6EB] text-[#667085] hover:bg-[#F9FAFB]",
                      messageSearchOpen && "bg-[#EEF4FF] text-primary",
                    )}
                  >
                    <Search className="size-4" />
                  </button>
                </div>
              </div>

              {messageSearchOpen ? (
                <div className="shrink-0 border-b border-[#E4E6EB] px-4 py-3">
                  <div className="flex h-10 items-center gap-2 rounded-lg border border-[#E4E6EB] bg-white px-3">
                    <Search className="size-4 shrink-0 text-[#98A2B3]" />
                    <Input
                      value={messageSearch}
                      onChange={(e) => setMessageSearch(e.target.value)}
                      placeholder="Search messages"
                      autoFocus
                      className="h-9 border-0 p-0 text-[13px] shadow-none placeholder:text-[#98A2B3] focus-visible:ring-0"
                    />
                    {messageSearch ? (
                      <button
                        type="button"
                        aria-label="Clear message search"
                        onClick={() => setMessageSearch("")}
                        className="flex size-7 items-center justify-center rounded-full text-[#98A2B3] hover:bg-[#F2F4F7]"
                      >
                        <X className="size-4" />
                      </button>
                    ) : null}
                  </div>
                </div>
              ) : null}

              <div
                ref={messagesScrollRef}
                className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain bg-[#F0F2F5] px-4 py-4"
              >
                {loadingMessages ? (
                  <div className="flex h-full flex-col items-center justify-center gap-3">
                    <Loader2 className="size-7 animate-spin text-primary" />
                    <p className="text-[13px] text-[#667085]">Loading messages…</p>
                  </div>
                ) : messagesError ? (
                  <p className="text-center text-[13px] text-[#667085]">{messagesError}</p>
                ) : messages.length === 0 ? (
                  <p className="text-center text-[13px] text-[#667085]">
                    {debouncedMessageSearch.trim()
                      ? "No matching messages"
                      : "No messages yet. Start the conversation."}
                  </p>
                ) : (
                  messages.map((message, index) => {
                    const label = dayLabel(message.sent_at);
                    const prevLabel = index > 0 ? dayLabel(messages[index - 1].sent_at) : null;
                    const showDay = label && label !== prevLabel;
                    const isSystem = message.sender_type?.toLowerCase() === "system";
                    const outgoing = !isSystem && isAdminChatMessage(message, messageContext);
                    const time = formatChatSentAt(message.sent_at);
                    const kindOf = (m: (typeof messages)[number]) =>
                      m.sender_type?.toLowerCase() === "system"
                        ? "system"
                        : isAdminChatMessage(m, messageContext)
                          ? "out"
                          : "in";
                    const next = messages[index + 1];
                    const showMeta =
                      !isSystem &&
                      (!next ||
                        kindOf(next) !== kindOf(message) ||
                        dayLabel(next.sent_at) !== label);

                    return (
                      <React.Fragment key={message.id}>
                        {showDay ? (
                          <p className="py-0.5 text-[12px] font-medium text-[#667085]">
                            {label}
                          </p>
                        ) : null}
                        {isSystem ? (
                          <div className="flex justify-start">
                            <div className="max-w-[85%] rounded-lg border border-[#FEDF89] bg-[#FEF0C7] px-3 py-2 text-[12px] text-[#101828] sm:max-w-[75%]">
                              <p className="text-[12px] font-semibold text-[#101828]">System</p>
                              <div className="break-words leading-relaxed">
                                <ChatMessageBody message={message} />
                              </div>
                            </div>
                          </div>
                        ) : outgoing ? (
                          <div className="flex justify-end">
                            <div className="max-w-[85%] sm:max-w-[70%]">
                              <div className="break-words rounded-xl bg-primary px-3.5 py-2 text-[12px] leading-relaxed text-white">
                                <ChatMessageBody message={message} outgoing />
                              </div>
                              {showMeta ? (
                                <p className="mt-1 pr-1 text-right text-[11px] text-[#98A2B3]">
                                  {time}
                                  {message.is_read ? " · Seen" : ""}
                                </p>
                              ) : null}
                            </div>
                          </div>
                        ) : (
                          <div className="flex justify-start">
                            <div className="min-w-0 max-w-[85%] sm:max-w-[70%]">
                              {message.sender_type === "customer" ? (
                                <p className="mb-1 ml-1 text-[11px] font-medium text-[#667085]">
                                  {message.sender_name}
                                </p>
                              ) : null}
                              <div className="break-words rounded-xl border border-[#E4E6EB] bg-white px-3.5 py-2 text-[12px] leading-relaxed text-[#101828]">
                                <ChatMessageBody message={message} />
                              </div>
                              {showMeta ? (
                                <p className="ml-1 mt-1 text-[11px] text-[#98A2B3]">
                                  {time}
                                  {message.is_read ? " · Seen" : ""}
                                </p>
                              ) : null}
                            </div>
                          </div>
                        )}
                      </React.Fragment>
                    );
                  })
                )}
              </div>

              <div className="shrink-0 border-t border-[#E4E6EB] bg-white px-4 py-3">
                <div className="mb-2.5 flex flex-wrap gap-1.5">
                  {[
                    "I'll call the customer now",
                    "Wait 10 more minutes",
                    "Bring it back to the warehouse",
                  ].map((quick) => (
                    <button
                      key={quick}
                      type="button"
                      onClick={() => {
                        setDraft(quick);
                        draftInputRef.current?.focus();
                      }}
                      className="rounded-full border border-[#E4E6EB] bg-white px-3 py-1 text-[12px] text-[#344054] hover:bg-[#F9FAFB]"
                    >
                      {quick}
                    </button>
                  ))}
                </div>
                <form
                  className="flex min-w-0 items-center gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (isRecording) stopRecordingAndSend();
                    else void handleSend();
                  }}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*,application/pdf,audio/*,.m4a,.mp3,.wav,.webm"
                    className="hidden"
                    onChange={async (event) => {
                      const file = event.target.files?.[0];
                      event.target.value = "";
                      if (!file || activeDeliveryId == null || sendingMessage) return;
                      const ok = await sendMessage(
                        activeDeliveryId,
                        draft.trim() || undefined,
                        file,
                      );
                      if (ok) setDraft("");
                      else toast.error("Failed to send attachment");
                    }}
                  />
                  <button
                    type="button"
                    aria-label="Attach file"
                    disabled={sendingMessage || isRecording}
                    className="flex size-10 shrink-0 items-center justify-center rounded-lg text-[#667085] hover:bg-[#F2F4F7] disabled:opacity-50"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <ImageIcon className="size-5" />
                  </button>
                  <div className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-lg border border-[#E4E6EB] bg-white px-3">
                    {isRecording ? (
                      <p className="min-w-0 flex-1 truncate text-[13px] font-medium text-[#E71D36]">
                        Recording {Math.floor(recordSeconds / 60)}:
                        {String(recordSeconds % 60).padStart(2, "0")}
                      </p>
                    ) : (
                      <Input
                        ref={draftInputRef}
                        value={draft}
                        onChange={(e) => setDraft(e.target.value)}
                        placeholder={`Message ${headerRider.name.split(" ")[0] ?? "rider"}`}
                        disabled={sendingMessage}
                        className="h-9 min-w-0 flex-1 border-0 px-0 text-[13px] shadow-none placeholder:text-[#98A2B3] focus-visible:ring-0"
                      />
                    )}
                    {isRecording ? (
                      <button
                        type="button"
                        aria-label="Cancel recording"
                        className="shrink-0 text-[#667085] hover:text-[#E71D36]"
                        onClick={cancelRecording}
                      >
                        <X className="size-4" />
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          aria-label="Record voice note"
                          disabled={sendingMessage}
                          className="shrink-0 text-[#667085] hover:text-primary disabled:opacity-50"
                          onClick={() => void startRecording()}
                        >
                          <Mic className="size-4" />
                        </button>
                        <ChatEmojiPicker
                          open={emojiOpen}
                          onOpenChange={setEmojiOpen}
                          disabled={sendingMessage}
                          onSelect={insertEmoji}
                        />
                      </>
                    )}
                  </div>
                  <button
                    type="submit"
                    aria-label="Send message"
                    disabled={sendingMessage || (!isRecording && !draft.trim())}
                    className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary text-white hover:opacity-90 disabled:opacity-50"
                  >
                    {sendingMessage ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Send className="size-4" />
                    )}
                  </button>
                </form>
              </div>
            </>
          ) : (
            <div className="flex flex-1 items-center justify-center px-4 text-center text-[13px] text-[#667085]">
              {loadingConversations
                ? "Loading conversations…"
                : "Select a conversation to start chatting"}
            </div>
          )}
        </div>

        {/* Order panel */}
        {headerRider ? (
          <aside className="hidden h-full min-h-0 w-[250px] shrink-0 flex-col overflow-y-auto overscroll-contain border-l border-[#E4E6EB] bg-white p-4 lg:flex">
            <p className="text-[14px] font-semibold text-[#101828]">{orderNumber}</p>
            <span className="mt-2 inline-flex w-fit items-center gap-1.5 rounded-md bg-[#EEF4FF] px-2 py-0.5 text-[12px] font-medium text-primary">
              <span className="size-1.5 rounded-full bg-primary" />
              In Transit
            </span>
            <dl className="mt-4 text-[13px]">
              {[
                { label: "Customer", value: customerName },
                { label: "Phone", value: customerPhone || "-" },
                { label: "Address", value: "-" },
                { label: "Items", value: "-" },
                { label: "Paid", value: "-" },
              ].map((row) => (
                <div
                  key={row.label}
                  className="flex items-start justify-between gap-3 border-b border-[#F2F4F7] py-2.5 last:border-0"
                >
                  <dt className="shrink-0 text-[#667085]">{row.label}</dt>
                  <dd className="min-w-0 break-words text-right font-medium text-[#101828]">
                    {row.value}
                  </dd>
                </div>
              ))}
            </dl>
            <div className="mt-auto space-y-2 pt-4">
              {customerPhone ? (
                <a
                  href={`tel:${customerPhone}`}
                  className="flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-[#E4E6EB] text-[13px] font-medium text-[#344054] hover:bg-[#F9FAFB]"
                >
                  <Phone className="size-4" />
                  Call customer
                </a>
              ) : (
                <button
                  type="button"
                  disabled
                  className="flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-[#E4E6EB] text-[13px] font-medium text-[#344054] opacity-60"
                >
                  <Phone className="size-4" />
                  Call customer
                </button>
              )}
              {activeConversation?.order_id ? (
                <button
                  type="button"
                  className="h-10 w-full rounded-lg border border-[#E4E6EB] text-[13px] font-medium text-[#344054] hover:bg-[#F9FAFB]"
                  onClick={() => router.push(`/order/${activeConversation.order_id}`)}
                >
                  Open order
                </button>
              ) : null}
            </div>
          </aside>
        ) : null}
      </div>
    </div>
  );
}
