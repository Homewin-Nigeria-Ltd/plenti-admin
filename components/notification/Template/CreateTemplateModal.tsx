"use client";

import * as React from "react";
import { Bell, Mail, MessageSquare, Send, X } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type {
  CreateTemplateRequest,
  NotificationTemplate,
  TemplateChannels,
  TemplateTypes,
} from "@/types/NotificationTypes";
import { useNotificationsStore } from "@/store/useNotificationsStore";
import { cn } from "@/lib/utils";
import {
  CHANNEL_OPTIONS,
  NOTIFICATION_DESIGN_DEFAULTS,
} from "../notificationView";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit?: (data: CreateTemplateRequest) => void;
  template?: NotificationTemplate | null;
};

const CHANNEL_ICONS = {
  push: Bell,
  sms: MessageSquare,
  email: Mail,
  whatsapp: Send,
} as const;

function inferTypeFromTrigger(
  trigger: string,
  category?: string,
): TemplateTypes {
  const key = `${category || ""} ${trigger}`.toLowerCase();
  if (key.includes("promo") || key.includes("market")) return "promotional";
  if (key.includes("alert") || key.includes("system")) return "alert";
  if (key.includes("system")) return "system";
  return "transactional";
}

export default function CreateTemplateModal({
  open,
  onOpenChange,
  onSubmit,
  template,
}: Props) {
  const creatingTemplate = useNotificationsStore((s) => s.creatingTemplate);
  const getTemplateOptions = useNotificationsStore((s) => s.getTemplateOptions);
  const templateOptions = useNotificationsStore((s) => s.templateOptions);
  const testSendTemplate = useNotificationsStore((s) => s.testSendTemplate);

  const [name, setName] = React.useState("");
  const [trigger, setTrigger] = React.useState("");
  const [channels, setChannels] = React.useState<string[]>(["push"]);
  const [activeChannelTab, setActiveChannelTab] = React.useState("push");
  const [title, setTitle] = React.useState("");
  const [message, setMessage] = React.useState("");
  const [opens, setOpens] = React.useState("");
  const [quietHours, setQuietHours] = React.useState(false);
  const [testing, setTesting] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    void getTemplateOptions();
    if (template) {
      setName(template.name);
      setTrigger(template.trigger || "");
      const ch =
        template.channels?.length
          ? template.channels
          : [template.channel === "in_app" ? "push" : template.channel];
      setChannels(ch);
      setActiveChannelTab(ch[0] || "push");
      setTitle(template.title);
      setMessage(template.message);
      setQuietHours(Boolean(template.quiet_hours_enabled));
      setOpens(template.opens_screen || "");
      return;
    }
    setName("");
    setTrigger("");
    setChannels(["push"]);
    setActiveChannelTab("push");
    setTitle("");
    setMessage("");
    setOpens("");
    setQuietHours(false);
  }, [open, template, getTemplateOptions]);

  const triggers =
    templateOptions?.triggers?.length
      ? templateOptions.triggers
      : NOTIFICATION_DESIGN_DEFAULTS.sendWhenTriggers.map((t) => ({
          value: t.value,
          label: t.label,
          category: undefined as string | undefined,
        }));

  const screens =
    templateOptions?.screens?.length
      ? templateOptions.screens
      : NOTIFICATION_DESIGN_DEFAULTS.openScreens;

  const channelChoices = React.useMemo(() => {
    const fromApi = templateOptions?.channels;
    if (fromApi?.length) {
      return CHANNEL_OPTIONS.filter((option) => fromApi.includes(option.id));
    }
    return [...CHANNEL_OPTIONS];
  }, [templateOptions]);

  const variableChips =
    templateOptions?.placeholders?.length
      ? templateOptions.placeholders.map((key) => key.replace(/_/g, " "))
      : templateOptions?.variables?.length
        ? templateOptions.variables.map((v) => v.key.replace(/_/g, " "))
        : NOTIFICATION_DESIGN_DEFAULTS.templateVariableChips;

  const quietHoursLabel =
    templateOptions?.quiet_hours?.label ||
    NOTIFICATION_DESIGN_DEFAULTS.quietHoursHoldLabel;

  const toggleChannel = (id: string) => {
    setChannels((prev) => {
      const next = prev.includes(id)
        ? prev.filter((c) => c !== id)
        : [...prev, id];
      if (!next.includes(activeChannelTab) && next[0]) {
        setActiveChannelTab(next[0]);
      }
      return next.length ? next : prev;
    });
  };

  const insertChip = (chip: string) => {
    const token = `{{${chip.replace(/\s+/g, "_")}}}`;
    setMessage((prev) => `${prev}${prev ? " " : ""}${token}`);
  };

  const canSubmit =
    name.trim().length > 0 &&
    trigger.length > 0 &&
    message.trim().length > 0 &&
    channels.length > 0 &&
    !creatingTemplate;

  const handleSubmit = () => {
    if (!canSubmit) return;
    const selected = triggers.find((t) => t.value === trigger);
    const type = inferTypeFromTrigger(trigger, selected?.category);
    const primary = (channels[0] === "push" ? "push" : channels[0]) as TemplateChannels;
    const payload: CreateTemplateRequest = {
      name: name.trim(),
      type,
      trigger,
      channel: primary,
      channels,
      title: title.trim() || name.trim(),
      message: message.trim(),
      opens_screen: opens || undefined,
      quiet_hours_enabled: quietHours,
      is_active: true,
    };
    onSubmit?.(payload);
  };

  const handleTestSend = async () => {
    setTesting(true);
    await testSendTemplate({
      channel: activeChannelTab === "push" ? "push" : activeChannelTab,
      title: title.trim() || name.trim() || "Test",
      message: message.trim() || "Test message",
      variables: {
        first_name: "Adaeze",
        order_number: "ORD-2851",
      },
    });
    setTesting(false);
  };

  const previewEmpty = !title.trim() && !message.trim();
  const showOpens = activeChannelTab === "push";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="flex max-h-[min(92dvh,820px)] w-[calc(100%-1rem)] max-w-[860px] flex-col gap-0 overflow-hidden rounded-2xl border-[#E4E6EB] p-0 sm:max-w-[860px]"
      >
        <div className="flex shrink-0 items-start justify-between gap-3 px-5 pt-5 sm:px-6">
          <div>
            <DialogTitle className="text-[20px] font-semibold tracking-tight text-[#101828]">
              {template ? "Edit template" : "New template"}
            </DialogTitle>
            <DialogDescription className="text-[13px] text-[#667085]">
              Sent automatically when something happens
            </DialogDescription>
          </div>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="flex size-8 items-center justify-center rounded-lg text-[#667085] hover:bg-[#F2F4F7]"
            aria-label="Close"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="grid grid-cols-1 gap-0 lg:grid-cols-[minmax(0,1.2fr)_minmax(260px,0.8fr)]">
            <div className="space-y-4 px-5 py-5 sm:px-6">
              <div>
                <label className="mb-1.5 block text-[13px] font-medium text-[#101828]">
                  Name <span className="text-[#D92D20]">*</span>
                </label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter name"
                  className="h-10 w-full rounded-lg border border-[#E4E6EB] px-3 text-[14px] outline-none placeholder:text-[#98A2B3]"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[13px] font-medium text-[#101828]">
                  Send when <span className="text-[#D92D20]">*</span>
                </label>
                <Select value={trigger || undefined} onValueChange={setTrigger}>
                  <SelectTrigger className="h-10 w-full rounded-lg border-[#E4E6EB]">
                    <SelectValue placeholder="Choose a trigger" />
                  </SelectTrigger>
                  <SelectContent>
                    {triggers.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <p className="mb-2 text-[13px] font-medium text-[#101828]">
                  Channels
                </p>
                <div className="flex flex-wrap gap-2">
                  {channelChoices.map((option) => {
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

              <div className="overflow-hidden rounded-xl border border-[#E4E6EB]">
                <div className="flex gap-0 border-b border-[#E4E6EB] px-1">
                  {channels.map((channel) => (
                    <button
                      key={channel}
                      type="button"
                      onClick={() => setActiveChannelTab(channel)}
                      className={cn(
                        "border-b-2 px-3 py-2.5 text-[13px] font-medium capitalize",
                        activeChannelTab === channel
                          ? "border-primary text-primary"
                          : "border-transparent text-[#667085]",
                      )}
                    >
                      {channel === "whatsapp" ? "WhatsApp" : channel}
                    </button>
                  ))}
                </div>
                <div className="space-y-3 p-4">
                  {activeChannelTab !== "sms" ? (
                    <div>
                      <input
                        value={title}
                        onChange={(e) => setTitle(e.target.value.slice(0, 40))}
                        placeholder="Enter title"
                        className="h-10 w-full rounded-lg border border-[#E4E6EB] px-3 text-[14px] outline-none placeholder:text-[#98A2B3]"
                      />
                      <p className="mt-1 text-[12px] text-[#98A2B3]">
                        Up to 40 characters
                      </p>
                    </div>
                  ) : null}
                  <textarea
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    rows={4}
                    placeholder="Write message"
                    className="w-full resize-none rounded-lg border border-[#E4E6EB] px-3 py-2.5 text-[14px] outline-none placeholder:text-[#98A2B3]"
                  />
                  <div>
                    <p className="mb-1.5 text-[12px] text-[#667085]">
                      Tap a field to add it
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {variableChips.map((chip) => (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => insertChip(chip)}
                          className="rounded-full border border-[#E4E6EB] bg-white px-2.5 py-1 text-[12px] text-[#475467] hover:bg-[#F9FAFB]"
                        >
                          + {chip}
                        </button>
                      ))}
                    </div>
                  </div>
                  {showOpens ? (
                    <div>
                      <label className="mb-1.5 block text-[13px] font-medium text-[#101828]">
                        Opens
                      </label>
                      <Select
                        value={opens || undefined}
                        onValueChange={setOpens}
                      >
                        <SelectTrigger className="h-10 w-full rounded-lg border-[#E4E6EB]">
                          <SelectValue placeholder="Choose a screen" />
                        </SelectTrigger>
                        <SelectContent>
                          {screens.map((screen) => (
                            <SelectItem key={screen.value} value={screen.value}>
                              {screen.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  ) : null}
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 pt-1">
                <div>
                  <p className="text-[13px] font-medium text-[#101828]">
                    Quiet hours
                  </p>
                  <p className="text-[12px] text-[#667085]">{quietHoursLabel}</p>
                </div>
                <Switch checked={quietHours} onCheckedChange={setQuietHours} />
              </div>
            </div>

            <div className="flex items-start justify-center border-t border-[#E4E6EB] bg-[#F9FAFB] px-5 py-8 lg:border-l lg:border-t-0">
              <div className="w-full max-w-[220px] rounded-[2rem] border-[6px] border-[#101828] bg-[#101828] p-2 shadow-xl">
                <div className="rounded-[1.5rem] bg-[#1D2939] px-3 pb-10 pt-5 text-center text-white">
                  <p className="text-[10px] font-medium text-white/80">9:41</p>
                  <p className="mt-1 text-[11px] text-white/45">
                    Thursday 6 November
                  </p>
                  <div className="mt-10 min-h-[72px] rounded-xl border border-dashed border-white/25 px-3 py-3 text-left">
                    {previewEmpty ? (
                      <p className="text-[12px] leading-5 text-white/55">
                        Your message shows here
                      </p>
                    ) : (
                      <>
                        <p className="text-[10px] font-semibold tracking-wide text-white/70">
                          PLENTI
                        </p>
                        {title.trim() ? (
                          <p className="mt-1 text-[13px] font-medium text-white">
                            {title}
                          </p>
                        ) : null}
                        {message.trim() ? (
                          <p className="mt-1 text-[12px] leading-5 text-white/70">
                            {message}
                          </p>
                        ) : null}
                      </>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 flex-col gap-3 border-t border-[#E4E6EB] px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <Button
            type="button"
            variant="outline"
            disabled={testing}
            className="h-10 rounded-lg border-[#E4E6EB] text-[13px] font-medium text-[#344054]"
            onClick={() => void handleTestSend()}
          >
            <Send className="size-4" />
            {testing ? "Sending…" : "Send me a test"}
          </Button>
          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="h-10 rounded-lg border-[#E4E6EB] px-4 text-[14px] font-medium text-[#344054]"
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={!canSubmit}
              onClick={handleSubmit}
              className="h-10 rounded-lg bg-primary px-4 text-[14px] font-medium text-white hover:bg-primary/90 disabled:opacity-40"
            >
              {creatingTemplate
                ? "Saving…"
                : template
                  ? "Save template"
                  : "Turn on template"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
