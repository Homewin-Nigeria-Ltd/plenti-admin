"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { CircleAlert, Paperclip, Search, X } from "lucide-react";
import { toast } from "sonner";
import {
  type TicketCategorySlug,
  type TicketPrioritySlug,
  TICKET_CATEGORIES,
} from "@/components/customer/createTicketForm";
import { useSupportStore } from "@/store/useSupportStore";
import { useAccountStore } from "@/store/useAccountStore";
import { useOrderStore } from "@/store/useOrderStore";
import type { SupportOrderOption } from "@/types/SupportTypes";
import { cn } from "@/lib/utils";

const UserSearchSelectWithSkeleton = dynamic(
  () =>
    import("@/components/customer/UserSearchSelect").then((mod) => ({
      default: mod.UserSearchSelect,
    })),
  {
    ssr: false,
    loading: () => <Skeleton className="h-10 w-full rounded-lg" />,
  },
);

const SUBJECT_MIN = 5;
const DESCRIPTION_MIN = 10;
const MAX_ATTACHMENTS = 5;
const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;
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

const FALLBACK_PRIORITIES: { value: TicketPrioritySlug; label: string }[] = [
  { value: "normal", label: "Normal" },
  { value: "high", label: "High" },
  { value: "urgent", label: "Urgent" },
];

const inputClass =
  "h-10 w-full rounded-lg border bg-white px-3 text-[14px] text-[#101828] outline-none placeholder:text-[#98A2B3] disabled:cursor-not-allowed disabled:bg-[#F9FAFB] disabled:text-[#98A2B3]";

const selectTriggerClass =
  "h-10! w-full rounded-lg border-[#E4E6EB] bg-white text-[14px] shadow-none focus-visible:ring-0 focus-visible:border-[#98A2B3] data-[placeholder]:text-[#98A2B3]";

function borderClass(invalid: boolean) {
  return invalid
    ? "border-[#F04438]"
    : "border-[#E4E6EB] focus:border-[#98A2B3]";
}

function FieldLabel({
  htmlFor,
  children,
  required,
}: {
  htmlFor?: string;
  children: React.ReactNode;
  required?: boolean;
}) {
  return (
    <label
      htmlFor={htmlFor}
      className="mb-1.5 block text-[13px] font-medium text-[#101828]"
    >
      {children}
      {required ? <span className="ml-0.5 text-[#D92D20]">*</span> : null}
    </label>
  );
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="mt-1.5 flex items-start gap-1.5 text-[12px] text-[#D92D20]">
      <CircleAlert className="mt-px size-3.5 shrink-0" />
      <span>{message}</span>
    </p>
  );
}

function firstFieldError(
  errors: Record<string, string[]> | undefined,
  key: string,
) {
  const list = errors?.[key];
  return Array.isArray(list) && typeof list[0] === "string" ? list[0] : undefined;
}

type CreateTicketModalProps = {
  isOpen: boolean;
  onClose: () => void;
  onCreated?: () => void;
};

type FormErrors = Partial<
  Record<"customer" | "category" | "subject" | "description" | "assignee", string>
>;

export function CreateTicketModal({
  isOpen,
  onClose,
  onCreated,
}: CreateTicketModalProps) {
  const account = useAccountStore((s) => s.account);
  const fetchAccountSettings = useAccountStore((s) => s.fetchAccountSettings);
  const {
    createTicket,
    creatingTicket,
    ticketOptions,
    fetchTicketOptions,
  } = useSupportStore();
  const fetchOrders = useOrderStore((s) => s.fetchOrders);
  const loadingOrders = useOrderStore((s) => s.loading);

  const [customerId, setCustomerId] = React.useState<number | null>(null);
  const [customerName, setCustomerName] = React.useState("");
  const [orderId, setOrderId] = React.useState("");
  const [channel, setChannel] = React.useState("");
  const [category, setCategory] = React.useState("");
  const [priority, setPriority] = React.useState("normal");
  const [subject, setSubject] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [assignMode, setAssignMode] = React.useState<"me" | "other">("me");
  const [assignToId, setAssignToId] = React.useState<number | null>(null);
  const [assignToName, setAssignToName] = React.useState("");
  const [sendSms, setSendSms] = React.useState(true);
  const [files, setFiles] = React.useState<File[]>([]);
  const [errors, setErrors] = React.useState<FormErrors>({});
  const [orders, setOrders] = React.useState<SupportOrderOption[]>([]);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  const channels = ticketOptions?.channels ?? [];
  const categories =
    ticketOptions?.categories?.length
      ? ticketOptions.categories
      : TICKET_CATEGORIES.map((c) => ({ value: c.value, label: c.label }));
  const priorityChoices =
    ticketOptions?.priorities?.length
      ? ticketOptions.priorities
      : FALLBACK_PRIORITIES;
  const agents = ticketOptions?.agents ?? [];

  React.useEffect(() => {
    if (!isOpen) return;
    if (!account) void fetchAccountSettings();
    void fetchTicketOptions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  React.useEffect(() => {
    if (!isOpen) return;
    if (channels.length > 0 && !channel) {
      setChannel(channels[0]!.value);
    }
  }, [isOpen, channels, channel]);

  React.useEffect(() => {
    if (!isOpen || priorityChoices.length === 0) return;
    if (!priorityChoices.some((p) => p.value === priority)) {
      setPriority(priorityChoices[0]!.value);
    }
  }, [isOpen, priorityChoices, priority]);

  React.useEffect(() => {
    if (!isOpen || customerId == null) {
      setOrders([]);
      return;
    }
    let cancelled = false;
    void (async () => {
      await fetchOrders({ user_id: customerId, page: 1, per_page: 50 });
      if (cancelled) return;
      const mapped: SupportOrderOption[] = (
        useOrderStore.getState().orders ?? []
      )
        .filter((order) => Number.isFinite(order.id) && order.id > 0)
        .map((order) => ({
          id: order.id,
          order_number: order.order_number,
          status: order.status ?? null,
          total: order.total ?? null,
          created_at: order.created_at ?? null,
        }));
      setOrders(mapped);
    })();
    return () => {
      cancelled = true;
    };
  }, [isOpen, customerId, fetchOrders]);

  const clearError = (key: keyof FormErrors) =>
    setErrors((prev) => (prev[key] ? { ...prev, [key]: undefined } : prev));

  const reset = () => {
    setCustomerId(null);
    setCustomerName("");
    setOrderId("");
    setChannel(channels[0]?.value ?? "");
    setCategory("");
    setPriority(priorityChoices[0]?.value ?? "normal");
    setSubject("");
    setDescription("");
    setAssignMode("me");
    setAssignToId(null);
    setAssignToName("");
    setSendSms(true);
    setFiles([]);
    setErrors({});
    setOrders([]);
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const handlePickFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files ?? []);
    e.target.value = "";
    const accepted = picked.filter((file) => {
      const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
      return (
        ATTACHMENT_EXTENSIONS.includes(ext) && file.size <= MAX_ATTACHMENT_BYTES
      );
    });
    if (accepted.length !== picked.length) {
      toast.error("Use jpg, png, pdf, doc, txt or xls files under 10 MB");
    }
    setFiles((prev) => {
      const next = [...prev, ...accepted];
      if (next.length > MAX_ATTACHMENTS) {
        toast.info(`You can attach up to ${MAX_ATTACHMENTS} files`);
      }
      return next.slice(0, MAX_ATTACHMENTS);
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const assignedTo =
      assignMode === "me" ? (account?.id ?? null) : assignToId;
    const subjectTrim = subject.trim();
    const descriptionTrim = description.trim();

    const nextErrors: FormErrors = {};
    if (!customerId) nextErrors.customer = "Pick who this ticket is for";
    if (!category) nextErrors.category = "Choose a category";
    if (!subjectTrim) nextErrors.subject = "Add a short subject";
    else if (subjectTrim.length < SUBJECT_MIN) {
      nextErrors.subject = `The subject field must be at least ${SUBJECT_MIN} characters.`;
    }
    if (!descriptionTrim) nextErrors.description = "Describe what happened";
    else if (descriptionTrim.length < DESCRIPTION_MIN) {
      nextErrors.description = `The description field must be at least ${DESCRIPTION_MIN} characters.`;
    }
    if (!assignedTo) nextErrors.assignee = "Pick who will handle this";
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0 || !customerId || !assignedTo) {
      return;
    }

    const result = await createTicket({
      user_id: customerId,
      category: category || "general",
      subject: subjectTrim,
      description: descriptionTrim,
      assigned_to: assignedTo,
      priority: priority || "normal",
      ...(channel ? { channel } : {}),
      ...(orderId.trim()
        ? { order_id: Number(orderId) || orderId.trim() }
        : {}),
      send_sms: sendSms,
      ...(files.length > 0 ? { attachments: files } : {}),
    });

    if (result.ok) {
      toast.success("Ticket created successfully");
      reset();
      onClose();
      onCreated?.();
      return;
    }

    const apiErrors: FormErrors = {};
    const subjectErr = firstFieldError(result.errors, "subject");
    const descriptionErr = firstFieldError(result.errors, "description");
    const categoryErr = firstFieldError(result.errors, "category");
    const userErr =
      firstFieldError(result.errors, "user_id") ??
      firstFieldError(result.errors, "customer");
    const assigneeErr = firstFieldError(result.errors, "assigned_to");
    if (subjectErr) apiErrors.subject = subjectErr;
    if (descriptionErr) apiErrors.description = descriptionErr;
    if (categoryErr) apiErrors.category = categoryErr;
    if (userErr) apiErrors.customer = userErr;
    if (assigneeErr) apiErrors.assignee = assigneeErr;

    if (Object.keys(apiErrors).length > 0) {
      setErrors(apiErrors);
    } else {
      toast.error(result.message);
    }
  };

  const customerPicked = customerId != null;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent
        className="w-[calc(100%-1.5rem)] max-w-2xl gap-0 overflow-hidden rounded-2xl border-[#E4E6EB] p-0 sm:max-w-2xl"
        showCloseButton={false}
      >
        <form
          onSubmit={handleSubmit}
          noValidate
          className="flex max-h-[90dvh] flex-col"
        >
          <div className="flex items-start justify-between gap-3 px-6 pt-6">
            <div className="min-w-0">
              <DialogTitle className="text-[20px] font-semibold leading-7 text-[#101828]">
                Create Ticket
              </DialogTitle>
              <DialogDescription className="mt-0.5 text-[14px] text-[#667085]">
                For issues that came in by phone, WhatsApp or walk in
              </DialogDescription>
            </div>
            <button
              type="button"
              onClick={handleClose}
              aria-label="Close dialog"
              className="-mr-1 flex size-8 shrink-0 items-center justify-center rounded-lg text-[#667085] transition-colors hover:bg-[#F2F4F7]"
            >
              <X className="size-5" />
            </button>
          </div>

          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 pb-5 pt-5">
            <div>
              <FieldLabel htmlFor="customerName" required>
                Customer
              </FieldLabel>
              <UserSearchSelectWithSkeleton
                id="customerName"
                role="customer"
                source="support"
                label="Customer"
                hideLabel
                compact
                invalid={Boolean(errors.customer)}
                leadingIcon={<Search className="size-4" />}
                placeholder="Search name, phone or email"
                value={{ userId: customerId, userName: customerName }}
                onSelect={(userId, userName) => {
                  setCustomerId(userId);
                  setCustomerName(userName);
                  setOrderId("");
                  if (userId) clearError("customer");
                }}
              />
              <FieldError message={errors.customer} />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <FieldLabel>Related order (Optional)</FieldLabel>
                <Select
                  value={orderId || undefined}
                  onValueChange={(value) =>
                    setOrderId(value === "__none" ? "" : value)
                  }
                  disabled={!customerPicked || loadingOrders}
                >
                  <SelectTrigger
                    className={cn(
                      selectTriggerClass,
                      !customerPicked && "disabled:opacity-100",
                    )}
                  >
                    <SelectValue
                      placeholder={
                        !customerPicked
                          ? "Pick a customer first"
                          : loadingOrders
                            ? "Loading orders..."
                            : orders.length === 0
                              ? "No orders found"
                              : "Select an order"
                      }
                    />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none">No related order</SelectItem>
                    {orders.map((order) => (
                      <SelectItem
                        key={order.id ?? order.order_number}
                        value={String(order.id)}
                      >
                        {order.order_number || `#${order.id}`}
                        {order.status ? ` · ${order.status}` : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <FieldLabel>Came in by</FieldLabel>
                <Select
                  value={channel || undefined}
                  onValueChange={setChannel}
                >
                  <SelectTrigger className={selectTriggerClass}>
                    <SelectValue placeholder="Phone call" />
                  </SelectTrigger>
                  <SelectContent>
                    {channels.length > 0
                      ? channels.map((option) => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))
                      : (
                        <>
                          <SelectItem value="phone">Phone</SelectItem>
                          <SelectItem value="whatsapp">WhatsApp</SelectItem>
                          <SelectItem value="walk_in">Walk in</SelectItem>
                        </>
                      )}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <FieldLabel htmlFor="category" required>
                  Category
                </FieldLabel>
                <Select
                  value={category || undefined}
                  onValueChange={(value) => {
                    setCategory(value as TicketCategorySlug);
                    clearError("category");
                  }}
                >
                  <SelectTrigger
                    id="category"
                    className={cn(
                      selectTriggerClass,
                      errors.category && "border-[#F04438]",
                    )}
                  >
                    <SelectValue placeholder="Choose a category" />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map((cat) => (
                      <SelectItem key={cat.value} value={cat.value}>
                        {cat.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FieldError message={errors.category} />
              </div>
              <div>
                <FieldLabel>Priority</FieldLabel>
                <div className="inline-flex w-full rounded-xl bg-[#F2F4F7] p-1">
                  {priorityChoices.map((choice) => {
                    const active = priority === choice.value;
                    return (
                      <button
                        key={choice.value}
                        type="button"
                        onClick={() => setPriority(choice.value)}
                        className={cn(
                          "h-8 flex-1 rounded-lg text-[13px] font-medium transition-colors",
                          active
                            ? "bg-white text-[#101828] shadow-sm"
                            : "text-[#667085] hover:text-[#344054]",
                        )}
                      >
                        {choice.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div>
              <FieldLabel htmlFor="subject" required>
                Subject
              </FieldLabel>
              <input
                id="subject"
                placeholder="e.g. Freezer not cooling"
                value={subject}
                onChange={(e) => {
                  setSubject(e.target.value);
                  if (e.target.value.trim().length >= SUBJECT_MIN) {
                    clearError("subject");
                  }
                }}
                className={cn(inputClass, borderClass(Boolean(errors.subject)))}
              />
              <FieldError message={errors.subject} />
            </div>

            <div>
              <FieldLabel htmlFor="description" required>
                What happened
              </FieldLabel>
              <textarea
                id="description"
                rows={4}
                placeholder="Customer said the freezer stopped cooling two days after delivery. Door seal looks fine. They want a swap."
                value={description}
                onChange={(e) => {
                  setDescription(e.target.value);
                  if (e.target.value.trim().length >= DESCRIPTION_MIN) {
                    clearError("description");
                  }
                }}
                className={cn(
                  "w-full resize-none rounded-lg border bg-white px-3 py-2.5 text-[14px] text-[#101828] outline-none placeholder:text-[#98A2B3]",
                  borderClass(Boolean(errors.description)),
                )}
              />
              <FieldError message={errors.description} />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <FieldLabel>Assign to</FieldLabel>
                <Select
                  value={assignMode}
                  onValueChange={(value) => {
                    setAssignMode(value as "me" | "other");
                    clearError("assignee");
                  }}
                >
                  <SelectTrigger
                    className={cn(
                      selectTriggerClass,
                      errors.assignee &&
                        assignMode === "me" &&
                        "border-[#F04438]",
                    )}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="me">
                      {account?.name ? `Me (${account.name})` : "Me"}
                    </SelectItem>
                    <SelectItem value="other">Someone else</SelectItem>
                  </SelectContent>
                </Select>
                <FieldError
                  message={assignMode === "me" ? errors.assignee : undefined}
                />
              </div>
              <div>
                <FieldLabel>Attach</FieldLabel>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept={ATTACHMENT_EXTENSIONS.map((ext) => `.${ext}`).join(",")}
                  onChange={handlePickFiles}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-dashed border-[#D0D5DD] text-[13px] font-medium text-[#667085] transition-colors hover:bg-[#F9FAFB]"
                >
                  <Paperclip className="size-4" />
                  Photo or file
                </button>
              </div>
            </div>

            {assignMode === "other" && (
              <div>
                {agents.length > 0 ? (
                  <>
                    <Select
                      value={assignToId != null ? String(assignToId) : undefined}
                      onValueChange={(value) => {
                        const id = Number(value);
                        const agent = agents.find((a) => a.id === id);
                        setAssignToId(Number.isFinite(id) ? id : null);
                        setAssignToName(agent?.name ?? "");
                        if (Number.isFinite(id)) clearError("assignee");
                      }}
                    >
                      <SelectTrigger
                        className={cn(
                          selectTriggerClass,
                          errors.assignee && "border-[#F04438]",
                        )}
                      >
                        <SelectValue placeholder="Select an admin" />
                      </SelectTrigger>
                      <SelectContent>
                        {agents.map((agent) => (
                          <SelectItem key={agent.id} value={String(agent.id)}>
                            {agent.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FieldError message={errors.assignee} />
                  </>
                ) : (
                  <>
                    <UserSearchSelectWithSkeleton
                      id="assignTo"
                      role="admin"
                      source="support"
                      label="Assign to"
                      hideLabel
                      compact
                      invalid={Boolean(errors.assignee)}
                      leadingIcon={<Search className="size-4" />}
                      placeholder="Search for an admin"
                      value={{ userId: assignToId, userName: assignToName }}
                      onSelect={(userId, userName) => {
                        setAssignToId(userId);
                        setAssignToName(userName);
                        if (userId) clearError("assignee");
                      }}
                    />
                    <FieldError message={errors.assignee} />
                  </>
                )}
              </div>
            )}

            {files.length > 0 && (
              <ul className="flex flex-wrap gap-2">
                {files.map((file, index) => (
                  <li
                    key={`${file.name}-${index}`}
                    className="flex max-w-full items-center gap-1.5 rounded-lg bg-[#F2F4F7] py-1 pl-2.5 pr-1 text-[12px] text-[#344054]"
                  >
                    <span className="max-w-48 truncate">{file.name}</span>
                    <button
                      type="button"
                      aria-label={`Remove ${file.name}`}
                      onClick={() =>
                        setFiles((prev) => prev.filter((_, i) => i !== index))
                      }
                      className="flex size-5 items-center justify-center rounded text-[#667085] hover:bg-[#E4E6EB]"
                    >
                      <X className="size-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E4E6EB] px-6 py-4">
            <label className="flex cursor-pointer items-center gap-2 text-[13px] text-[#475467]">
              <input
                type="checkbox"
                checked={sendSms}
                onChange={(e) => setSendSms(e.target.checked)}
                className="size-4 rounded border-[#D0D5DD] accent-primary"
              />
              SMS the ticket number to the customer
            </label>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={handleClose}
                className="h-10 rounded-lg border-[#E4E6EB] px-4 text-[14px] font-medium text-[#344054]"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={creatingTicket}
                className="h-10 rounded-lg bg-primary px-4 text-[14px] font-medium text-white hover:bg-primary/90 disabled:opacity-70"
              >
                {creatingTicket ? "Creating..." : "Create ticket"}
              </Button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
