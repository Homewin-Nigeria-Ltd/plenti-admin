/** Body for PUT {{base_url}}/api/admin/account-settings/profile */
export type UpdateProfileRequest = {
  name: string;
  avatar_url?: string | null;
};

export type AccountBusinessSettings = {
  logo_url: string | null;
  business_name: string;
  display_name: string;
  support_phone: string;
  support_email: string;
  head_office: string;
  currency: string;
  time_zone: string;
  date_format: string;
};

export type SaveAccountSettingsRequest = {
  business?: Partial<AccountBusinessSettings>;
  account?: {
    name?: string;
    email?: string;
    avatar_url?: string | null;
  };
};

/** Body for PUT {{base_url}}/api/admin/account-settings/password */
export type UpdatePasswordRequest = {
  current_password: string;
  new_password: string;
  new_password_confirmation: string;
};

/** GET {{base_url}}/api/admin/account-settings/sessions */
export type AccountSession = {
  id: number;
  device: string | null;
  ip_address: string | null;
  last_used_at: string | null;
  signed_in_at: string;
  is_current: boolean;
};

/** Logged-in admin account from GET {{base_url}}/api/admin/account-settings */
export type AccountSettingsUser = {
  id: number;
  social_id: string | null;
  social_type: string | null;
  name: string;
  email: string;
  role: string;
  department: string | null;
  position: string | null;
  created_by: number | null;
  status: string;
  is_verified: boolean;
  phone: string | null;
  address: string | null;
  avatar_url: string | null;
  points: number;
  trust_score: number;
  is_admin: boolean;
  account_locked: number;
  enabled: number;
  email_verified_at: string | null;
  phone_verified_at: string | null;
  otp_expires_at: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  amount_spent: number;
  total_orders: number;
  permissions_list?: string[];
  roles: {
    id: number;
    name: string;
    slug: string;
    permissions?: {
      id?: number;
      name?: string;
      slug?: string;
    }[];
  }[];
  permissions: string[];
};

export type AdminUserStatus = "active" | "pending" | "inactive" | (string & {});

export type AdminUser = {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  role: string | null;
  role_slug?: string | null;
  is_admin: boolean;
  status: AdminUserStatus;
  is_verified: boolean;
  avatar_url: string | null;
  department: string | null;
  position: string | null;
  created_by_name: string | null;
  total_orders: number;
  amount_spent: string;
  spent_formatted?: string | null;
  masked_phone?: string | null;
  role_label?: string | null;
  status_badge?: string | null;
  joined_label?: string | null;
  location?: string | null;
  address?: string | null;
  city?: string | null;
  warehouses?: string | null;
  last_active_at?: string | null;
  last_active_label?: string | null;
  two_step_login?: boolean | null;
  two_step_label?: string | null;
  wallet_balance?: number;
  wallet_balance_formatted?: string | null;
  pay_later_approved?: boolean | null;
  team_name?: string | null;
  first_order_at?: string | null;
  latest_order_at?: string | null;
  first_order_date?: string | null;
  latest_order_date?: string | null;
  joined_date: string;
  last_updated: string;
};

export type UserRoleOption = {
  id: number | null;
  name: string;
  slug: string;
  description: string;
  permissions: { id?: number; name: string; slug?: string }[];
};

export type UserWarehouseOption = {
  id: number;
  name: string;
  location?: string | null;
};

export type UserTransferTarget = {
  id: number;
  name: string;
  team: string | null;
};

export type UsersOptions = {
  roles: UserRoleOption[];
  warehouses: UserWarehouseOption[];
};

export type DeactivatePreview = {
  name: string;
  role: string | null;
  team: string | null;
  subtitle: string | null;
  customers_count: number;
  open_orders_count: number;
  commission_amount: number;
  commission_formatted: string | null;
  will_revoke_sessions: boolean;
  requires_reassignment: boolean;
  transfer_targets: UserTransferTarget[];
};

export type DeactivateResult = {
  message: string | null;
  undo_token: string | null;
};

export type UserTabCounts = {
  customers: number | null;
  admin_users: number | null;
};

export type CustomerProfile = {
  header_subtitle: string | null;
  user: AdminUser;
  kpis: {
    orders: { count: number; subtitle: string };
    spent: { total_formatted: string; subtitle: string };
    wallet: { balance_formatted: string; subtitle: string };
    refunds: { count: number; subtitle: string };
  };
  orders: {
    id: number;
    order_number: string;
    items_summary: string;
    total_formatted: string;
    status: string;
    status_label: string;
  }[];
  addresses: {
    id: number;
    label: string;
    is_default: boolean;
    formatted_address: string;
  }[];
  pay_later: {
    status: string;
    status_label: string;
    limit_formatted: string;
    in_use_formatted: string;
    active_agreement_reference: string | null;
    next_payment_label: string | null;
    paid_on_time_label: string | null;
  } | null;
  support_tickets: {
    id: number;
    ticket_number: string;
    subject: string;
    status: string;
    status_label: string;
  }[];
};

export type UserStats = {
  total_revenue: string;
  total_orders: number;
  refunds: number;
  net_profit: string;
};

export type AdminDetailsResponse = {
  status?: string;
  success?: boolean;
  data: AdminUser;
};

export type CreateUserRequest = {
  full_name: string;
  email: string;
  phone?: string;
  role_slug?: string;
  role_id?: number;
  role?: string;
  warehouse_ids?: number[];
  all_warehouses: boolean;
};

export type CreateUserResponse = {
  status: string;
  message: string;
  invite_sent?: boolean;
  invite_expires_at?: string;
  data: AdminUser;
};

export type ApiValidationError = {
  message: string;
  errors: Record<string, string[]>;
};

export type CreateUserResult =
  | { ok: true; data: CreateUserResponse }
  | { ok: false; message: string; errors?: Record<string, string[]> };

export type AdminRoleTab = {
  key: string;
  label: string;
  count?: number | null;
};

export type UserState = {
  users: AdminUser[];
  loadingUsers: boolean;
  loadingSingleUser: boolean;
  creatingUser: boolean;
  actingUser: boolean;
  error: string | null;
  currentPage: number;
  lastPage: number;
  perPage: number;
  totalItems: number;
  tabCounts: UserTabCounts;
  roleTabs: AdminRoleTab[];
  lastQuery: {
    page: number;
    search: string;
    role: "admin" | "customer";
    role_filter: string;
    segment: string;
  };
  singleUser: AdminUser | null;
  customerProfile: CustomerProfile | null;
  adminDetails: AdminUser | null;
  loadingAdminDetails: boolean;
  adminDetailsError: string | null;
  options: UsersOptions;
  loadingOptions: boolean;
  undoTokens: Record<number, string>;

  fetchUsers: (params?: {
    page?: number;
    search?: string;
    role?: "admin" | "customer";
    role_filter?: string;
    segment?: string;
  }) => Promise<boolean>;
  fetchUserOptions: () => Promise<boolean>;
  fetchSingleUser: (id: number) => Promise<boolean>;
  fetchAdminDetails: (id: number) => Promise<boolean>;
  fetchDeactivatePreview: (id: number) => Promise<DeactivatePreview | null>;
  deactivateUser: (
    id: number,
    payload: { reassign_to_user_id?: number; reason?: string },
  ) => Promise<DeactivateResult>;
  reactivateUser: (id: number) => Promise<string | null>;
  restoreUser: (id: number) => Promise<boolean>;
  updateUserStatus: (id: number, status: string) => Promise<boolean>;
  clearSingleUser: () => void;

  createUser: (payload: CreateUserRequest) => Promise<CreateUserResult>;
};
