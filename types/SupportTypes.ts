/** Support ticket type / category (legacy UI) */
export type TicketType = "Complaint" | "Request" | "Enquiry" | "Suggestion";

/** Support ticket status (legacy UI) */
export type TicketStatus = "Open" | "Closed" | "Overdue" | "Resolved";

/** API status from GET admin/support/tickets */
export type TicketStatusApi =
  | "open"
  | "in_progress"
  | "waiting_user"
  | "resolved"
  | "closed";

/** User summary nested in ticket response */
export type SupportTicketUser = {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  amount_spent?: number | string;
  total_orders?: number;
  /** Detail payload uses `avatar`; older shapes may use `avatar_url`. */
  avatar?: string | null;
  avatar_url?: string | null;
};

export type SupportCustomerContextTicket = {
  id: number;
  ticket_number: string;
  channel?: string | null;
  subject: string;
  status: TicketStatusApi | string;
  created_at: string;
};

export type SupportCustomerContextOrder = {
  id?: number;
  order_number?: string;
  status?: string;
  total?: number | string;
  created_at?: string;
  [key: string]: unknown;
};

export type SupportCustomerContext = {
  recent_orders?: SupportCustomerContextOrder[];
  previous_tickets?: SupportCustomerContextTicket[];
};

/** Single ticket from GET admin/support/tickets (data.tickets[]) – analytics in response is ignored; use statistics endpoint for stats */
export type SupportTicketApi = {
  id: number;
  user_id: number;
  customer_id?: number | null;
  order_id?: string | number | null;
  refund_id?: string | number | null;
  ticket_number: string;
  subject: string;
  description: string;
  category: string;
  priority: string;
  status: TicketStatusApi;
  assigned_at: string | null;
  assigned_to: number | null;
  first_response_at: string | null;
  resolved_at: string | null;
  closed_at: string | null;
  response_count: number;
  /** in_app | live_chat | chatbot */
  channel?: string | null;
  satisfaction_rating: number | null;
  satisfaction_comment: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  user: SupportTicketUser;
  assigned_admin: SupportTicketUser | null;
};

/** Reply from GET admin/support/tickets/:id (data.replies[]) */
export type SupportTicketReply = {
  id: number;
  ticket_id: number;
  user_id?: number;
  message: string;
  sender_type?: "admin" | "customer" | "user" | string;
  is_internal_note?: boolean;
  is_staff?: boolean;
  read_at?: string | null;
  created_at: string;
  updated_at?: string;
  deleted_at?: string | null;
  user?: SupportTicketUser;
  attachments?: SupportTicketAttachment[];
  [key: string]: unknown;
};

/** Attachment from GET admin/support/tickets/:id (data.attachments[]) */
export type SupportTicketAttachment = {
  id: number;
  file_name?: string;
  url?: string;
  size?: number;
  created_at?: string;
  [key: string]: unknown;
};

/** Single ticket detail from GET admin/support/tickets/:id (includes replies and attachments) */
export type SupportTicketDetail = SupportTicketApi & {
  replies: SupportTicketReply[];
  attachments: SupportTicketAttachment[];
  customer_context?: SupportCustomerContext | null;
};

/** Pagination from GET admin/support/tickets (data.pagination) */
export type SupportTicketsPagination = {
  total: number;
  per_page: number;
  current_page: number;
  last_page: number;
};

/** Support ticket – legacy shape (kept for single-ticket detail if needed) */
export type SupportTicket = {
  id: string;
  createdDate: string;
  ticketId: string;
  ticketType: TicketType;
  createdBy: string;
  subject: string;
  description: string;
  status: TicketStatus;
  role: string;
  resolver: string;
};

export type SupportStatCardOpen = {
  count: number;
  past_due_count?: number;
  subtitle?: string;
};

export type SupportStatCardWaiting = {
  count: number;
  auto_close_days?: number;
  subtitle?: string;
};

export type SupportStatCardResolvedToday = {
  count: number;
  happy_percentage?: number;
  subtitle?: string;
};

export type SupportStatCardFirstReply = {
  minutes: number;
  formatted?: string;
  target_minutes?: number;
  subtitle?: string;
};

export type SupportStatisticsCards = {
  open?: SupportStatCardOpen;
  waiting_on_customer?: SupportStatCardWaiting;
  resolved_today?: SupportStatCardResolvedToday;
  first_reply?: SupportStatCardFirstReply;
};

/** Response from GET {{base_url}}/admin/support/tickets/statistics */
export type SupportStatistics = {
  period?: string;
  total_tickets: number;
  open_tickets: number;
  in_progress_tickets: number;
  resolved_tickets: number;
  closed_tickets: number;
  high_priority_count: number;
  avg_resolution_time_hours: number;
  avg_satisfaction_rating: number;
  by_category: Record<string, number>;
  by_priority: Record<string, number>;
  by_status: Record<string, number>;
  response_rate_percentage: number;
  tat_breakdown?: ResolutionTatBreakdown;
  past_due_count?: number;
  waiting_on_customer_count?: number;
  auto_close_days?: number;
  resolved_today_count?: number;
  happy_percentage?: number;
  avg_first_reply_minutes?: number;
  first_reply_target_minutes?: number;
  header_subtitle?: string;
  cards?: SupportStatisticsCards;
};

/** TAT breakdown from GET .../support/tickets/statistics/resolution */
export type ResolutionTatBreakdown = {
  within_tat: number;
  exceeded_tat: number;
  within_tat_percentage: number;
  exceeded_tat_percentage: number;
  tat_hours: number;
};

/** Response from GET .../support/tickets/statistics/resolution?period=weekly|monthly|yearly */
export type ResolutionStatistics = {
  period: string;
  response_rate_percentage: number;
  tat_breakdown: ResolutionTatBreakdown;
};

export type ResolutionPeriod = "weekly" | "monthly" | "yearly" | "all";

/** Response from GET .../support/tickets/statistics/categories?period= */
export type CategoryStatistics = {
  period: string;
  by_category: Record<string, number>;
};

/** Query params for GET admin/support/tickets (plus UI-only `append`) */
export type TicketListOptions = {
  append?: boolean;
  search?: string;
  status?: TicketStatusApi;
  category?: string;
  priority?: string;
  channel?: string;
  assigned_to?: number;
};

export type SupportState = {
  /** List from GET admin/support/tickets – only data.tickets and data.pagination are used; analytics in response is ignored */
  tickets: SupportTicketApi[];
  pagination: SupportTicketsPagination | null;
  loadingTickets: boolean;
  ticketsError: string | null;

  /** Single ticket from GET admin/support/tickets/:id (detail view) */
  singleTicket: SupportTicketDetail | null;
  loadingSingleTicket: boolean;
  singleTicketError: string | null;

  /** Statistics from GET admin/support/tickets/statistics only (never from list response analytics) */
  statistics: SupportStatistics | null;
  loadingStatistics: boolean;
  statisticsError: string | null;

  /** Resolution statistics from GET .../support/tickets/statistics/resolution?period= */
  resolutionStatistics: ResolutionStatistics | null;
  loadingResolutionStatistics: boolean;
  resolutionStatisticsError: string | null;

  /** Category statistics from GET .../support/tickets/statistics/categories?period= */
  categoryStatistics: CategoryStatistics | null;
  loadingCategoryStatistics: boolean;
  categoryStatisticsError: string | null;

  /** Unfiltered recent tickets, used only for the list-page metric cards */
  metricTickets: SupportTicketApi[];
  fetchMetricTickets: () => Promise<void>;

  fetchTickets: (
    page?: number,
    perPage?: number,
    options?: TicketListOptions
  ) => Promise<boolean>;

  /** POST admin/support/tickets/:id/assign */
  assigningTicket: boolean;
  assignTicket: (
    ticketId: string | number,
    assignedTo: number
  ) => Promise<boolean>;

  /** POST admin/support/upload-attachment (multipart) */
  uploadingAttachment: boolean;
  uploadTicketAttachment: (
    ticketId: string | number,
    file: File
  ) => Promise<{ ok: true } | { ok: false; message: string }>;
  fetchSingleTicket: (id: string | number) => Promise<boolean>;
  clearSingleTicket: () => void;
  fetchSupportStatistics: () => Promise<boolean>;
  fetchResolutionStatistics: (period?: ResolutionPeriod) => Promise<boolean>;
  fetchCategoryStatistics: (period?: ResolutionPeriod) => Promise<boolean>;

  /** PATCH admin/support/tickets/:id/priority */
  updatingPriority: boolean;
  updateTicketPriority: (
    ticketId: string | number,
    priority: string
  ) => Promise<boolean>;

  /** PATCH admin/support/tickets/:id/status */
  updatingStatus: boolean;
  updateTicketStatus: (
    ticketId: string | number,
    status: string
  ) => Promise<boolean>;

  /** POST admin/support/tickets/:id/reply */
  addingReply: boolean;
  addTicketReply: (
    ticketId: string | number,
    message: string,
    isInternalNote?: boolean
  ) => Promise<boolean>;

  /** POST admin/support/tickets (create ticket, multipart) */
  creatingTicket: boolean;
  createTicket: (payload: CreateTicketRequest) => Promise<CreateTicketResult>;

  /** GET admin/support/tickets/options */
  ticketOptions: SupportTicketOptions | null;
  loadingTicketOptions: boolean;
  fetchTicketOptions: () => Promise<boolean>;
};

export type SupportOptionItem = {
  value: string;
  label: string;
};

export type SupportAgentOption = {
  id: number;
  name: string;
  email?: string | null;
};

export type SupportOrderOption = {
  id?: number;
  order_number: string;
  status?: string | null;
  total?: number | string | null;
  created_at?: string | null;
};

/** Response from GET admin/support/tickets/options (ignore customer_orders; use GET /admin/orders?user_id=) */
export type SupportTicketOptions = {
  channels: SupportOptionItem[];
  categories: SupportOptionItem[];
  priorities: SupportOptionItem[];
  agents: SupportAgentOption[];
};

/** Body for POST admin/support/tickets (multipart/form-data) */
export type CreateTicketRequest = {
  user_id: number;
  category: string;
  subject: string;
  description?: string;
  assigned_to: number;
  priority?: string;
  channel?: string;
  /** Numeric order id (not order_number) */
  order_id?: string | number | null;
  send_sms?: boolean;
  /** Up to 5 files sent as attachments[] */
  attachments?: File[];
};

export type CreateTicketResult =
  | { ok: true; data: unknown }
  | {
      ok: false;
      message: string;
      /** Field errors from 422 `data`, e.g. { subject: ["..."] } */
      errors?: Record<string, string[]>;
    };
