/** Fallback category slugs when options endpoint is unavailable */
export const TICKET_CATEGORIES = [
  { value: "order", label: "Order" },
  { value: "delivery", label: "Delivery" },
  { value: "payment", label: "Payment" },
  { value: "refund", label: "Refund" },
  { value: "product", label: "Product" },
  { value: "account", label: "Account" },
  { value: "technical", label: "Technical" },
  { value: "general", label: "General" },
  { value: "other", label: "Other" },
] as const;

export type TicketCategorySlug = (typeof TICKET_CATEGORIES)[number]["value"];

/** Fallback priorities; create modal prefers GET /options values (normal | high | urgent) */
export const TICKET_PRIORITIES = [
  { value: "normal", label: "Normal" },
  { value: "high", label: "High" },
  { value: "urgent", label: "Urgent" },
] as const;

export type TicketPrioritySlug = (typeof TICKET_PRIORITIES)[number]["value"];

/** Status: API expects open | in_progress | waiting_user | resolved | closed */
export const TICKET_STATUSES = [
  { value: "open", label: "Open" },
  { value: "in_progress", label: "In progress" },
  { value: "waiting_user", label: "Waiting user" },
  { value: "resolved", label: "Resolved" },
  { value: "closed", label: "Closed" },
] as const;

export type CreateTicketFormData = {
  customerName: string;
  customerId: number | null;
  category: TicketCategorySlug | "";
  assignTo: string;
  assignToId: number | null;
  priority: TicketPrioritySlug | "";
  orderId: string;
  refundId: string;
  subject: string;
  description: string;
  files: File[];
};

export const initialCreateTicketFormData: CreateTicketFormData = {
  customerName: "",
  customerId: null,
  category: "",
  assignTo: "",
  assignToId: null,
  priority: "normal",
  orderId: "",
  refundId: "",
  subject: "",
  description: "",
  files: [],
};
