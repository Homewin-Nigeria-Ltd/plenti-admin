"use client";

import * as React from "react";
import { Check, Info, Plus, Users, X } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { useNotificationsStore } from "@/store/useNotificationsStore";
import type {
  AudienceEstimate,
  CreateCampaignPayload,
} from "@/types/NotificationTypes";
import { format, isValid } from "date-fns";
import { cn } from "@/lib/utils";
import {
  CHANNEL_OPTIONS,
  NOTIFICATION_DESIGN_DEFAULTS,
} from "../notificationView";

const SMS_COST_PER_SEGMENT_NGN = 4;

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit?: (data: CreateCampaignPayload) => void;
  loading: boolean;
};

type AudienceCondition = {
  id: string;
  field: string;
  value: string;
};

function optionValueKey(value: string | number | boolean): string {
  return String(value);
}

const STEPS = [
  { id: 1, label: "Audience" },
  { id: 2, label: "Message" },
  { id: 3, label: "Schedule" },
  { id: 4, label: "Review" },
] as const;

const NEXT_LABELS: Record<number, string> = {
  1: "Next: Message",
  2: "Next: Schedule",
  3: "Next: Review",
};

const REPEAT_OPTIONS = [
  { value: "FREQ=DAILY", label: "Daily" },
  { value: "FREQ=WEEKLY", label: "Weekly" },
  { value: "FREQ=MONTHLY", label: "Monthly" },
] as const;

function currentDateTimeLocal(): string {
  return format(new Date(), "yyyy-MM-dd'T'HH:mm");
}

function newCondition(): AudienceCondition {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    field: "",
    value: "",
  };
}

export default function CreateCampaignModal({
  open,
  onOpenChange,
  onSubmit,
  loading,
}: Props) {
  const getTemplates = useNotificationsStore((s) => s.getTemplates);
  const templates = useNotificationsStore((s) => s.templates);
  const getTemplateOptions = useNotificationsStore((s) => s.getTemplateOptions);
  const templateOptions = useNotificationsStore((s) => s.templateOptions);
  const getAudienceOptions = useNotificationsStore((s) => s.getAudienceOptions);
  const audienceOptions = useNotificationsStore((s) => s.audienceOptions);
  const estimateAudience = useNotificationsStore((s) => s.estimateAudience);
  const [step, setStep] = React.useState(1);
  const [loadingTemplates, setLoadingTemplates] = React.useState(false);
  const [name, setName] = React.useState("");
  const [segment, setSegment] = React.useState("customers");
  const [conditions, setConditions] = React.useState<AudienceCondition[]>([
    newCondition(),
  ]);
  const [channels, setChannels] = React.useState<string[]>(["push"]);
  const [templateId, setTemplateId] = React.useState("");
  const [title, setTitle] = React.useState("");
  const [message, setMessage] = React.useState("");
  const [schedule, setSchedule] = React.useState<"now" | "later">("later");
  const [scheduledAt, setScheduledAt] = React.useState("");
  const [isRepeating, setIsRepeating] = React.useState(false);
  const [recurrenceRule, setRecurrenceRule] = React.useState<string>("FREQ=WEEKLY");
  const [minDateTime, setMinDateTime] = React.useState<string>(() =>
    currentDateTimeLocal(),
  );
  const [estimate, setEstimate] = React.useState<AudienceEstimate | null>(null);
  const [estimating, setEstimating] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    setStep(1);
    setName("");
    setSegment("customers");
    setConditions([newCondition()]);
    setChannels(["push"]);
    setTemplateId("");
    setTitle("");
    setMessage("");
    setSchedule("later");
    setScheduledAt("");
    setIsRepeating(false);
    setRecurrenceRule("FREQ=WEEKLY");
    setMinDateTime(currentDateTimeLocal());
    setEstimate(null);
    void (async () => {
      setLoadingTemplates(true);
      await Promise.all([
        getTemplates(),
        getTemplateOptions(),
        getAudienceOptions(),
      ]);
      setLoadingTemplates(false);
    })();
  }, [open, getTemplates, getTemplateOptions, getAudienceOptions]);

  React.useEffect(() => {
    if (step === 3) {
      setMinDateTime(currentDateTimeLocal());
    }
  }, [step]);

  const selectedTemplate = React.useMemo(
    () => templates.find((t) => t.id.toString() === templateId) ?? null,
    [templates, templateId],
  );

  const quietHoursNotice = React.useMemo(() => {
    if (!selectedTemplate?.quiet_hours_enabled) return null;
    const rawTemplate = selectedTemplate as unknown as Record<string, unknown>;
    const templateMsg =
      typeof rawTemplate.quiet_hours_message === "string" &&
      rawTemplate.quiet_hours_message.trim()
        ? rawTemplate.quiet_hours_message.trim()
        : typeof rawTemplate.quiet_hours_label === "string" &&
            rawTemplate.quiet_hours_label.trim()
          ? rawTemplate.quiet_hours_label.trim()
          : null;
    if (templateMsg) return templateMsg;
    const apiLabel = templateOptions?.quiet_hours?.label?.trim();
    if (apiLabel) return apiLabel;
    if (
      templateOptions?.quiet_hours?.start &&
      templateOptions?.quiet_hours?.end
    ) {
      return `Quiet hours are enabled (${templateOptions.quiet_hours.start} – ${templateOptions.quiet_hours.end}).`;
    }
    return "Quiet hours are enabled for this template.";
  }, [selectedTemplate, templateOptions]);

  const isScheduledInPast = React.useMemo(() => {
    if (schedule !== "later" || !scheduledAt) return false;
    const picked = new Date(scheduledAt);
    if (!isValid(picked)) return false;
    return picked.getTime() < Date.now() - 60_000;
  }, [schedule, scheduledAt]);

  const audienceSegments = React.useMemo(() => {
    if (audienceOptions?.audiences?.length) return audienceOptions.audiences;
    return NOTIFICATION_DESIGN_DEFAULTS.audienceSegments;
  }, [audienceOptions]);

  const conditionFields = React.useMemo(() => {
    if (audienceOptions?.conditions?.length) {
      return audienceOptions.conditions.map((field) => ({
        id: field.field,
        label: field.label,
        value_type: field.value_type,
        values: (field.options || []).map((option) => ({
          value: optionValueKey(option.value),
          label: option.label,
          raw: option.value,
        })),
      }));
    }
    return NOTIFICATION_DESIGN_DEFAULTS.audienceConditions.map((field) => ({
      id: field.id,
      label: field.label,
      value_type: "select" as const,
      values: field.values.map((option) => ({
        ...option,
        raw: option.value as string | number | boolean,
      })),
    }));
  }, [audienceOptions]);

  const completeConditions = conditions.filter((c) => c.field && c.value);
  const conditionsKey = completeConditions
    .map((c) => `${c.field}:${c.value}`)
    .join("|");

  React.useEffect(() => {
    if (!open || !conditionsKey) {
      setEstimate(null);
      return;
    }
    const timer = window.setTimeout(() => {
      void (async () => {
        setEstimating(true);
        const result = await estimateAudience({
          audience: segment,
          conditions: conditionsKey.split("|").map((part) => {
            const [field, ...rest] = part.split(":");
            const raw = rest.join(":");
            const def = conditionFields.find((f) => f.id === field);
            const matched = def?.values.find((v) => v.value === raw);
            return { field, value: matched?.raw ?? raw };
          }),
        });
        setEstimate(result);
        setEstimating(false);
      })();
    }, 350);
    return () => window.clearTimeout(timer);
  }, [open, segment, conditionsKey, estimateAudience, conditionFields]);

  const audienceSummary = React.useMemo(() => {
    const segmentLabel =
      audienceSegments.find((s) => s.value === segment)?.label || segment;
    if (!completeConditions.length) return segmentLabel;
    const parts = completeConditions.map((c) => {
      const field = conditionFields.find((f) => f.id === c.field);
      const value = field?.values.find((v) => v.value === c.value)?.label;
      return `${field?.label || c.field} ${value || c.value}`.trim();
    });
    return `${segmentLabel} · ${parts.join(", ")}`;
  }, [segment, completeConditions, conditionFields, audienceSegments]);

  const reviewAudienceLabel = React.useMemo(() => {
    const count = estimate?.matched_count;
    const segmentLabel =
      audienceSegments.find((s) => s.value === segment)?.label?.toLowerCase() ||
      segment;
    const conditionBits = completeConditions
      .map((c) => {
        const field = conditionFields.find((f) => f.id === c.field);
        const value = field?.values.find((v) => v.value === c.value)?.label;
        if (!field || !value) return null;
        if (field.id === "city") return value;
        if (field.id === "no_order_in_days") return `no order in ${value}`;
        return `${field.label.toLowerCase()} ${value}`;
      })
      .filter(Boolean);
    const detail = conditionBits.length
      ? ` in ${conditionBits.join(", ")}`
      : "";
    if (typeof count === "number") {
      return `${count.toLocaleString()} ${segmentLabel}${detail}`;
    }
    return audienceSummary;
  }, [
    estimate,
    segment,
    audienceSegments,
    completeConditions,
    conditionFields,
    audienceSummary,
  ]);

  const reviewChannelsLabel = React.useMemo(() => {
    const reach = estimate?.channel_reach;
    const parts: string[] = [];
    if (channels.includes("push")) {
      const n = reach?.push ?? estimate?.push_reachable;
      parts.push(
        typeof n === "number" ? `Push to ${n.toLocaleString()}` : "Push",
      );
    }
    if (channels.includes("sms")) {
      const pushN = reach?.push ?? estimate?.push_reachable ?? 0;
      const smsN = reach?.sms ?? estimate?.sms_reachable;
      if (typeof smsN === "number" && typeof pushN === "number" && smsN > pushN) {
        parts.push(`SMS to ${(smsN - pushN).toLocaleString()} without the app`);
      } else if (typeof smsN === "number") {
        parts.push(`SMS to ${smsN.toLocaleString()}`);
      } else {
        parts.push("SMS");
      }
    }
    if (channels.includes("email")) {
      const n = reach?.email ?? estimate?.email_reachable;
      parts.push(
        typeof n === "number" ? `Email to ${n.toLocaleString()}` : "Email",
      );
    }
    if (channels.includes("whatsapp")) {
      parts.push("WhatsApp");
    }
    return parts.join(" · ") || "—";
  }, [channels, estimate]);

  const repeatLabel = React.useMemo(
    () =>
      REPEAT_OPTIONS.find((opt) => opt.value === recurrenceRule)?.label ??
      recurrenceRule,
    [recurrenceRule],
  );

  const reviewSendsLabel = React.useMemo(() => {
    if (schedule === "now") {
      return isRepeating ? `Immediately · Repeats ${repeatLabel.toLowerCase()}` : "Immediately";
    }
    if (!scheduledAt) return "—";
    const date = new Date(scheduledAt);
    const formatted = !isValid(date) ? scheduledAt : format(date, "EEEE d MMM, h:mm a");
    return isRepeating ? `${formatted} · Repeats ${repeatLabel.toLowerCase()}` : formatted;
  }, [schedule, scheduledAt, isRepeating, repeatLabel]);

  const reviewSmsCostLabel = React.useMemo(() => {
    if (!channels.includes("sms")) return "—";
    const smsReach =
      estimate?.channel_reach?.sms ?? estimate?.sms_reachable ?? null;
    if (typeof smsReach !== "number") return "—";
    const segments = Math.max(1, Math.ceil(message.length / 160));
    const total = smsReach * segments * SMS_COST_PER_SEGMENT_NGN;
    return `About ₦${total.toLocaleString()} (₦${SMS_COST_PER_SEGMENT_NGN} each)`;
  }, [channels, estimate, message.length]);

  const reviewMessageLabel = React.useMemo(() => {
    const shortMessage =
      message.length > 48 ? `${message.slice(0, 48).trim()}…` : message;
    if (title.trim() && shortMessage.trim()) {
      return `${title.trim()} · ${shortMessage.trim()}`;
    }
    return title.trim() || shortMessage.trim() || "—";
  }, [title, message]);

  const toggleChannel = (id: string) => {
    setChannels((prev) => {
      const next = prev.includes(id)
        ? prev.filter((c) => c !== id)
        : [...prev, id];
      return next.length ? next : prev;
    });
  };

  const updateCondition = (
    id: string,
    patch: Partial<Pick<AudienceCondition, "field" | "value">>,
  ) => {
    setConditions((prev) =>
      prev.map((c) => {
        if (c.id !== id) return c;
        const next = { ...c, ...patch };
        if (patch.field) next.value = "";
        return next;
      }),
    );
  };

  const canNext =
    step === 1
      ? completeConditions.length > 0
      : step === 2
        ? channels.length > 0 &&
          message.trim().length > 0 &&
          title.trim().length > 0
        : step === 3
          ? (schedule === "now" ||
              (scheduledAt.length > 0 && !isScheduledInPast)) &&
            (!isRepeating || recurrenceRule.trim().length > 0)
          : !isScheduledInPast;

  const primaryChannel = (
    channels[0] === "push" ? "push" : channels[0]
  ) as "push" | "email" | "sms" | "whatsapp";

  const handleSubmit = () => {
    if (!canNext || loading) return;
    const payload: CreateCampaignPayload = {
      name: name.trim() || "Untitled campaign",
      subject: title.trim(),
      message: message.trim(),
      channel: primaryChannel,
      channels,
      target_audience: segment,
      audience_label: audienceSummary,
      notification_template_id: Number(templateId) || 0,
      custom_filters: {
        conditions: completeConditions.map(({ field, value }) => {
          const def = conditionFields.find((f) => f.id === field);
          const matched = def?.values.find((v) => v.value === value);
          return { field, value: matched?.raw ?? value };
        }),
      },
      scheduled_at:
        schedule === "later" && scheduledAt
          ? new Date(scheduledAt).toISOString()
          : new Date().toISOString(),
      is_draft: false,
      is_repeating: isRepeating,
      ...(isRepeating && recurrenceRule
        ? {
            recurrence_rule: recurrenceRule,
            recurrence_label: repeatLabel,
          }
        : {}),
    };
    onSubmit?.(payload);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="flex max-h-[min(92dvh,820px)] w-[calc(100%-1rem)] max-w-[640px] flex-col gap-0 overflow-hidden rounded-2xl border-[#E4E6EB] p-0 sm:max-w-[640px]"
      >
        <div className="flex shrink-0 items-start justify-between gap-3 px-5 pt-5 sm:px-6">
          <div className="min-w-0 flex-1">
            <DialogTitle className="text-[20px] font-semibold tracking-tight text-[#101828]">
              New campaign
            </DialogTitle>
            <DialogDescription className="sr-only">
              Create a new notification campaign
            </DialogDescription>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Untitled campaign"
              aria-label="Campaign name"
              className="mt-0.5 w-full bg-transparent text-[13px] text-[#667085] outline-none placeholder:text-[#98A2B3]"
            />
          </div>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="flex size-8 shrink-0 items-center justify-center rounded-lg text-[#667085] hover:bg-[#F2F4F7]"
            aria-label="Close"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="shrink-0 px-5 pt-5 pb-4 sm:px-6">
          <ol className="flex items-center">
            {STEPS.map((item, index) => {
              const done = step > item.id;
              const active = step === item.id;
              return (
                <React.Fragment key={item.id}>
                  <li className="flex items-center gap-2">
                    <span
                      className={cn(
                        "flex size-7 items-center justify-center rounded-full text-[12px] font-semibold",
                        done && "bg-[#12B76A] text-white",
                        active && "bg-primary text-white",
                        !done && !active && "bg-[#F2F4F7] text-[#667085]",
                      )}
                    >
                      {done ? <Check className="size-3.5" strokeWidth={3} /> : item.id}
                    </span>
                    <span
                      className={cn(
                        "hidden text-[13px] font-medium sm:inline",
                        active ? "text-[#101828]" : "text-[#98A2B3]",
                      )}
                    >
                      {item.label}
                    </span>
                  </li>
                  {index < STEPS.length - 1 ? (
                    <div className="mx-3 h-px min-w-4 flex-1 bg-[#E4E6EB]" />
                  ) : null}
                </React.Fragment>
              );
            })}
          </ol>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-2 sm:px-6">
          {step === 1 ? (
            <div className="space-y-5">
              <div>
                <p className="mb-3 text-[13px] font-medium text-[#101828]">
                  Who gets it
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <Select value={segment} onValueChange={setSegment}>
                    <SelectTrigger className="h-9 w-auto min-w-[120px] rounded-lg border-[#E4E6EB] px-3 text-[13px] font-medium">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {audienceSegments.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <span className="text-[13px] text-[#667085]">who</span>
                </div>
              </div>

              <div className="space-y-2.5">
                {conditions.map((condition, index) => {
                  const fieldDef = conditionFields.find(
                    (f) => f.id === condition.field,
                  );
                  return (
                    <div
                      key={condition.id}
                      className="flex flex-wrap items-center gap-2"
                    >
                      {index > 0 ? (
                        <span className="w-8 shrink-0 text-[13px] text-[#667085]">
                          and
                        </span>
                      ) : (
                        <span className="hidden w-8 sm:block" />
                      )}
                      <Select
                        value={condition.field || undefined}
                        onValueChange={(value) =>
                          updateCondition(condition.id, { field: value })
                        }
                      >
                        <SelectTrigger className="h-9 w-auto min-w-[150px] rounded-lg border-[#E4E6EB] px-3 text-[13px]">
                          <SelectValue placeholder="Choose a condition" />
                        </SelectTrigger>
                        <SelectContent>
                          {conditionFields.map((option) => (
                            <SelectItem key={option.id} value={option.id}>
                              {option.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Select
                        value={condition.value || undefined}
                        onValueChange={(value) =>
                          updateCondition(condition.id, { value })
                        }
                        disabled={!condition.field}
                      >
                        <SelectTrigger className="h-9 w-auto min-w-[160px] rounded-lg border-[#E4E6EB] px-3 text-[13px]">
                          <SelectValue placeholder="Choose" />
                        </SelectTrigger>
                        <SelectContent>
                          {(fieldDef?.values || []).map((option) => (
                            <SelectItem key={option.value} value={option.value}>
                              {option.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <button
                        type="button"
                        aria-label="Remove condition"
                        onClick={() =>
                          setConditions((prev) =>
                            prev.length === 1
                              ? [newCondition()]
                              : prev.filter((c) => c.id !== condition.id),
                          )
                        }
                        className="flex size-8 items-center justify-center rounded-lg text-[#98A2B3] hover:bg-[#F2F4F7] hover:text-[#667085]"
                      >
                        <X className="size-4" />
                      </button>
                    </div>
                  );
                })}

                <button
                  type="button"
                  onClick={() =>
                    setConditions((prev) => [...prev, newCondition()])
                  }
                  className="inline-flex items-center gap-1.5 pl-0 text-[13px] font-medium text-primary sm:pl-8"
                >
                  <Plus className="size-3.5" />
                  Add condition
                </button>
              </div>

              <div className="flex items-center justify-between gap-3 rounded-xl bg-[#F9FAFB] px-4 py-4">
                {completeConditions.length === 0 ? (
                  <>
                    <p className="text-[13px] text-[#667085]">
                      Add a condition to see how many people match.
                    </p>
                    <Users className="size-5 text-[#D0D5DD]" />
                  </>
                ) : estimating ? (
                  <>
                    <p className="text-[13px] text-[#667085]">Estimating…</p>
                    <Users className="size-5 text-[#D0D5DD]" />
                  </>
                ) : estimate ? (
                  <>
                    <div>
                      <p className="text-[18px] font-semibold text-[#101828]">
                        {(estimate.matched_count ?? 0).toLocaleString()} people
                      </p>
                      <p className="mt-0.5 text-[12px] text-[#667085]">
                        {(
                          estimate.channel_reach?.push ??
                          estimate.push_reachable ??
                          0
                        ).toLocaleString()}{" "}
                        have the app ·{" "}
                        {(
                          estimate.channel_reach?.sms ??
                          estimate.sms_reachable ??
                          0
                        ).toLocaleString()}{" "}
                        have a phone number
                      </p>
                    </div>
                    <Users className="size-5 text-[#D0D5DD]" />
                  </>
                ) : (
                  <>
                    <p className="text-[13px] text-[#667085]">
                      Couldn’t estimate this audience yet
                    </p>
                    <Users className="size-5 text-[#D0D5DD]" />
                  </>
                )}
              </div>
            </div>
          ) : null}

          {step === 2 ? (
            <div className="space-y-4">
              <div>
                <p className="mb-2 text-[13px] font-medium text-[#101828]">
                  Channels
                </p>
                <div className="flex flex-wrap gap-2">
                  {CHANNEL_OPTIONS.map((option) => {
                    const active = channels.includes(option.id);
                    return (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => toggleChannel(option.id)}
                        className={cn(
                          "rounded-lg border px-3 py-2 text-[13px] font-medium",
                          active
                            ? "border-primary/30 bg-[#EEF4FF] text-primary"
                            : "border-[#E4E6EB] text-[#475467]",
                        )}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-[13px] font-medium text-[#101828]">
                  Start from template
                </label>
                {loadingTemplates ? (
                  <div className="flex h-10 items-center rounded-lg border border-[#E4E6EB] px-3 text-[13px] text-[#98A2B3]">
                    Loading templates…
                  </div>
                ) : (
                  <Select
                    value={templateId || undefined}
                    onValueChange={(value) => {
                      const selected = templates.find(
                        (t) => t.id.toString() === value,
                      );
                      setTemplateId(value);
                      if (selected) {
                        setTitle(selected.title);
                        setMessage(selected.message);
                        const mapped =
                          selected.channel === "in_app"
                            ? "push"
                            : selected.channel;
                        if (mapped) setChannels([mapped]);
                      }
                    }}
                  >
                    <SelectTrigger className="h-10 w-full rounded-lg border-[#E4E6EB]">
                      <SelectValue placeholder="Optional — pick a template" />
                    </SelectTrigger>
                    <SelectContent>
                      {templates.map((template) => (
                        <SelectItem
                          key={template.id}
                          value={template.id.toString()}
                        >
                          {template.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
                {quietHoursNotice ? (
                  <div className="mt-2.5 flex items-start gap-2 rounded-xl border border-[#B2DDFF] bg-[#EFF8FF] px-3 py-2.5 text-[12px] text-[#175CD3]">
                    <Info className="mt-0.5 size-4 shrink-0" />
                    <p>{quietHoursNotice}</p>
                  </div>
                ) : null}
              </div>

              <div>
                <label className="mb-1.5 block text-[13px] font-medium text-[#101828]">
                  Title <span className="text-[#D92D20]">*</span>
                </label>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Notification title"
                  className="h-10 w-full rounded-lg border border-[#E4E6EB] px-3 text-[14px] outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-[13px] font-medium text-[#101828]">
                  Message <span className="text-[#D92D20]">*</span>
                </label>
                <textarea
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  rows={5}
                  placeholder="Write the campaign message"
                  className="w-full resize-none rounded-lg border border-[#E4E6EB] px-3 py-2.5 text-[14px] outline-none"
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {NOTIFICATION_DESIGN_DEFAULTS.variableChips
                    .slice(0, 4)
                    .map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() =>
                          setMessage(
                            (prev) =>
                              `${prev}${prev ? " " : ""}{${chip.replace(/\s+/g, "_")}}`,
                          )
                        }
                        className="rounded-full border border-[#E4E6EB] bg-[#F9FAFB] px-2.5 py-1 text-[12px] text-[#475467]"
                      >
                        + {chip}
                      </button>
                    ))}
                </div>
              </div>
            </div>
          ) : null}

          {step === 3 ? (
            <div className="space-y-4">
              <RadioGroup
                value={schedule}
                onValueChange={(value) =>
                  setSchedule(value as "now" | "later")
                }
                className="space-y-3"
              >
                <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-[#E4E6EB] px-3 py-3">
                  <RadioGroupItem value="now" id="campaign-now" />
                  <div>
                    <Label htmlFor="campaign-now" className="text-[14px]">
                      Send now
                    </Label>
                    <p className="text-[12px] text-[#667085]">
                      Starts as soon as you confirm
                    </p>
                  </div>
                </label>
                <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-[#E4E6EB] px-3 py-3">
                  <RadioGroupItem value="later" id="campaign-later" />
                  <div>
                    <Label htmlFor="campaign-later" className="text-[14px]">
                      Schedule for later
                    </Label>
                    <p className="text-[12px] text-[#667085]">
                      Pick a date and time
                    </p>
                  </div>
                </label>
              </RadioGroup>
              {schedule === "later" ? (
                <div className="space-y-1.5">
                  <input
                    type="datetime-local"
                    min={minDateTime}
                    value={scheduledAt}
                    onChange={(e) => setScheduledAt(e.target.value)}
                    className={cn(
                      "h-10 w-full rounded-lg border px-3 text-[14px] outline-none",
                      isScheduledInPast
                        ? "border-[#FDA29B] bg-[#FEF3F2] text-[#B42318]"
                        : "border-[#E4E6EB]",
                    )}
                  />
                  {isScheduledInPast ? (
                    <p className="text-[12px] text-[#D92D20]">
                      Please choose a future date and time.
                    </p>
                  ) : null}
                </div>
              ) : null}

              <div className="rounded-xl border border-[#E4E6EB] p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[13px] font-medium text-[#101828]">
                      Repeat campaign
                    </p>
                    <p className="text-[12px] text-[#667085]">
                      Automatically send this campaign on a recurring schedule
                    </p>
                  </div>
                  <Switch
                    checked={isRepeating}
                    onCheckedChange={setIsRepeating}
                    aria-label="Repeat campaign"
                  />
                </div>
                {isRepeating ? (
                  <Select
                    value={recurrenceRule}
                    onValueChange={setRecurrenceRule}
                  >
                    <SelectTrigger className="h-10 w-full rounded-lg border-[#E4E6EB] text-[13px]">
                      <SelectValue placeholder="Choose repeat frequency" />
                    </SelectTrigger>
                    <SelectContent>
                      {REPEAT_OPTIONS.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : null}
              </div>
            </div>
          ) : null}

          {step === 4 ? (
            <div className="space-y-5">
              <dl className="space-y-0 text-[14px]">
                {(
                  [
                    { label: "Audience", value: reviewAudienceLabel },
                    { label: "Message", value: reviewMessageLabel },
                    { label: "Channels", value: reviewChannelsLabel },
                    { label: "Sends", value: reviewSendsLabel },
                    { label: "SMS cost", value: reviewSmsCostLabel },
                  ] as const
                ).map((row) => (
                  <div
                    key={row.label}
                    className="flex items-start justify-between gap-6 border-b border-[#F2F4F7] py-3 last:border-b-0"
                  >
                    <dt className="shrink-0 text-[#667085]">{row.label}</dt>
                    <dd className="max-w-[70%] text-right font-medium leading-5 text-[#101828]">
                      {row.value}
                    </dd>
                  </div>
                ))}
              </dl>

              <div className="rounded-xl bg-[#F2F4F7] p-4">
                <p className="mb-2 text-[12px] font-medium text-[#667085]">
                  Push preview
                </p>
                <div className="rounded-2xl bg-white px-4 py-3 shadow-sm">
                  <p className="text-[11px] font-semibold tracking-wide text-[#98A2B3]">
                    PLENTI
                  </p>
                  <p className="mt-1 text-[14px] font-medium text-[#101828]">
                    {title || "Title"}
                  </p>
                  <p className="mt-0.5 text-[13px] leading-5 text-[#475467]">
                    {message || "Message"}
                  </p>
                </div>
              </div>

              {quietHoursNotice ? (
                <div className="flex items-start gap-2 rounded-xl border border-[#B2DDFF] bg-[#EFF8FF] px-3 py-2.5 text-[13px] text-[#175CD3]">
                  <Info className="mt-0.5 size-4 shrink-0" />
                  <p>{quietHoursNotice}</p>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center justify-between gap-3 border-t border-[#E4E6EB] px-5 py-4 sm:px-6">
          {step === 1 ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="h-10 rounded-lg border-[#E4E6EB] px-4 text-[14px] font-medium text-[#344054]"
            >
              Cancel
            </Button>
          ) : (
            <Button
              type="button"
              variant="outline"
              disabled={loading}
              onClick={() => setStep((s) => Math.max(1, s - 1))}
              className="h-10 rounded-lg border-[#E4E6EB] px-4 text-[14px] font-medium text-[#344054]"
            >
              Back
            </Button>
          )}
          {step < 4 ? (
            <Button
              type="button"
              disabled={!canNext}
              onClick={() => setStep((s) => Math.min(4, s + 1))}
              className="h-10 rounded-lg bg-primary px-4 text-[14px] font-medium text-white hover:bg-primary/90 disabled:opacity-40"
            >
              {NEXT_LABELS[step]}
            </Button>
          ) : (
            <Button
              type="button"
              disabled={!canNext || loading}
              onClick={handleSubmit}
              className="h-10 rounded-lg bg-primary px-4 text-[14px] font-medium text-white hover:bg-primary/90"
            >
              {loading ? (
                <Spinner className="size-5" />
              ) : schedule === "now" ? (
                "Send campaign"
              ) : (
                "Schedule campaign"
              )}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
