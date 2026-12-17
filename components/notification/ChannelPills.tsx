"use client";

import type { ReactNode } from "react";
import { Bell, Mail, MessageSquare, Send } from "lucide-react";
import { cn } from "@/lib/utils";
import { channelLabel } from "./notificationView";

const ICONS: Record<string, ReactNode> = {
  push: <Bell className="size-3" />,
  "in_app": <Bell className="size-3" />,
  "in-app": <Bell className="size-3" />,
  sms: <MessageSquare className="size-3" />,
  email: <Mail className="size-3" />,
  whatsapp: <Send className="size-3" />,
};

export function ChannelPills({
  channels,
  className,
}: {
  channels: string | string[];
  className?: string;
}) {
  const list = Array.isArray(channels)
    ? channels
    : String(channels || "")
        .split(",")
        .map((c) => c.trim())
        .filter(Boolean);

  return (
    <div className={cn("flex flex-wrap gap-1.5", className)}>
      {list.map((channel) => {
        const key = channel.toLowerCase();
        return (
          <span
            key={channel}
            className="inline-flex items-center gap-1 rounded-md border border-[#E4E6EB] bg-[#F9FAFB] px-2 py-0.5 text-[11px] font-medium text-[#475467]"
          >
            {ICONS[key] ?? <Bell className="size-3" />}
            {channelLabel(channel)}
          </span>
        );
      })}
    </div>
  );
}

export function StatusDotPill({
  label,
  tone,
}: {
  label: string;
  tone: "success" | "warning" | "info" | "danger" | "neutral";
}) {
  const styles = {
    success: "bg-[#ECFDF3] text-[#027A48]",
    warning: "bg-[#FFFAEB] text-[#B54708]",
    info: "bg-[#EFF8FF] text-[#175CD3]",
    danger: "bg-[#FEF3F2] text-[#B42318]",
    neutral: "bg-[#F2F4F7] text-[#344054]",
  } as const;
  const dots = {
    success: "bg-[#12B76A]",
    warning: "bg-[#F79009]",
    info: "bg-[#2E90FA]",
    danger: "bg-[#F04438]",
    neutral: "bg-[#98A2B3]",
  } as const;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[12px] font-medium",
        styles[tone],
      )}
    >
      <span className={cn("size-1.5 rounded-full", dots[tone])} />
      {label}
    </span>
  );
}
