export type RiderChatParticipant = {
  id: number;
  name: string;
  avatar?: string | null;
  last_seen_label?: string | null;
  phone?: string | null;
  phone_number?: string | null;
};

export type RiderChatConversation = {
  conversation_id: number;
  plenti_delivery_id?: number | null;
  order_id?: number | null;
  order_number?: string | null;
  order_status?: string | null;
  delivery_address?: string | null;
  items_count?: number | null;
  total?: number | string | null;
  payment_status?: string | null;
  rider: RiderChatParticipant;
  customer?: RiderChatParticipant | null;
  last_message_preview: string;
  last_message_at: string;
  unread_count: number;
};

export type RiderChatMessage = {
  id: number;
  sender_type: string;
  sender_id: number | null;
  sender_name: string;
  sent_by_admin?: boolean;
  delivered_as_rider?: boolean;
  message_type: string;
  message: string;
  image_url: string | null;
  media_url?: string | null;
  media_mime?: string | null;
  media_filename?: string | null;
  duration_seconds?: number | null;
  is_read: boolean;
  read_at: string | null;
  sent_at: string;
  is_outgoing?: boolean;
};

export type RiderChatThreadConversation = {
  plenti_delivery_id?: number | null;
  order_id?: number | null;
  order_number?: string | null;
  order_status?: string | null;
  delivery_address?: string | null;
  items_count?: number | null;
  total?: number | string | null;
  payment_status?: string | null;
  rider: RiderChatParticipant;
  customer?: RiderChatParticipant | null;
};

export type RiderChatMessagesResponse = {
  status: string;
  code?: number;
  message?: string;
  data?: {
    conversation?: RiderChatThreadConversation;
    messages?:
      | RiderChatMessage[]
      | {
          data?: RiderChatMessage[];
          current_page?: number;
          last_page?: number;
          per_page?: number;
          total?: number;
        };
    items?: RiderChatMessage[];
    pagination?: {
      current_page?: number;
      per_page?: number;
      total?: number;
      last_page?: number;
    };
  };
  timestamp?: string;
};

export type RiderChatConversationsResponse = {
  status: string;
  code?: number;
  message?: string;
  data?: {
    items?: RiderChatConversation[];
    pagination?: {
      current_page?: number;
      per_page?: number;
      total?: number;
      last_page?: number;
    };
  };
  timestamp?: string;
};

export type RiderChatStaffMember = {
  id: number;
  user_id: number;
  name: string;
  full_name: string;
  email: string;
  initials: string;
  staff_role: string;
  role_label: string;
  presence_status: string;
  is_favorited: boolean;
  joined_at: string;
};

export type RiderChatStaffResponse = {
  success?: boolean;
  status?: string;
  code?: number;
  message?: string;
  data?:
    | RiderChatStaffMember[]
    | {
        items?: RiderChatStaffMember[];
      };
  meta?: {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
  };
};

export type RiderChatOpenResponse = {
  status: string;
  code?: number;
  message?: string;
  data?: {
    plenti_delivery_id?: number;
    conversation?: RiderChatConversation | RiderChatThreadConversation;
  };
  timestamp?: string;
};

export type RiderChatCall = {
  id: number;
  rider_id?: number | null;
  status: string;
  expires_in_seconds?: number | null;
  started_at?: number;
  rejoined?: boolean;
};

export type RiderChatCallSignalPayload = {
  type: string;
  data: Record<string, unknown>;
};

export type RiderChatCallActionResult = {
  ok: boolean;
  alreadyInProgress?: boolean;
  call?: RiderChatCall | null;
  message?: string;
};

export type RiderChatState = {
  conversations: RiderChatConversation[];
  staff: RiderChatStaffMember[];
  threadByRiderId: Record<number, RiderChatThreadConversation>;
  messagesByRiderId: Record<number, RiderChatMessage[]>;
  activeCallByRiderId: Record<number, RiderChatCall | null>;
  activeRiderId: number | null;
  loadingConversations: boolean;
  loadingStaff: boolean;
  loadingMessages: boolean;
  sendingMessage: boolean;
  callActionLoading: boolean;
  conversationsError: string | null;
  staffError: string | null;
  messagesError: string | null;
  fetchConversations: (params?: {
    search?: string;
    per_page?: number;
  }) => Promise<boolean>;
  fetchStaff: (params?: { page?: number; search?: string }) => Promise<boolean>;
  fetchMessages: (riderId: number, search?: string) => Promise<boolean>;
  openRiderChat: (riderId: number) => Promise<boolean>;
  sendMessage: (
    riderId: number,
    message?: string,
    file?: File,
    durationSeconds?: number,
  ) => Promise<boolean>;
  markConversationRead: (riderId: number) => Promise<boolean>;
  startCall: (riderId: number) => Promise<RiderChatCallActionResult>;
  acceptCall: (
    riderId: number,
    callId: number,
  ) => Promise<RiderChatCallActionResult>;
  endCall: (
    riderId: number,
    callId: number,
  ) => Promise<RiderChatCallActionResult>;
  sendCallSignal: (
    riderId: number,
    callId: number,
    payload: RiderChatCallSignalPayload,
  ) => Promise<boolean>;
  clearActiveCall: (riderId: number) => void;
  setActiveRiderId: (riderId: number | null) => void;
  clearChat: () => void;
};
