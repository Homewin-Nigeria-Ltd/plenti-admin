export interface SalesOverviewHeader {
  teams_count: number;
  reps_count: number;
  pending_withdrawals_count: number;
}

export interface SalesOverviewSoldByReps {
  month: string;
  previous_month: string;
  amount: number;
  previous_period_amount: number;
  change_percent: number;
}

export interface SalesOverviewTeamTargetsSummary {
  achievement_pct: number;
  achieved_amount: number;
  target_amount: number;
}

export interface SalesOverviewOrdersByReps {
  count: number;
  all_orders_count: number;
  share_percent: number;
}

export interface SalesOverviewCommissionOwed {
  amount: number;
  requested_amount: number;
  pending_requests_count: number;
}

export interface SalesOverviewTeamTargetRow {
  id: number;
  name: string;
  leader_name: string | null;
  reps_count: number;
  achieved_amount: number;
  target_amount: number;
  achievement_pct: number;
  pace_status: string;
  pace_delta: number;
}

export interface SalesOverviewTeamTargets {
  month: string;
  days_left: number;
  teams: SalesOverviewTeamTargetRow[];
}

export interface SalesOverviewDailySalesDay {
  date: string;
  label: string;
  amount: number;
  orders_count: number;
  is_today: boolean;
}

export interface SalesOverviewDailySales {
  range_label: string;
  days: SalesOverviewDailySalesDay[];
}

export interface SalesOverviewSummary {
  total_sales: {
    amount: number;
    transaction_count: number;
    change_percent: number;
  };
  avg_order_value: {
    amount: number;
    change_percent: number;
  };
  commission_earned: {
    amount: number;
    pending_amount: number;
    change_percent: number;
  };
  completed_transactions: {
    count: number;
    change_percent: number;
  };
}

export interface SalesOverviewLeaderboardEntry {
  id: number;
  name: string;
  avatar_url: string | null;
  position: string | null;
  total_achieved: number;
  change_percent_vs_prev_month: number;
}

export interface SalesOverviewStaffGroup {
  total_sales_amount: number;
  total_bonus_amount: number;
  members: Array<{
    id: number;
    name: string;
    avatar_url: string | null;
    position: string | null;
    total_sales_amount: number;
    bonus_amount: number;
  }>;
}

// API response for /api/admin/sales/overview
export interface SalesOverviewResponse {
  status: string;
  code: number;
  message: string;
  data: {
    header?: SalesOverviewHeader;
    sold_by_reps?: SalesOverviewSoldByReps;
    team_targets_summary?: SalesOverviewTeamTargetsSummary;
    orders_by_reps?: SalesOverviewOrdersByReps;
    commission_owed?: SalesOverviewCommissionOwed;
    team_targets?: SalesOverviewTeamTargets;
    daily_sales?: SalesOverviewDailySales;
    summary?: SalesOverviewSummary;
    active_targets?: number;
    total_target_amount?: number;
    total_achieved_amount?: number;
    overall_achievement_pct?: number;
    active_teams?: number;
    pending_withdrawals?: number;
    pending_withdrawal_amount?: number;
    bonus_paid?: number;
    sales_by_category?: Array<{
      category: string;
      amount: number;
      percent: number;
    }>;
    leaderboard?: SalesOverviewLeaderboardEntry[];
    sales_reps?: SalesOverviewStaffGroup;
    sales_managers?: SalesOverviewStaffGroup;
  };
  timestamp: string;
}
export type OrderStatus = "Paid" | "Processing";
export type TimePeriod = "Day" | "Week" | "Month" | "Year";
export type TargetStatus = "Quarterly" | "Yearly" | "Monthly";
export type WithdrawalRequestStatus = "Pending" | "Paid";
export type TeamMemberStatus = "Active";

export interface SalesStat {
  title: string;
  value: string;
  change: string;
  isPositive: boolean;
  subtitle: string;
  trendIcon?: string;
  trendData?: Array<{ value: number }>;
  changeColor: "green" | "red" | "orange";
}

export interface CategoryData {
  name: string;
  value: number;
  percentage: number;
  color: string;
}

export interface LeaderboardEntry {
  name: string;
  total_achieved: number;
}

export interface SalesTrendData {
  month: string;
  value: number;
}

export interface OrderRow {
  date: string;
  orderId: string;
  customerName: string;
  customerEmail?: string;
  customerInitial: string;
  salesValue: string;
  commission: string;
  status: OrderStatus;
}

export interface InfoCardData {
  title: string;
  value: string;
  subtitle?: string;
}

export interface TargetRow {
  createdDate: string;
  period: string;
  status: TargetStatus;
  teamMemberName: string;
  teamMemberRole: string;
  target: string;
  achieved: string;
  progress: number;
  percentage: string;
}

export interface WithdrawalRequestRow {
  refundDate: string;
  staffName: string;
  staffEmail: string;
  staffInitial: string;
  amount: string;
  notes: string;
  orderStatus: WithdrawalRequestStatus;
}

export interface TeamMemberRow {
  dateCreated: string;
  name: string;
  email: string;
  initial: string;
  role: string;
  createdBy: string;
  createdByInitial: string;
  status: TeamMemberStatus;
  location?: string;
  dateJoined?: string;
  lastActive?: string;
}

// API Types for Team Members
export interface TeamMemberCreatedBy {
  id: number;
  name: string;
  email: string;
  avatar_url: string | null;
}

export interface TeamMemberListTarget {
  month?: string;
  achieved_amount?: number;
  target_amount?: number;
  achievement_pct?: number;
}

export interface TeamMemberListTeam {
  id: number;
  name: string;
}

export interface TeamMember {
  id: number;
  name: string;
  email?: string;
  phone?: string | null;
  avatar_url?: string | null;
  team?: TeamMemberListTeam | string | null;
  target?: TeamMemberListTarget;
  orders_count?: number;
  commission_amount?: number;
  department?: string;
  position?: string;
  team_member_role?: string;
  status?: string;
  joined_date?: string;
  created_by?: TeamMemberCreatedBy;
  roles?: string[];
}

export interface TeamMembersResponse {
  month?: string;
  teams?: TeamMemberListTeam[];
  data: TeamMember[];
  current_page: number;
  per_page: number;
  total: number;
  last_page?: number;
  from?: number;
  to?: number;
}

// Team Member Detail Types
export interface Permission {
  id: number;
  name: string;
  slug: string;
  module: string;
  description: string | null;
  created_at: string;
  updated_at: string;
  pivot?: {
    role_id: number;
    permission_id: number;
    created_at: string;
    updated_at: string;
  };
}

export interface Role {
  id: number;
  name: string;
  slug: string;
  description: string;
  is_system: boolean;
  created_at: string;
  updated_at: string;
  pivot?: {
    user_id: number;
    role_id: number;
    created_at: string;
    updated_at: string;
  };
  permissions?: Permission[];
}

export interface TeamMemberCreator {
  id: number;
  name: string;
  amount_spent: number;
  total_orders: number;
  permissions_list: string[];
  roles: Role[];
}

export interface TeamMemberDetailUser {
  id: number;
  name: string;
  email: string;
  avatar_url: string | null;
  department: string;
  position: string;
  status: string;
  created_at: string;
  created_by: number;
  amount_spent: number;
  total_orders: number;
  permissions_list: string[];
  creator: TeamMemberCreator;
  roles: Role[];
}

export interface TeamMemberSummary {
  active_targets: number;
  total_target: number;
  total_achieved: number;
  achievement_pct: number;
  total_withdrawals: number;
  approved_withdrawals_amount: number;
  pending_withdrawals_amount: number;
}

export interface TeamMemberTarget {
  id: number;
  title: string;
  description: string | null;
  sales_team_id: number | null;
  user_id: number;
  commission_type_id: number;
  target_amount: string;
  achieved_amount: string;
  period: string;
  start_date: string;
  end_date: string;
  status: string;
  created_by: number;
  created_at: string;
  updated_at: string;
  progress_percentage: number;
  team: any | null;
}

export interface TeamMemberSalesTrend {
  filter: string;
  data: any[];
}

export interface TeamMemberDetailProfile {
  id: number;
  name: string;
  avatar_url: string | null;
  status: string;
  position: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  joined_at: string | null;
  joined_label: string | null;
  team: {
    id?: number;
    name?: string;
    leader?: { id?: number; name?: string } | string | null;
  } | string | null;
}

export interface TeamMemberDetailKpis {
  target: {
    month: string;
    achieved_amount: number;
    target_amount: number;
    achievement_pct: number;
    bonus_unlocked: boolean;
    bonus_commission_rate: number | null;
  };
  orders: {
    total: number;
    in_progress: number;
  };
  customers_served: {
    total: number;
    new_this_month: number;
  };
  commission_balance: {
    balance: number;
    requested_amount: number;
  };
}

export interface TeamMemberDetailTargetHistory {
  month: string;
  year?: number;
  achieved_amount: number;
  target_amount: number;
  achievement_pct: number;
}

export interface TeamMemberDetailResponse {
  status: string;
  code: number;
  message: string;
  data: {
    profile?: TeamMemberDetailProfile;
    kpis?: TeamMemberDetailKpis;
    recent_orders?: {
      total_count?: number;
      items?: any[];
    };
    target_history?: TeamMemberDetailTargetHistory[];
    user?: TeamMemberDetailUser;
    summary?: TeamMemberSummary;
    sales_trend?: TeamMemberSalesTrend;
    sales_by_category?: any[];
    targets?: TeamMemberTarget[];
    withdrawals?: any[];
  };
  timestamp: string;
}

export type SalesAffiliateStatus = "invite_pending" | "active" | (string & {});

export interface SalesAffiliate {
  id: number;
  user_id?: number;
  name: string;
  phone?: string | null;
  email?: string | null;
  avatar_url?: string | null;
  handle: string;
  download_link: string;
  installs: number;
  sign_ups: number;
  orders_count: number;
  earned: number;
  status: string;
  is_sales_affiliate?: boolean;
  sales_affiliate_since?: string | null;
  affiliate_commission_rate?: number | null;
  team_name?: string | null;
  pending_withdrawals_count?: number;
  affiliate_login_url?: string | null;
  email_sent?: boolean;
}
