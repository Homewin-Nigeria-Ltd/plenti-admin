export type RiderStatus = "active" | "busy" | "suspended" | (string & {});

export type RiderRole = {
  id: number;
  name: string;
  slug: string;
  description?: string | null;
  is_system?: boolean;
  created_at?: string;
  updated_at?: string;
};

export type RiderActiveOrder = {
  id?: number;
  order_number?: string | null;
  number?: string | null;
};

export type RiderDocumentStatus =
  | "approved"
  | "pending"
  | "rejected"
  | (string & {});

export type RiderDocument = {
  id?: number;
  name?: string;
  label?: string;
  type?: string;
  document_type?: string;
  status?: RiderDocumentStatus;
  subtitle?: string | null;
  expires_at?: string | null;
  verification_note?: string | null;
  file_url?: string | null;
  reviewed_at?: string | null;
  file_name?: string | null;
  file_size_bytes?: number | null;
  is_expired?: boolean;
  is_warning?: boolean;
  status_detail?: string | null;
  attention_message?: string | null;
  required?: boolean;
  state?: string;
  needs_attention?: boolean;
};

export type RiderApplication = {
  phone?: string;
  email?: string;
  vehicle_type?: string;
  submitted_at?: string;
  onboarding_status?: string;
  rejection_reason?: string | null;
};

export type RiderVehicleType = "motorcycle" | "bicycle" | "van" | (string & {});

export type RiderDocumentsUploaded = {
  uploaded?: number;
  required?: number;
  label?: string;
};

export type AdminRider = {
  id: number;
  name: string;
  email: string;
  phone?: string;
  phone_number?: string;
  avatar?: string | null;
  avatar_url?: string | null;
  permissions_list?: string[];
  roles?: RiderRole[];
  vehicle_type?: RiderVehicleType | string | null;
  vehicle_label?: string | null;
  date_added?: string | null;
  date_added_label?: string | null;
  date_joined?: string | null;
  order_completed_at?: string | null;
  onboarding_status?: string | null;
  onboarding_status_label?: string | null;
  rider_status?: string | null;
  rider_status_label?: string | null;
  documents?: RiderDocument[] | null;
  documents_uploaded?: RiderDocumentsUploaded | null;
  completed_rides?: number;
  total_orders?: number;
  amount_spent?: number | string;
  location?: string | null;
  location_city?: string | null;
  location_state?: string | null;
  address?: string | null;
  status?: string | null;
  created_at?: string | null;
  joined_at?: string | null;
  submitted_at?: string | null;
  rating?: number | string | null;
  current_order_number?: string | null;
  current_order_id?: number | null;
  active_order_number?: string | null;
  active_order_id?: number | null;
  current_order?: string | RiderActiveOrder | null;
  active_order?: RiderActiveOrder | null;
  is_assignable?: boolean;
  bank_name?: string | null;
  bank_account_number?: string | null;
  bank_account_name?: string | null;
  has_bank_account?: boolean;
  warehouse_id?: number | null;
  warehouse_name?: string | null;
  vehicle_plate_number?: string | null;
  vehicle_capacity_kg?: number | null;
  vehicle_capacity_label?: string | null;
  live_status?: string | null;
  live_status_label?: string | null;
  live_status_detail?: string | null;
  live_status_warning?: boolean;
  broadcast_eligible?: boolean;
  distance_km?: number | null;
  deliveries_today?: number | null;
  onboarding_stage?: string | null;
  onboarding_stage_label?: string | null;
  documents_progress_label?: string | null;
  documents_progress_pct?: number | null;
  applied_ago_label?: string | null;
  recommended_action?: string | null;
  home_address?: string | null;
  since_label?: string | null;
};

export type RiderApplicationChecks = {
  guarantor_call?: {
    confirmed?: boolean;
    label?: string;
    guarantor_name?: string;
    guarantor_phone?: string;
    confirmed_at?: string | null;
  };
  phone_verified?: {
    verified?: boolean;
    label?: string;
  };
  lives?: {
    address?: string;
    distance_km?: number;
    warehouse_name?: string;
    label?: string;
  };
};

export type RiderRejectionOption = {
  code: string;
  label: string;
};

export type RiderApplicationReviewData = {
  rider: AdminRider;
  application?: RiderApplication | null;
  documents?: RiderDocument[] | null;
  checks?: RiderApplicationChecks | null;
  rejection_reason_options?: RiderRejectionOption[] | null;
};

export type RiderCurrentDelivery = {
  plenti_delivery_id: number;
  order_id: number;
  order_number: string;
  status: string;
};

export type RiderKpis = {
  trips_this_month?: { month?: string; count?: number; today_count?: number };
  on_time?: { percentage?: number; subtitle?: string };
  rating?: { average?: number; reviews_count?: number };
  earnings_this_month?: { month?: string; total?: number; per_trip_average?: number };
};

export type RiderTodayTrip = {
  plenti_delivery_id?: number;
  order_id?: number;
  order_number?: string;
  customer_name?: string;
  area?: string;
  time_label?: string;
  duration_minutes?: number | null;
  duration_label?: string;
  status?: string;
  status_label?: string;
};

export type RiderReview = {
  id?: number;
  order_number?: string;
  rating?: number;
  comment?: string;
  reviewer_name?: string;
  rated_at?: string;
  rated_ago_label?: string;
};

export type RiderDetailData = {
  rider: AdminRider;
  current_delivery?: RiderCurrentDelivery | null;
  kpis?: RiderKpis | null;
  todays_trips?: {
    avg_broadcast_accept_seconds?: number;
    avg_broadcast_accept_label?: string;
    items?: RiderTodayTrip[];
  } | null;
  documents?: RiderDocument[] | null;
  latest_reviews?: RiderReview[] | null;
};

export type RiderDocumentSlot = {
  document_type: string;
  label: string;
  required?: boolean;
  state?: string;
  needs_attention?: boolean;
  attention_message?: string | null;
  expires_at?: string | null;
  file_url?: string | null;
};

export type RiderDocumentsChecklist = {
  documents_needing_attention_count?: number;
  attention_banner?: string | null;
  slots?: RiderDocumentSlot[];
};

export type CreateRiderPayload = {
  full_name: string;
  phone_number: string;
  email?: string;
  home_address: string;
  vehicle_type: string;
  vehicle_plate_number: string;
  warehouse_id: number;
  send_sms?: boolean;
};

export type UpdateRiderPayload = Partial<
  Omit<CreateRiderPayload, "send_sms">
>;

export type CreateRiderResponse = {
  status?: string | boolean;
  success?: boolean;
  code?: number;
  message?: string;
  data?: AdminRider & { documents_checklist?: RiderDocumentsChecklist };
  errors?: Record<string, string[]>;
  timestamp?: string;
};

export type RiderDetailResponse = {
  status?: string | boolean;
  success?: boolean;
  code?: number;
  message?: string;
  data: RiderDetailData;
  timestamp?: string;
};

export type RiderApplicationReviewResponse = {
  status?: string | boolean;
  success?: boolean;
  code?: number;
  message?: string;
  data: RiderApplicationReviewData;
  timestamp?: string;
};

export type RiderSummary = {
  total: number;
  free: number;
  on_delivery: number;
  offline: number;
};

export type RiderTabCounts = {
  all_riders: number;
  onboarding: number;
  order_assignments: number;
  chat_unread: number;
};

export type RiderWarehouseOption = {
  id: number;
  name: string;
};

export type RiderOnboardingStage = {
  step: number;
  key: string;
  label: string;
  count: number;
  subtitle: string;
};

export type RiderListMeta = {
  summary?: RiderSummary | null;
  tab_counts?: RiderTabCounts | null;
  warehouses?: RiderWarehouseOption[];
};

export type RidersListResponse = {
  status?: string | boolean;
  success?: boolean;
  code?: number;
  message?: string;
  data?: RiderListMeta & {
    items?: AdminRider[];
    pagination?: {
      current_page?: number;
      last_page?: number;
      per_page?: number;
      total?: number;
    };
  };
  timestamp?: string;
};

export type OnboardingListResponse = {
  status?: string | boolean;
  success?: boolean;
  code?: number;
  message?: string;
  data?: RiderListMeta & {
    stages?: RiderOnboardingStage[];
    items?: AdminRider[];
    pagination?: {
      current_page?: number;
      last_page?: number;
      per_page?: number;
      total?: number;
    };
  };
  timestamp?: string;
};

export type OrderAssignment = {
  plenti_delivery_id: number;
  order_id?: number;
  order_number: string;
  warehouse_id?: number | null;
  warehouse_name?: string | null;
  delivery_status?: string;
  is_broadcast?: boolean;
  broadcast_status?: string;
  broadcast_status_label?: string;
  broadcast_status_detail?: string | null;
  broadcast_status_warning?: boolean;
  riders_who_see_it?: {
    visible_count?: number;
    eligible_count?: number;
    declined_count?: number;
    label?: string;
  };
  can_manual_assign?: boolean;
  assigned_at?: string | null;
  rider?: { id?: number; name?: string; avatar?: string | null } | null;
  customer_name?: string | null;
  delivery_address?: string | null;
};

export type WarehouseReadiness = {
  warehouse_id: number;
  warehouse_name: string;
  free_in_radius: number;
  on_delivery_hidden: number;
  free_too_far: number;
  is_healthy: boolean;
  health_message?: string;
};

export type OrderAssignmentsResponse = {
  status?: string | boolean;
  success?: boolean;
  message?: string;
  data?: RiderListMeta & {
    broadcast_rules?: {
      radius_meters?: number;
      hide_while_on_delivery?: boolean;
      alert_admin_after_minutes?: number;
    };
    items?: OrderAssignment[];
    warehouse_readiness?: WarehouseReadiness[];
    pagination?: {
      current_page?: number;
      last_page?: number;
      per_page?: number;
      total?: number;
    };
  };
};

export type RiderListSlice = {
  riders: AdminRider[];
  loading: boolean;
  error: string | null;
  currentPage: number;
  lastPage: number;
  perPage: number;
  totalItems: number;
  lastQuery: {
    page: number;
    search: string;
    rider_status?: string;
    warehouse_id?: number;
    status?: string;
    stage?: string;
  };
};

export type RiderRejectPayload = {
  reason_code: string;
  rejection_reason: string;
  sms_message?: string;
  allow_reapply?: boolean;
  reapply_after_days?: number;
};

export type RiderState = RiderListSlice & {
  onboarding: RiderListSlice;
  summary: RiderSummary | null;
  tabCounts: RiderTabCounts | null;
  warehouses: RiderWarehouseOption[];
  onboardingStages: RiderOnboardingStage[];
  assignments: OrderAssignment[];
  warehouseReadiness: WarehouseReadiness[];
  broadcastRules: {
    radius_meters?: number;
    hide_while_on_delivery?: boolean;
    alert_admin_after_minutes?: number;
  } | null;
  assignmentsLoading: boolean;
  assignmentsPage: number;
  assignmentsLastPage: number;
  assignmentsTotal: number;
  singleRider: AdminRider | null;
  currentDelivery: RiderCurrentDelivery | null;
  riderKpis: RiderKpis | null;
  todaysTrips: RiderDetailData["todays_trips"];
  riderDocuments: RiderDocument[];
  latestReviews: RiderReview[];
  applicationReview: RiderApplicationReviewData | null;
  loadingSingle: boolean;
  suspending: boolean;
  fetchRiders: (params?: {
    page?: number;
    search?: string;
    rider_status?: string;
    warehouse_id?: number;
    status?: string;
  }) => Promise<boolean>;
  fetchOnboardingRiders: (params?: {
    page?: number;
    search?: string;
    stage?: string;
  }) => Promise<boolean>;
  fetchOrderAssignments: (params?: {
    page?: number;
    search?: string;
    warehouse_id?: number;
  }) => Promise<boolean>;
  fetchRiderDetail: (id: number) => Promise<boolean>;
  fetchApplicationReview: (id: number) => Promise<boolean>;
  suspendRider: (id: number) => Promise<boolean>;
  unsuspendRider: (id: number) => Promise<boolean>;
  clearSingleRider: () => void;
  creatingRider: boolean;
  createRider: (payload: CreateRiderPayload) => Promise<{
    ok: boolean;
    message?: string;
    data?: CreateRiderResponse["data"];
    errors?: Record<string, string[]>;
  }>;
  updateRider: (
    riderId: number,
    payload: UpdateRiderPayload,
  ) => Promise<{
    ok: boolean;
    message?: string;
    data?: CreateRiderResponse["data"];
    errors?: Record<string, string[]>;
  }>;
  loadRiderForResume: (
    riderId: number,
  ) => Promise<{ rider: AdminRider; documents: RiderDocument[] } | null>;
  uploadRiderDocument: (
    riderId: number,
    payload: { document_type: string; file: File; expires_at?: string },
  ) => Promise<{ ok: boolean; message?: string; checklist?: RiderDocumentsChecklist }>;
  sendOnboardingSms: (riderId: number) => Promise<{ ok: boolean; message?: string }>;
  remindRider: (riderId: number) => Promise<{ ok: boolean; message?: string }>;
  requestDocuments: (
    riderId: number,
    payload: { document_types: string[]; message?: string; send_sms?: boolean },
  ) => Promise<{ ok: boolean; message?: string }>;
  reviewDocument: (
    riderId: number,
    documentId: number,
    payload: { status: string; verification_note?: string },
  ) => Promise<boolean>;
  reassignDelivery: (deliveryId: number, newRiderId: number) => Promise<boolean>;
  reviewingApplication: boolean;
  approveOnboardingRider: (
    id: number,
    payload: { warehouse_id: number },
  ) => Promise<boolean>;
  rejectOnboardingRider: (id: number, payload: RiderRejectPayload) => Promise<boolean>;
};
