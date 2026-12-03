"use client";

import { ChatEmojiPicker } from "@/components/rider/chat/ChatEmojiPicker";
import { ChatMessageBody } from "@/components/rider/chat/ChatMessageBody";
import { ConversationAvatar } from "@/components/rider/chat/ConversationAvatar";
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
  CheckCheck,
  ChevronLeft,
  Loader2,
  Mic,
  Send,
  Paperclip,
  Search,
  X,
} from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import * as React from "react";
import { toast } from "sonner";
import { useDebounce } from "use-debounce";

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
  const messagesEndRef = React.useRef<HTMLDivElement>(null);
  const lastMessage = messages[messages.length - 1];

  React.useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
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

  return (
    <div className="bg-white rounded-xl border border-[#EAECF0] overflow-hidden flex flex-col h-[calc(100dvh-11rem)] md:h-[calc(100dvh-14.5rem)]">
      <div className="flex flex-1 min-h-0 h-full">
        <div
          className={cn(
            "w-full md:max-w-[340px] shrink-0 md:border-r border-[#EAECF0] flex-col min-h-0 h-full",
            mobileThreadOpen ? "hidden md:flex" : "flex",
          )}
        >
          <div className="p-4 border-b border-[#EAECF0]">
            <div className="border border-[#EAECF0] rounded-xl h-11 flex items-center gap-2 px-3 bg-white">
              <Search className="size-4 text-[#98A2B3] shrink-0" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search"
                className="border-0 shadow-none h-9 p-0 focus-visible:ring-0 placeholder:text-[#98A2B3]"
              />
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
            {loadingConversations ? (
              <div className="p-4 space-y-3">
                {Array.from({ length: 8 }).map((_, idx) => (
                  <div key={idx} className="flex items-center gap-3">
                    <Skeleton className="size-12 rounded-full" />
                    <div className="flex-1 space-y-2">
                      <Skeleton className="h-4 w-32" />
                      <Skeleton className="h-3 w-48" />
                    </div>
                  </div>
                ))}
              </div>
            ) : conversationsError ? (
              <p className="px-4 py-8 text-sm text-center text-[#667085]">
                {conversationsError}
              </p>
            ) : conversations.length === 0 ? (
              <p className="px-4 py-8 text-sm text-center text-[#667085]">
                {debouncedSearch.trim()
                  ? "No conversations found"
                  : "No conversations yet"}
              </p>
            ) : (
              conversations.map((conversation) => {
                const isActive =
                  conversation.plenti_delivery_id === activeDeliveryId;
                return (
                  <button
                    key={conversation.conversation_id}
                    type="button"
                    onClick={() =>
                      handleSelectConversation(conversation.plenti_delivery_id)
                    }
                    className={cn(
                      "w-full flex items-center gap-3 px-4 py-3.5 text-left transition-colors border-b border-[#F2F4F7]",
                      isActive ? "bg-[#F2F4F7]" : "hover:bg-[#F9FAFB]",
                    )}
                  >
                    <ConversationAvatar
                      conversation={conversation}
                      // showOnlineDot={isActive}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-semibold text-sm text-[#101928] truncate">
                          {conversation.rider?.name ?? "Rider"}
                        </p>
                        <div className="flex items-center gap-1 shrink-0">
                          {conversation.unread_count === 0 ? (
                            <CheckCheck className="size-4 text-primary" />
                          ) : null}
                          <span className="text-xs text-[#98A2B3]">
                            {formatChatSentAt(conversation.last_message_at)}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-2 mt-0.5">
                        <p className="text-xs text-[#667085] truncate">
                          {conversation.last_message_preview}
                        </p>
                        {conversation.unread_count > 0 ? (
                          <span className="min-w-5 h-5 px-1.5 rounded-full bg-primary text-white text-[10px] font-semibold flex items-center justify-center shrink-0">
                            {conversation.unread_count}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        <div
          className={cn(
            "flex-1 flex-col min-w-0 min-h-0 h-full",
            mobileThreadOpen ? "flex" : "hidden md:flex",
          )}
        >
          {headerRider ? (
            <>
              <div className="flex items-center justify-between gap-2 sm:gap-4 px-3 py-3 sm:px-5 sm:py-4 border-b border-[#EAECF0] shrink-0">
                <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                  <button
                    type="button"
                    aria-label="Back to conversations"
                    onClick={handleBackToList}
                    className="md:hidden size-9 rounded-full hover:bg-[#F2F4F7] flex items-center justify-center shrink-0 -ml-1"
                  >
                    <ChevronLeft className="size-5 text-[#101928]" />
                  </button>
                  <Avatar className="size-10 sm:size-11 shrink-0">
                    {headerRider.avatar ? (
                      <AvatarImage src={headerRider.avatar} alt={headerRider.name} />
                    ) : null}
                    <AvatarFallback className="bg-primary text-white text-sm font-semibold">
                      {getInitialsFromName(headerRider.name)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <p className="font-semibold text-[#101928] truncate">
                      {headerRider.name}
                    </p>
                    <p className="text-xs text-[#667085] truncate">
                      {[
                        "On delivery",
                        activeThread?.order_number || activeConversation?.order_number,
                        headerRider.last_seen_label,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1 sm:gap-2 text-[#667085] shrink-0">
                  <button
                    type="button"
                    aria-label="Call rider"
                    className="h-9 rounded-lg px-3 text-[13px] font-medium text-primary hover:bg-[#F2F4F7]"
                    onClick={async () => {
                      if (activeDeliveryId == null) return;
                      const res = await startCall(activeDeliveryId);
                      if (res.ok) toast.success(res.message ?? "Calling rider");
                      else toast.error(res.message ?? "Could not start call");
                    }}
                  >
                    Call
                  </button>
                  {headerRider?.id ? (
                    <button
                      type="button"
                      className="h-9 rounded-lg px-3 text-[13px] font-medium text-primary hover:bg-[#F2F4F7]"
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
                    className={`size-10 rounded-full hover:bg-[#F2F4F7] flex items-center justify-center ${
                      messageSearchOpen ? "bg-[#F2F4F7] text-[#0B1E66]" : ""
                    }`}
                  >
                    <Search className="size-5" />
                  </button>
                  {/* <button
                    type="button"
                    aria-label="More options"
                    className="size-10 rounded-full hover:bg-[#F2F4F7] flex items-center justify-center"
                  >
                    <MoreVertical className="size-5" />
                  </button> */}
                </div>
              </div>

              {messageSearchOpen ? (
                <div className="px-3 py-3 sm:px-5 border-b border-[#EAECF0] shrink-0">
                  <div className="border border-[#EAECF0] rounded-xl h-11 flex items-center gap-2 px-3 bg-white">
                    <Search className="size-4 text-[#98A2B3] shrink-0" />
                    <Input
                      value={messageSearch}
                      onChange={(e) => setMessageSearch(e.target.value)}
                      placeholder="Search messages"
                      autoFocus
                      className="border-0 shadow-none h-9 p-0 focus-visible:ring-0 placeholder:text-[#98A2B3]"
                    />
                    {messageSearch ? (
                      <button
                        type="button"
                        aria-label="Clear message search"
                        onClick={() => setMessageSearch("")}
                        className="size-7 rounded-full hover:bg-[#F2F4F7] flex items-center justify-center text-[#98A2B3]"
                      >
                        <X className="size-4" />
                      </button>
                    ) : null}
                  </div>
                </div>
              ) : null}

              <div className="flex-1 overflow-y-auto px-3 py-4 sm:px-5 sm:py-6 space-y-4 bg-[#FCFCFD]">
                {loadingMessages ? (
                  <div className="flex flex-col items-center justify-center h-full gap-3">
                    <Loader2 className="size-8 animate-spin text-[#0B1E66]" />
                    <p className="text-sm text-[#667085]">Loading messages…</p>
                  </div>
                ) : messagesError ? (
                  <p className="text-sm text-center text-[#667085]">{messagesError}</p>
                ) : messages.length === 0 ? (
                  <p className="text-sm text-center text-[#667085]">
                    {debouncedMessageSearch.trim()
                      ? "No matching messages"
                      : "No messages yet. Start the conversation."}
                  </p>
                ) : (
                  messages.map((message) => {
                    const outgoing = isAdminChatMessage(message, messageContext);
                    return outgoing ? (
                      <div key={message.id} className="flex justify-end">
                        <div className="max-w-[85%] sm:max-w-[75%]">
                          <div className="bg-[#6F91F6] text-white rounded-2xl rounded-br-md px-4 py-3 text-sm leading-relaxed break-words">
                            <ChatMessageBody message={message} outgoing />
                          </div>
                          <div className="flex items-center justify-end gap-1.5 mt-1 pr-1">
                            <span className="text-[11px] text-[#98A2B3]">
                              {formatChatSentAt(message.sent_at)}
                            </span>
                            {message.is_read ? (
                              <CheckCheck className="size-4 text-primary" />
                            ) : null}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div key={message.id} className="flex items-end gap-2 max-w-[85%] min-w-0">
                        <Avatar className="size-8 shrink-0">
                          {message.sender_type === "customer" ? null : headerRider.avatar ? (
                            <AvatarImage src={headerRider.avatar} alt={headerRider.name} />
                          ) : null}
                          <AvatarFallback
                            className={
                              message.sender_type === "customer"
                                ? "bg-[#E8EEFF] text-[#0B1E66] text-xs"
                                : "bg-primary text-white text-xs"
                            }
                          >
                            {message.sender_type === "customer"
                              ? getInitialsFromName(message.sender_name)
                              : getInitialsFromName(headerRider.name)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <p className="text-[11px] font-medium text-[#667085] mb-1 ml-1">
                            {message.sender_name}
                          </p>
                          <div className="bg-[#F2F4F7] text-[#101928] rounded-2xl rounded-bl-md px-4 py-3 text-sm leading-relaxed break-words">
                            <ChatMessageBody message={message} />
                          </div>
                          <p className="text-[11px] text-[#98A2B3] mt-1 ml-1">
                            {formatChatSentAt(message.sent_at)}
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              <div className="px-3 py-3 sm:px-5 sm:py-4 border-t border-[#EAECF0] shrink-0 bg-white">
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {[
                    "I'll call the customer now",
                    "Wait 10 more minutes",
                    "Bring it back to the warehouse",
                  ].map((quick) => (
                    <button
                      key={quick}
                      type="button"
                      onClick={() => setDraft(quick)}
                      className="rounded-full border border-[#E4E6EB] px-2.5 py-1 text-[12px] text-[#344054] hover:bg-[#F9FAFB]"
                    >
                      {quick}
                    </button>
                  ))}
                </div>
                <form
                  className="flex items-center gap-2 sm:gap-3 border border-[#EAECF0] rounded-full px-3 sm:px-4 py-2 bg-white min-w-0"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleSend();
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
                    className="text-[#667085] hover:text-primary shrink-0 disabled:opacity-50"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Paperclip className="size-5" />
                  </button>
                  {isRecording ? (
                    <p className="flex-1 min-w-0 truncate text-sm text-[#E71D36] font-medium">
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
                      className="border-0 shadow-none h-9 min-w-0 flex-1 focus-visible:ring-0 placeholder:text-[#98A2B3] px-0"
                    />
                  )}
                  {isRecording ? (
                    <button
                      type="button"
                      aria-label="Cancel recording"
                      className="text-[#667085] hover:text-[#E71D36] shrink-0"
                      onClick={cancelRecording}
                    >
                      <X className="size-5" />
                    </button>
                  ) : (
                    <ChatEmojiPicker
                      open={emojiOpen}
                      onOpenChange={setEmojiOpen}
                      disabled={sendingMessage}
                      onSelect={insertEmoji}
                    />
                  )}
                  {draft.trim() && !isRecording ? (
                    <button
                      type="submit"
                      aria-label="Send message"
                      disabled={sendingMessage}
                      className="text-[#667085] hover:text-primary shrink-0 disabled:opacity-50"
                    >
                      {sendingMessage ? (
                        <Loader2 className="size-5 animate-spin" />
                      ) : (
                        <Send className="size-5" />
                      )}
                    </button>
                  ) : (
                    <button
                      type="button"
                      aria-label={
                        isRecording ? "Stop and send voice note" : "Record voice note"
                      }
                      disabled={sendingMessage}
                      className={`shrink-0 disabled:opacity-50 ${
                        isRecording
                          ? "text-[#E71D36]"
                          : "text-[#667085] hover:text-primary"
                      }`}
                      onClick={() => {
                        if (isRecording) stopRecordingAndSend();
                        else void startRecording();
                      }}
                    >
                      {sendingMessage ? (
                        <Loader2 className="size-5 animate-spin" />
                      ) : isRecording ? (
                        <Send className="size-5" />
                      ) : (
                        <Mic className="size-5" />
                      )}
                    </button>
                  )}
                </form>
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center px-4 text-sm text-[#667085] text-center">
              {loadingConversations
                ? "Loading conversations…"
                : "Select a conversation to start chatting"}
            </div>
          )}
        </div>
        {headerRider ? (
          <aside className="hidden w-[260px] shrink-0 flex-col border-l border-[#EAECF0] bg-white p-4 lg:flex">
            <p className="text-[14px] font-semibold text-[#101828]">
              {activeThread?.order_number || activeConversation?.order_number || "Order"}
            </p>
            <p className="mt-1 text-[12px] font-medium text-[#175CD3]">In Transit</p>
            <div className="mt-4 space-y-3 text-[13px]">
              <p>
                <span className="text-[#98A2B3]">Customer </span>
                <span className="text-[#101828]">
                  {activeThread?.customer?.name || activeConversation?.customer?.name || "-"}
                </span>
              </p>
              <p>
                <span className="text-[#98A2B3]">Phone </span>
                <span className="text-[#101828]">
                  {activeThread?.customer?.phone_number ||
                    activeThread?.customer?.phone ||
                    "-"}
                </span>
              </p>
              <p>
                <span className="text-[#98A2B3]">Address </span>
                <span className="text-[#101828]">-</span>
              </p>
              <p>
                <span className="text-[#98A2B3]">Items </span>
                <span className="text-[#101828]">-</span>
              </p>
              <p>
                <span className="text-[#98A2B3]">Paid </span>
                <span className="text-[#101828]">-</span>
              </p>
            </div>
            <div className="mt-auto space-y-2 pt-4">
              <button
                type="button"
                className="h-10 w-full rounded-lg border border-[#E4E6EB] text-[13px] font-medium text-[#344054]"
              >
                Call customer
              </button>
              {activeConversation?.order_id ? (
                <button
                  type="button"
                  className="h-10 w-full rounded-lg border border-[#E4E6EB] text-[13px] font-medium text-[#344054]"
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
