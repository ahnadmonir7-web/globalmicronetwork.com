export type NavSection =
  | 'dashboard'
  | 'find-jobs'
  | 'bookings'
  | 'completed-tasks'
  | 'my-jobs'
  | 'new-job'
  | 'deposits'
  | 'new-deposit'
  | 'withdrawals'
  | 'withdrawal-balance'
  | 'referrals'
  | 'support'
  | 'faq'
  | 'profile';

export type AdminNavSection =
  | 'admin-dashboard'
  | 'admin-users'
  | 'admin-jobs'
  | 'admin-create-job'
  | 'admin-complaints'
  | 'admin-categories'
  | 'admin-deposits'
  | 'admin-deposit-methods'
  | 'admin-withdrawals'
  | 'admin-withdrawal-methods'
  | 'admin-currencies'
  | 'admin-settings'
  | 'admin-account'
  | 'admin-faq';

export interface CurrencyConfig {
  code: string;
  name: string;
  symbol: string;
  rate_to_usd: number;
  is_active: boolean;
}

export interface SiteSettings {
  site_name: string;
  tagline: string;
  logo_url: string;
  banner_url: string;
  hero_title: string;
  hero_subtitle: string;
  referral_percent: string;
  require_job_approval: string;
  default_currency?: string;
  currencies_json?: string;
  support_email?: string;
  maintenance_mode?: string;
  maintenance_message?: string;
}

export interface CategoryItem {
  id: string;
  name: string;
  parent_id: string | null;
  min_price_cents: number;
  min_slots: number;
  is_active: number;
  created_at: string;
}

export interface PaymentMethodItem {
  id: string;
  kind: 'deposit' | 'withdrawal';
  name: string;
  instructions: string;
  account_label: string;
  currency_code?: string;
  currency_symbol?: string;
  exchange_rate?: number;
  min_amount_cents: number;
  max_amount_cents: number;
  fee_percent: number;
  is_instant: number;
  is_active: number;
  created_at: string;
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
  sort_order: number;
  is_active: number;
  created_at: string;
}

export interface PublicJobPreview {
  id: string;
  title: string;
  category: string;
  description: string;
  reward_cents: number;
  total_slots: number;
  remaining_slots: number;
  time_limit_minutes: number;
  auto_approve: number;
  created_at: string;
}

export interface PublicStats {
  active_jobs: number;
  total_users: number;
  completed_tasks: number;
  total_payouts_cents: number;
}

export interface BootstrapPayload {
  settings: SiteSettings;
  admin_claimed: boolean;
  admin_passcode_configured: boolean;
  categories: CategoryItem[];
  payment_methods: PaymentMethodItem[];
  faqs: FaqItem[];
  featured_jobs?: PublicJobPreview[];
  public_stats?: PublicStats;
}

export interface UserProfile {
  id: string;
  full_name: string;
  username: string;
  email: string;
  country: string;
  referral_code: string;
  available_balance_cents: number;
  withdrawal_balance_cents: number;
  role: 'user' | 'admin';
  is_suspended: boolean;
  is_demo: boolean;
  created_at: string;
}

export interface DashboardStats {
  available_balance_cents: number;
  withdrawal_balance_cents: number;
  pending_bookings: number;
  pending_tasks: number;
  completed_tasks: number;
  active_jobs: number;
  pending_withdrawals: number;
  unread_messages: number;
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  is_active?: number;
  published_at: string;
}

export interface RecentActivityItem {
  id: string;
  status: string;
  booked_at: string;
  submitted_at: string | null;
  job_title: string;
  reward_cents: number;
}

export interface DashboardPayload {
  user: UserProfile;
  stats: DashboardStats;
  announcements: Announcement[];
  recent_activity: RecentActivityItem[];
}

export interface JobItem {
  id: string;
  employer_id: string;
  employer_username?: string;
  title: string;
  category: string;
  description: string;
  proof_instructions: string;
  target_url: string | null;
  reward_cents: number;
  total_slots: number;
  remaining_slots: number;
  time_limit_minutes: number;
  auto_approve: number;
  status: 'active' | 'paused' | 'completed' | 'pending' | 'rejected';
  created_at: string;
  my_booking_status?: string | null;
  pending_review_count?: number;
  approved_count?: number;
}

export interface BookingItem {
  id: string;
  job_id: string;
  worker_id: string;
  worker_username?: string;
  worker_country?: string;
  employer_username?: string;
  status: 'booked' | 'submitted' | 'approved' | 'rejected' | 'cancelled';
  proof_text: string | null;
  proof_url: string | null;
  review_note: string | null;
  booked_at: string;
  submitted_at: string | null;
  reviewed_at: string | null;
  title: string;
  category: string;
  description: string;
  proof_instructions: string;
  target_url: string | null;
  reward_cents: number;
  time_limit_minutes: number;
  auto_approve: number;
}

export interface DepositItem {
  id: string;
  user_id?: string;
  username?: string;
  email?: string;
  method: string;
  amount_cents: number;
  gateway_currency?: string;
  gateway_symbol?: string;
  gateway_amount?: number;
  reference_code: string;
  proof_note?: string | null;
  status: 'pending' | 'completed' | 'rejected';
  created_at: string;
}

export interface WithdrawalItem {
  id: string;
  user_id?: string;
  username?: string;
  email?: string;
  method: string;
  destination: string;
  amount_cents: number;
  fee_cents: number;
  gateway_currency?: string;
  gateway_symbol?: string;
  gateway_amount?: number;
  status: 'pending' | 'completed' | 'rejected';
  created_at: string;
}

export interface ReferredUserItem {
  id: string;
  username: string;
  country: string;
  created_at: string;
  commission_earned_cents: number;
}

export interface SupportMessageItem {
  id: string;
  user_id?: string;
  username?: string;
  email?: string;
  subject: string;
  category: string;
  body: string;
  reply_body: string | null;
  status: 'open' | 'answered' | 'closed';
  is_read: number;
  created_at: string;
  updated_at: string;
}

export interface AdminOverviewPayload {
  kpis: {
    pending_jobs: number;
    active_jobs: number;
    active_complaints: number;
    pending_deposits: number;
    pending_withdrawals: number;
    total_users: number;
    total_escrow_cents: number;
    total_payouts_cents: number;
    total_fees_cents: number;
  };
  announcement: Announcement;
}

export interface AdminUserItem {
  id: string;
  full_name: string;
  username: string;
  email: string;
  country: string;
  referral_code: string;
  available_balance_cents: number;
  withdrawal_balance_cents: number;
  role: 'user' | 'admin';
  is_suspended: number;
  is_demo: number;
  created_at: string;
}

export interface PasswordResetRequestItem {
  id: string;
  user_id: string;
  requested_at: string;
  username: string;
  email: string;
  full_name: string;
  role: 'user' | 'admin';
}
