export interface D1RunResult {
  success: boolean;
  meta: {
    changes: number;
    last_row_id?: number;
  };
}

export interface D1AllResult<T = Record<string, unknown>> {
  results: T[];
  success: boolean;
}

export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(column?: string): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<D1AllResult<T>>;
  run(): Promise<D1RunResult>;
}

export interface D1Database {
  prepare(query: string): D1PreparedStatement;
  exec?(query: string): Promise<unknown>;
}

export interface AppBindings {
  DB: D1Database;
  SESSION_SECRET?: string;
  ADMIN_PASSCODE?: string;
}

export const SCHEMA_STATEMENTS: string[] = [
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    full_name TEXT NOT NULL,
    username TEXT NOT NULL UNIQUE,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    country TEXT NOT NULL,
    referrer_id TEXT,
    referral_code TEXT NOT NULL UNIQUE,
    available_balance_cents INTEGER NOT NULL DEFAULT 0,
    withdrawal_balance_cents INTEGER NOT NULL DEFAULT 0,
    role TEXT NOT NULL DEFAULT 'user',
    is_suspended INTEGER NOT NULL DEFAULT 0,
    is_demo INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS categories (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    parent_id TEXT,
    min_price_cents INTEGER NOT NULL DEFAULT 10,
    min_slots INTEGER NOT NULL DEFAULT 1,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS payment_methods (
    id TEXT PRIMARY KEY,
    kind TEXT NOT NULL,
    name TEXT NOT NULL,
    instructions TEXT NOT NULL,
    account_label TEXT NOT NULL,
    currency_code TEXT NOT NULL DEFAULT 'USD',
    currency_symbol TEXT NOT NULL DEFAULT '$',
    exchange_rate REAL NOT NULL DEFAULT 1,
    min_amount_cents INTEGER NOT NULL DEFAULT 500,
    max_amount_cents INTEGER NOT NULL DEFAULT 1000000,
    fee_percent REAL NOT NULL DEFAULT 0,
    is_instant INTEGER NOT NULL DEFAULT 0,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS jobs (
    id TEXT PRIMARY KEY,
    employer_id TEXT NOT NULL,
    title TEXT NOT NULL,
    category TEXT NOT NULL,
    description TEXT NOT NULL,
    proof_instructions TEXT NOT NULL,
    target_url TEXT,
    reward_cents INTEGER NOT NULL,
    total_slots INTEGER NOT NULL,
    remaining_slots INTEGER NOT NULL,
    time_limit_minutes INTEGER NOT NULL DEFAULT 60,
    auto_approve INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'active',
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS bookings (
    id TEXT PRIMARY KEY,
    job_id TEXT NOT NULL,
    worker_id TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'booked',
    proof_text TEXT,
    proof_url TEXT,
    review_note TEXT,
    booked_at TEXT NOT NULL,
    submitted_at TEXT,
    reviewed_at TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS deposits (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    method TEXT NOT NULL,
    amount_cents INTEGER NOT NULL,
    gateway_currency TEXT NOT NULL DEFAULT 'USD',
    gateway_symbol TEXT NOT NULL DEFAULT '$',
    gateway_amount REAL NOT NULL DEFAULT 0,
    reference_code TEXT NOT NULL,
    proof_note TEXT,
    status TEXT NOT NULL DEFAULT 'pending',
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS withdrawals (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    method TEXT NOT NULL,
    destination TEXT NOT NULL,
    amount_cents INTEGER NOT NULL,
    fee_cents INTEGER NOT NULL DEFAULT 0,
    gateway_currency TEXT NOT NULL DEFAULT 'USD',
    gateway_symbol TEXT NOT NULL DEFAULT '$',
    gateway_amount REAL NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'pending',
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS referral_commissions (
    id TEXT PRIMARY KEY,
    referrer_id TEXT NOT NULL,
    referred_user_id TEXT NOT NULL,
    booking_id TEXT NOT NULL,
    amount_cents INTEGER NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS support_messages (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    subject TEXT NOT NULL,
    category TEXT NOT NULL,
    body TEXT NOT NULL,
    reply_body TEXT,
    status TEXT NOT NULL DEFAULT 'open',
    is_read INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS announcements (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 1,
    published_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS faqs (
    id TEXT PRIMARY KEY,
    question TEXT NOT NULL,
    answer TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS site_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS password_reset_requests (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    requested_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS app_secrets (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_jobs_status ON jobs(status)`,
  `CREATE INDEX IF NOT EXISTS idx_jobs_employer ON jobs(employer_id)`,
  `CREATE INDEX IF NOT EXISTS idx_bookings_worker ON bookings(worker_id)`,
  `CREATE INDEX IF NOT EXISTS idx_bookings_job ON bookings(job_id)`,
  `CREATE INDEX IF NOT EXISTS idx_deposits_user ON deposits(user_id)`,
  `CREATE INDEX IF NOT EXISTS idx_withdrawals_user ON withdrawals(user_id)`,
  `CREATE INDEX IF NOT EXISTS idx_support_user ON support_messages(user_id)`
];

const SAFE_MIGRATIONS: string[] = [
  `ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'user'`,
  `ALTER TABLE users ADD COLUMN is_suspended INTEGER NOT NULL DEFAULT 0`,
  `ALTER TABLE users ADD COLUMN is_demo INTEGER NOT NULL DEFAULT 0`,
  `ALTER TABLE deposits ADD COLUMN proof_note TEXT`,
  `ALTER TABLE announcements ADD COLUMN is_active INTEGER NOT NULL DEFAULT 1`,
  `ALTER TABLE payment_methods ADD COLUMN currency_code TEXT NOT NULL DEFAULT 'USD'`,
  `ALTER TABLE payment_methods ADD COLUMN currency_symbol TEXT NOT NULL DEFAULT '$'`,
  `ALTER TABLE payment_methods ADD COLUMN exchange_rate REAL NOT NULL DEFAULT 1`,
  `ALTER TABLE deposits ADD COLUMN gateway_currency TEXT NOT NULL DEFAULT 'USD'`,
  `ALTER TABLE deposits ADD COLUMN gateway_symbol TEXT NOT NULL DEFAULT '$'`,
  `ALTER TABLE deposits ADD COLUMN gateway_amount REAL NOT NULL DEFAULT 0`,
  `ALTER TABLE withdrawals ADD COLUMN gateway_currency TEXT NOT NULL DEFAULT 'USD'`,
  `ALTER TABLE withdrawals ADD COLUMN gateway_symbol TEXT NOT NULL DEFAULT '$'`,
  `ALTER TABLE withdrawals ADD COLUMN gateway_amount REAL NOT NULL DEFAULT 0`,
];

export async function ensureSchema(db: D1Database): Promise<void> {
  for (const stmt of SCHEMA_STATEMENTS) {
    await db.prepare(stmt).run();
  }
  for (const alter of SAFE_MIGRATIONS) {
    try {
      await db.prepare(alter).run();
    } catch {
      // Column already exists on fresh schema
    }
  }
}
