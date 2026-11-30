import { Hono } from 'hono';
import type { Context, Next } from 'hono';
import { ensureSchema, type AppBindings, type D1Database } from './db.ts';
import {
  hashPassword,
  randomCode,
  randomId,
  resolveSessionSecret,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
} from './crypto.ts';
import { ensureSeeded } from './seed.ts';

interface UserRow {
  id: string;
  full_name: string;
  username: string;
  email: string;
  password_hash: string;
  country: string;
  referrer_id: string | null;
  referral_code: string;
  available_balance_cents: number;
  withdrawal_balance_cents: number;
  role: string;
  is_suspended: number;
  is_demo: number;
  created_at: string;
}

interface JobRow {
  id: string;
  employer_id: string;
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
  status: string;
  created_at: string;
}

interface BookingRow {
  id: string;
  job_id: string;
  worker_id: string;
  status: string;
  proof_text: string | null;
  proof_url: string | null;
  review_note: string | null;
  booked_at: string;
  submitted_at: string | null;
  reviewed_at: string | null;
}

interface CategoryRow {
  id: string;
  name: string;
  parent_id: string | null;
  min_price_cents: number;
  min_slots: number;
  is_active: number;
  created_at: string;
}

interface PaymentMethodRow {
  id: string;
  kind: 'deposit' | 'withdrawal';
  name: string;
  instructions: string;
  account_label: string;
  currency_code: string;
  currency_symbol: string;
  exchange_rate: number;
  min_amount_cents: number;
  max_amount_cents: number;
  fee_percent: number;
  is_instant: number;
  is_active: number;
  created_at: string;
}

interface DepositRow {
  id: string;
  user_id: string;
  method: string;
  amount_cents: number;
  gateway_currency: string;
  gateway_symbol: string;
  gateway_amount: number;
  reference_code: string;
  proof_note: string | null;
  status: string;
  created_at: string;
}

interface WithdrawalRow {
  id: string;
  user_id: string;
  method: string;
  destination: string;
  amount_cents: number;
  fee_cents: number;
  gateway_currency: string;
  gateway_symbol: string;
  gateway_amount: number;
  status: string;
  created_at: string;
}

type AppVariables = {
  authUser: UserRow;
};

type AppContext = Context<{ Bindings: AppBindings; Variables: AppVariables }>;

function sanitizeUser(user: UserRow) {
  return {
    id: user.id,
    full_name: user.full_name,
    username: user.username,
    email: user.email,
    country: user.country,
    referral_code: user.referral_code,
    available_balance_cents: user.available_balance_cents,
    withdrawal_balance_cents: user.withdrawal_balance_cents,
    role: user.role === 'admin' ? 'admin' : 'user',
    is_suspended: user.is_suspended === 1,
    is_demo: user.is_demo === 1,
    created_at: user.created_at,
  };
}

function validateHttpUrl(raw: unknown): string | null {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function validateSafeMediaUrl(raw: unknown): { valid: boolean; value: string } {
  if (typeof raw !== 'string') return { valid: false, value: '' };
  const trimmed = raw.trim();
  if (!trimmed) return { valid: true, value: '' };
  if (trimmed.startsWith('/src/assets/') || trimmed.startsWith('/assets/')) {
    return { valid: true, value: trimmed };
  }
  if (/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) {
    if (trimmed.length > 2_000_000) {
      return { valid: false, value: '' };
    }
    return { valid: true, value: trimmed };
  }
  const httpUrl = validateHttpUrl(trimmed);
  if (httpUrl) return { valid: true, value: httpUrl };
  return { valid: false, value: '' };
}

async function getSettingsMap(db: D1Database): Promise<Record<string, string>> {
  const rows = await db.prepare('SELECT key, value FROM site_settings').all<{
    key: string;
    value: string;
  }>();
  const map: Record<string, string> = {};
  for (const r of rows.results) {
    map[r.key] = r.value;
  }
  return map;
}

let cachedDbSessionSecret: string | null = null;

async function getEffectiveSessionSecret(db: D1Database, configured?: string): Promise<string> {
  if (configured && configured.trim().length >= 16) {
    return configured.trim();
  }
  if (cachedDbSessionSecret) {
    return cachedDbSessionSecret;
  }
  try {
    const existing = await db
      .prepare("SELECT value FROM app_secrets WHERE key = 'session_secret'")
      .first<{ value: string }>();
    if (existing?.value && existing.value.length >= 32) {
      cachedDbSessionSecret = existing.value;
      return existing.value;
    }
    const bytes = new Uint8Array(32);
    globalThis.crypto.getRandomValues(bytes);
    const hex = Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    await db
      .prepare("INSERT OR IGNORE INTO app_secrets (key, value) VALUES ('session_secret', ?)")
      .bind(hex)
      .run();
    const saved = await db
      .prepare("SELECT value FROM app_secrets WHERE key = 'session_secret'")
      .first<{ value: string }>();
    if (saved?.value) {
      cachedDbSessionSecret = saved.value;
      return saved.value;
    }
  } catch {
    // Fallback to process-local secret
  }
  return resolveSessionSecret(configured);
}

async function creditWorkerAndReferrer(
  db: D1Database,
  workerId: string,
  bookingId: string,
  rewardCents: number
): Promise<void> {
  await db
    .prepare(
      'UPDATE users SET withdrawal_balance_cents = withdrawal_balance_cents + ? WHERE id = ?'
    )
    .bind(rewardCents, workerId)
    .run();

  const worker = await db
    .prepare('SELECT referrer_id FROM users WHERE id = ?')
    .bind(workerId)
    .first<{ referrer_id: string | null }>();

  if (worker?.referrer_id) {
    const settings = await getSettingsMap(db);
    const rate = Math.max(0, Math.min(50, Number(settings.referral_percent ?? 5)));
    if (rate > 0) {
      const commission = Math.max(1, Math.round(rewardCents * (rate / 100)));
      await db
        .prepare(
          'UPDATE users SET withdrawal_balance_cents = withdrawal_balance_cents + ? WHERE id = ?'
        )
        .bind(commission, worker.referrer_id)
        .run();

      await db
        .prepare(
          `INSERT INTO referral_commissions (id, referrer_id, referred_user_id, booking_id, amount_cents, created_at)
           VALUES (?, ?, ?, ?, ?, ?)`
        )
        .bind(
          randomId('ref'),
          worker.referrer_id,
          workerId,
          bookingId,
          commission,
          new Date().toISOString()
        )
        .run();
    }
  }
}

const SESSION_COOKIE = 'gmn_session';

function parseCookie(cookieHeader: string | undefined, name: string): string | null {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const eq = part.indexOf('=');
    if (eq === -1) continue;
    const k = part.slice(0, eq).trim();
    if (k === name) {
      try {
        return decodeURIComponent(part.slice(eq + 1).trim());
      } catch {
        return part.slice(eq + 1).trim();
      }
    }
  }
  return null;
}

function isHttpsRequest(c: AppContext): boolean {
  const proto = c.req.header('x-forwarded-proto')?.split(',')[0]?.trim().toLowerCase();
  if (proto === 'https') return true;
  if (proto === 'http') return false;
  return c.req.url.startsWith('https://');
}

function setSessionCookie(c: AppContext, token: string): void {
  const secure = isHttpsRequest(c);
  const attrs = secure
    ? 'Path=/; HttpOnly; Max-Age=604800; Secure; SameSite=None; Partitioned'
    : 'Path=/; HttpOnly; Max-Age=604800; SameSite=Lax';
  c.header('Set-Cookie', `${SESSION_COOKIE}=${encodeURIComponent(token)}; ${attrs}`, {
    append: true,
  });
}

function clearSessionCookie(c: AppContext): void {
  const secure = isHttpsRequest(c);
  const attrs = secure
    ? 'Path=/; HttpOnly; Max-Age=0; Secure; SameSite=None; Partitioned'
    : 'Path=/; HttpOnly; Max-Age=0; SameSite=Lax';
  c.header('Set-Cookie', `${SESSION_COOKIE}=; ${attrs}`, { append: true });
}

async function releaseExpiredBookings(db: D1Database): Promise<void> {
  const rows = await db
    .prepare(
      `SELECT b.id, b.job_id, b.booked_at, j.time_limit_minutes, j.status AS job_status, j.reward_cents, j.employer_id
       FROM bookings b
       JOIN jobs j ON j.id = b.job_id
       WHERE b.status = 'booked'`
    )
    .all<{
      id: string;
      job_id: string;
      booked_at: string;
      time_limit_minutes: number;
      job_status: string;
      reward_cents: number;
      employer_id: string;
    }>();

  const nowMs = Date.now();
  for (const row of rows.results) {
    const bookedMs = Date.parse(row.booked_at);
    if (!Number.isFinite(bookedMs)) continue;
    const limitMs = Math.max(5, Number(row.time_limit_minutes || 60)) * 60_000;
    if (nowMs <= bookedMs + limitMs) continue;

    const expired = await db
      .prepare(
        `UPDATE bookings
         SET status = 'cancelled', review_note = 'Booking expired after task time limit.'
         WHERE id = ? AND status = 'booked'`
      )
      .bind(row.id)
      .run();

    if (expired.meta.changes === 1) {
      if (row.job_status === 'completed' || row.job_status === 'rejected') {
        await db
          .prepare('UPDATE users SET available_balance_cents = available_balance_cents + ? WHERE id = ?')
          .bind(row.reward_cents, row.employer_id)
          .run();
      } else {
        await db
          .prepare('UPDATE jobs SET remaining_slots = remaining_slots + 1 WHERE id = ?')
          .bind(row.job_id)
          .run();
      }
    }
  }
}

export function createApiApp() {
  const app = new Hono<{ Bindings: AppBindings; Variables: AppVariables }>();

  let schemaReady: Promise<void> | null = null;
  app.use('/api/*', async (c, next) => {
    const db = c.env.DB;
    if (!db) {
      return c.json({ error: 'Database binding is not configured.' }, 500);
    }
    if (!schemaReady) {
      schemaReady = (async () => {
        await ensureSchema(db);
        await ensureSeeded(db);
      })().catch((err) => {
        schemaReady = null;
        throw err;
      });
    }
    await schemaReady;
    await next();
  });

  async function requireAuth(c: AppContext, next: Next) {
    const authHeader = c.req.header('Authorization') || '';
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    let rawToken = match ? match[1].trim() : null;
    let usingCookie = false;

    if (!rawToken) {
      rawToken = parseCookie(c.req.header('Cookie'), SESSION_COOKIE);
      usingCookie = Boolean(rawToken);
    }

    if (!rawToken) {
      return c.json({ error: 'Authentication required.' }, 401);
    }

    if (usingCookie && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(c.req.method.toUpperCase())) {
      const origin = c.req.header('origin');
      const forwardedHost = c.req.header('x-forwarded-host')?.split(',')[0]?.trim().toLowerCase();
      const rawHost = c.req.header('host')?.trim().toLowerCase();
      const allowedHosts = [forwardedHost, rawHost].filter(Boolean) as string[];
      if (origin && allowedHosts.length > 0) {
        try {
          const originHost = new URL(origin).host.toLowerCase();
          if (!allowedHosts.includes(originHost)) {
            return c.json({ error: 'Cross-origin request blocked.' }, 403);
          }
        } catch {
          return c.json({ error: 'Invalid request origin.' }, 403);
        }
      }
    }

    const secret = await getEffectiveSessionSecret(c.env.DB, c.env.SESSION_SECRET);
    const payload = await verifySessionToken(rawToken, secret);
    if (!payload) {
      return c.json({ error: 'Session expired or invalid. Please sign in again.' }, 401);
    }
    const user = await c.env.DB.prepare('SELECT * FROM users WHERE id = ?')
      .bind(payload.sub)
      .first<UserRow>();
    if (!user) {
      return c.json({ error: 'Account not found.' }, 401);
    }
    if (user.is_suspended === 1) {
      return c.json({ error: 'This account is suspended. Contact platform support.' }, 403);
    }
    c.set('authUser', user);
    await next();
  }

  async function requireAdmin(c: AppContext, next: Next) {
    const user = c.get('authUser');
    if (!user || user.role !== 'admin') {
      return c.json({ error: 'Administrator privileges required.' }, 403);
    }
    await next();
  }

  app.get('/api/health', async (c) => {
    try {
      await c.env.DB.prepare('SELECT 1 AS ok').first();
      return c.json({ status: 'ok', db: 'ok', runtime: 'web-standard' });
    } catch {
      return c.json({ status: 'error', db: 'unavailable' }, 503);
    }
  });

  // Public bootstrap for dynamic branding, active categories, payment methods, FAQs, and admin claim status
  app.get('/api/bootstrap', async (c) => {
    const db = c.env.DB;
    await releaseExpiredBookings(db);
    const settings = await getSettingsMap(db);
    const adminRow = await db
      .prepare("SELECT id FROM users WHERE role = 'admin' LIMIT 1")
      .first<{ id: string }>();

    const categories = await db
      .prepare('SELECT * FROM categories WHERE is_active = 1 ORDER BY parent_id ASC, name ASC')
      .all<CategoryRow>();

    const methods = await db
      .prepare('SELECT * FROM payment_methods WHERE is_active = 1 ORDER BY kind ASC, name ASC')
      .all<PaymentMethodRow>();

    const faqs = await db
      .prepare('SELECT * FROM faqs WHERE is_active = 1 ORDER BY sort_order ASC, created_at ASC')
      .all();

    const featuredJobs = await db
      .prepare(
        `SELECT id, title, category, description, reward_cents, total_slots, remaining_slots, time_limit_minutes, auto_approve, created_at
         FROM jobs
         WHERE status = 'active' AND remaining_slots > 0
         ORDER BY created_at DESC
         LIMIT 12`
      )
      .all();

    const activeJobsRow = await db
      .prepare("SELECT COUNT(*) as cnt FROM jobs WHERE status = 'active' AND remaining_slots > 0")
      .first<{ cnt: number }>();
    const totalUsersRow = await db
      .prepare('SELECT COUNT(*) as cnt FROM users')
      .first<{ cnt: number }>();
    const completedTasksRow = await db
      .prepare("SELECT COUNT(*) as cnt FROM bookings WHERE status = 'approved'")
      .first<{ cnt: number }>();
    const payoutsRow = await db
      .prepare("SELECT COALESCE(SUM(amount_cents), 0) as total FROM withdrawals WHERE status = 'completed'")
      .first<{ total: number }>();

    const envPasscodeSet = Boolean(c.env.ADMIN_PASSCODE && c.env.ADMIN_PASSCODE.trim().length > 0);

    return c.json({
      settings,
      admin_claimed: Boolean(adminRow),
      admin_passcode_configured: envPasscodeSet,
      categories: categories.results,
      payment_methods: methods.results,
      faqs: faqs.results,
      featured_jobs: featuredJobs.results,
      public_stats: {
        active_jobs: Number(activeJobsRow?.cnt ?? 0),
        total_users: Number(totalUsersRow?.cnt ?? 0),
        completed_tasks: Number(completedTasksRow?.cnt ?? 0),
        total_payouts_cents: Number(payoutsRow?.total ?? 0),
      },
    });
  });

  // Public contact form submission -> routes into Admin Complaints & Support queue
  app.post('/api/public/contact', async (c) => {
    let body: Record<string, unknown>;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON request body.' }, 400);
    }

    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const subject = typeof body.subject === 'string' ? body.subject.trim() : '';
    const message = typeof body.message === 'string' ? body.message.trim() : '';

    if (name.length < 2) {
      return c.json({ error: 'Please enter your name.' }, 400);
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return c.json({ error: 'Please enter a valid email address.' }, 400);
    }
    if (subject.length < 3 || message.length < 8) {
      return c.json({ error: 'Subject and message details are required.' }, 400);
    }

    const db = c.env.DB;
    const opsUser = await db
      .prepare('SELECT id FROM users ORDER BY created_at ASC LIMIT 1')
      .first<{ id: string }>();

    if (!opsUser) {
      return c.json({ error: 'Support inbox is not initialized yet.' }, 503);
    }

    const now = new Date().toISOString();
    await db
      .prepare(
        `INSERT INTO support_messages (id, user_id, subject, category, body, reply_body, status, is_read, created_at, updated_at)
         VALUES (?, ?, ?, 'Public Inquiry', ?, NULL, 'open', 1, ?, ?)`
      )
      .bind(
        randomId('sup'),
        opsUser.id,
        `[Contact] ${subject}`,
        `From: ${name} (${email})\n\n${message}`,
        now,
        now
      )
      .run();

    return c.json({ ok: true, message: 'Inquiry sent. Our support team will review your message.' }, 201);
  });

  // One-time first-run Admin Claim (locks permanently once claimed or when ADMIN_PASSCODE is configured)
  app.post('/api/admin/claim', async (c) => {
    const db = c.env.DB;
    const envPasscode = (c.env.ADMIN_PASSCODE || '').trim();
    if (envPasscode.length > 0) {
      return c.json(
        { error: 'Admin passcode is configured in environment secrets. Use passcode login.' },
        403
      );
    }

    const existingAdmin = await db
      .prepare("SELECT id FROM users WHERE role = 'admin' LIMIT 1")
      .first<{ id: string }>();
    if (existingAdmin) {
      return c.json(
        { error: 'Initial administrator account has already been claimed.' },
        409
      );
    }

    let body: Record<string, unknown>;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON request body.' }, 400);
    }

    const fullName = typeof body.full_name === 'string' ? body.full_name.trim() : '';
    const username = typeof body.username === 'string' ? body.username.trim().toLowerCase() : '';
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (fullName.length < 2) {
      return c.json({ error: 'Full name is required.' }, 400);
    }
    if (!/^[a-z0-9_]{3,24}$/.test(username)) {
      return c.json({ error: 'Username must be 3-24 lowercase alphanumeric characters.' }, 400);
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return c.json({ error: 'Valid email address is required.' }, 400);
    }
    if (password.length < 8) {
      return c.json({ error: 'Admin password must be at least 8 characters.' }, 400);
    }

    const dup = await db
      .prepare('SELECT id FROM users WHERE username = ? OR email = ?')
      .bind(username, email)
      .first();
    if (dup) {
      return c.json({ error: 'Username or email is already in use.' }, 409);
    }

    const adminId = randomId('adm');
    const passwordHash = await hashPassword(password);
    const now = new Date().toISOString();

    await db
      .prepare(
        `INSERT INTO users (id, full_name, username, email, password_hash, country, referrer_id, referral_code, available_balance_cents, withdrawal_balance_cents, role, is_suspended, is_demo, created_at)
         VALUES (?, ?, ?, ?, ?, 'United States', NULL, ?, 500000, 0, 'admin', 0, 0, ?)`
      )
      .bind(adminId, fullName, username, email, passwordHash, randomCode(8), now)
      .run();

    const adminUser = await db.prepare('SELECT * FROM users WHERE id = ?').bind(adminId).first<UserRow>();
    const secret = await getEffectiveSessionSecret(db, c.env.SESSION_SECRET);
    const token = await signSessionToken(adminUser!.id, adminUser!.username, secret);
    setSessionCookie(c, token);

    return c.json({ token, user: sanitizeUser(adminUser!) }, 201);
  });

  // Passcode login when ADMIN_PASSCODE is configured in env secrets
  app.post('/api/admin/passcode-login', async (c) => {
    const configured = (c.env.ADMIN_PASSCODE || '').trim();
    if (!configured) {
      return c.json({ error: 'ADMIN_PASSCODE is not configured on this server.' }, 400);
    }
    let body: Record<string, unknown>;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON request body.' }, 400);
    }
    const passcode = typeof body.passcode === 'string' ? body.passcode.trim() : '';
    if (!passcode || passcode.length !== configured.length) {
      return c.json({ error: 'Invalid admin passcode.' }, 401);
    }
    // Constant-time string comparison
    let diff = 0;
    for (let i = 0; i < configured.length; i++) {
      diff |= configured.charCodeAt(i) ^ passcode.charCodeAt(i);
    }
    if (diff !== 0) {
      return c.json({ error: 'Invalid admin passcode.' }, 401);
    }

    const db = c.env.DB;
    let adminUser = await db
      .prepare("SELECT * FROM users WHERE role = 'admin' ORDER BY created_at ASC LIMIT 1")
      .first<UserRow>();

    if (!adminUser) {
      const adminId = randomId('adm');
      const now = new Date().toISOString();
      const randomPass = await hashPassword(randomCode(24));
      await db
        .prepare(
          `INSERT INTO users (id, full_name, username, email, password_hash, country, referrer_id, referral_code, available_balance_cents, withdrawal_balance_cents, role, is_suspended, is_demo, created_at)
           VALUES (?, 'Platform Administrator', 'platform_admin', 'admin@globalmicronetwork.com', ?, 'United States', NULL, ?, 500000, 0, 'admin', 0, 0, ?)`
        )
        .bind(adminId, randomPass, randomCode(8), now)
        .run();
      adminUser = await db.prepare('SELECT * FROM users WHERE id = ?').bind(adminId).first<UserRow>();
    }

    const secret = await getEffectiveSessionSecret(db, c.env.SESSION_SECRET);
    const token = await signSessionToken(adminUser!.id, adminUser!.username, secret);
    setSessionCookie(c, token);
    return c.json({ token, user: sanitizeUser(adminUser!) });
  });

  app.post('/api/auth/register', async (c) => {
    let body: Record<string, unknown>;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON request body.' }, 400);
    }

    const fullName = typeof body.full_name === 'string' ? body.full_name.trim() : '';
    const username = typeof body.username === 'string' ? body.username.trim().toLowerCase() : '';
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const confirmPassword = typeof body.confirm_password === 'string' ? body.confirm_password : '';
    const country = typeof body.country === 'string' ? body.country.trim() : '';
    const referrerInput = typeof body.referrer === 'string' ? body.referrer.trim() : '';

    if (fullName.length < 2 || fullName.length > 80) {
      return c.json({ error: 'Full name must be between 2 and 80 characters.' }, 400);
    }
    if (!/^[a-z0-9_]{3,24}$/.test(username)) {
      return c.json(
        { error: 'Username must be 3-24 characters using letters, numbers, or underscores.' },
        400
      );
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return c.json({ error: 'Please enter a valid email address.' }, 400);
    }
    if (password.length < 8 || password.length > 128) {
      return c.json({ error: 'Password must be at least 8 characters long.' }, 400);
    }
    if (password !== confirmPassword) {
      return c.json({ error: 'Passwords do not match.' }, 400);
    }
    if (!country) {
      return c.json({ error: 'Please select your country.' }, 400);
    }

    const existing = await c.env.DB.prepare(
      'SELECT id FROM users WHERE username = ? OR email = ?'
    )
      .bind(username, email)
      .first();

    if (existing) {
      return c.json({ error: 'Username or email address is already registered.' }, 409);
    }

    let referrerId: string | null = null;
    if (referrerInput) {
      const refUser = await c.env.DB.prepare(
        'SELECT id FROM users WHERE lower(username) = ? OR upper(referral_code) = ?'
      )
        .bind(referrerInput.toLowerCase(), referrerInput.toUpperCase())
        .first<{ id: string }>();
      if (refUser) {
        referrerId = refUser.id;
      }
    }

    const userId = randomId('usr');
    const referralCode = randomCode(8);
    const passwordHash = await hashPassword(password);
    const now = new Date().toISOString();

    await c.env.DB.prepare(
      `INSERT INTO users (id, full_name, username, email, password_hash, country, referrer_id, referral_code, available_balance_cents, withdrawal_balance_cents, role, is_suspended, is_demo, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 'user', 0, 0, ?)`
    )
      .bind(userId, fullName, username, email, passwordHash, country, referrerId, referralCode, now)
      .run();

    const user = await c.env.DB.prepare('SELECT * FROM users WHERE id = ?')
      .bind(userId)
      .first<UserRow>();

    if (!user) {
      return c.json({ error: 'Failed to create account.' }, 500);
    }

    const secret = await getEffectiveSessionSecret(c.env.DB, c.env.SESSION_SECRET);
    const token = await signSessionToken(user.id, user.username, secret);
    setSessionCookie(c, token);

    return c.json({ token, user: sanitizeUser(user) }, 201);
  });

  app.post('/api/auth/login', async (c) => {
    let body: Record<string, unknown>;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON request body.' }, 400);
    }

    const identifier =
      typeof body.identifier === 'string' ? body.identifier.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!identifier || !password) {
      return c.json({ error: 'Username/email and password are required.' }, 400);
    }

    const user = await c.env.DB.prepare(
      'SELECT * FROM users WHERE lower(username) = ? OR lower(email) = ?'
    )
      .bind(identifier, identifier)
      .first<UserRow>();

    if (!user) {
      return c.json({ error: 'Invalid username/email or password.' }, 401);
    }
    if (user.is_suspended === 1) {
      return c.json({ error: 'Account is suspended. Please contact support.' }, 403);
    }

    const valid = await verifyPassword(password, user.password_hash);
    if (!valid) {
      return c.json({ error: 'Invalid username/email or password.' }, 401);
    }

    const secret = await getEffectiveSessionSecret(c.env.DB, c.env.SESSION_SECRET);
    const token = await signSessionToken(user.id, user.username, secret);
    setSessionCookie(c, token);
    return c.json({ token, user: sanitizeUser(user) });
  });

  // Dedicated Admin Portal sign-in (strictly requires role === 'admin')
  app.post('/api/admin/login', async (c) => {
    let body: Record<string, unknown>;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON request body.' }, 400);
    }

    const identifier =
      typeof body.identifier === 'string' ? body.identifier.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!identifier || !password) {
      return c.json({ error: 'Admin username/email and password are required.' }, 400);
    }

    const user = await c.env.DB.prepare(
      'SELECT * FROM users WHERE lower(username) = ? OR lower(email) = ?'
    )
      .bind(identifier, identifier)
      .first<UserRow>();

    if (!user) {
      return c.json({ error: 'Invalid administrator credentials.' }, 401);
    }

    const valid = await verifyPassword(password, user.password_hash);
    if (!valid) {
      return c.json({ error: 'Invalid administrator credentials.' }, 401);
    }

    if (user.role !== 'admin') {
      return c.json({ error: 'Administrator privileges required.' }, 403);
    }

    if (user.is_suspended === 1) {
      return c.json({ error: 'Administrator account is suspended.' }, 403);
    }

    const secret = await getEffectiveSessionSecret(c.env.DB, c.env.SESSION_SECRET);
    const token = await signSessionToken(user.id, user.username, secret);
    setSessionCookie(c, token);
    return c.json({ token, user: sanitizeUser(user) });
  });

  app.post('/api/auth/logout', (c) => {
    clearSessionCookie(c);
    return c.json({ ok: true });
  });

  app.post('/api/auth/forgot-password', async (c) => {
    let body: Record<string, unknown>;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON request body.' }, 400);
    }

    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return c.json({ error: 'Please enter a valid email address.' }, 400);
    }

    const user = await c.env.DB.prepare('SELECT id FROM users WHERE lower(email) = ?')
      .bind(email)
      .first<{ id: string }>();

    if (user) {
      await c.env.DB.prepare(
        'INSERT INTO password_reset_requests (id, user_id, requested_at) VALUES (?, ?, ?)'
      )
        .bind(randomId('rst'), user.id, new Date().toISOString())
        .run();
    }

    return c.json({
      message:
        'If an account is associated with that email address, recovery instructions have been queued.',
    });
  });

  app.get('/api/me', requireAuth, async (c) => {
    const user = c.get('authUser');
    const db = c.env.DB;
    await releaseExpiredBookings(db);

    const pendingBookingsRow = await db
      .prepare("SELECT COUNT(*) AS count FROM bookings WHERE worker_id = ? AND status = 'booked'")
      .bind(user.id)
      .first<{ count: number }>();

    const pendingTasksRow = await db
      .prepare(
        "SELECT COUNT(*) AS count FROM bookings WHERE worker_id = ? AND status = 'submitted'"
      )
      .bind(user.id)
      .first<{ count: number }>();

    const completedTasksRow = await db
      .prepare("SELECT COUNT(*) AS count FROM bookings WHERE worker_id = ? AND status = 'approved'")
      .bind(user.id)
      .first<{ count: number }>();

    const activeJobsRow = await db
      .prepare("SELECT COUNT(*) AS count FROM jobs WHERE employer_id = ? AND status = 'active'")
      .bind(user.id)
      .first<{ count: number }>();

    const pendingWithdrawalsRow = await db
      .prepare("SELECT COUNT(*) AS count FROM withdrawals WHERE user_id = ? AND status = 'pending'")
      .bind(user.id)
      .first<{ count: number }>();

    const unreadMessagesRow = await db
      .prepare('SELECT COUNT(*) AS count FROM support_messages WHERE user_id = ? AND is_read = 0')
      .bind(user.id)
      .first<{ count: number }>();

    const announcements = await db
      .prepare('SELECT * FROM announcements WHERE is_active = 1 ORDER BY published_at DESC LIMIT 3')
      .all();

    const recentActivity = await db
      .prepare(
        `SELECT b.id, b.status, b.booked_at, b.submitted_at, j.title AS job_title, j.reward_cents
         FROM bookings b
         JOIN jobs j ON j.id = b.job_id
         WHERE b.worker_id = ?
         ORDER BY b.booked_at DESC
         LIMIT 5`
      )
      .bind(user.id)
      .all();

    return c.json({
      user: sanitizeUser(user),
      stats: {
        available_balance_cents: user.available_balance_cents,
        withdrawal_balance_cents: user.withdrawal_balance_cents,
        pending_bookings: Number(pendingBookingsRow?.count ?? 0),
        pending_tasks: Number(pendingTasksRow?.count ?? 0),
        completed_tasks: Number(completedTasksRow?.count ?? 0),
        active_jobs: Number(activeJobsRow?.count ?? 0),
        pending_withdrawals: Number(pendingWithdrawalsRow?.count ?? 0),
        unread_messages: Number(unreadMessagesRow?.count ?? 0),
      },
      announcements: announcements.results,
      recent_activity: recentActivity.results,
    });
  });

  app.patch('/api/me', requireAuth, async (c) => {
    const user = c.get('authUser');
    let body: Record<string, unknown>;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON request body.' }, 400);
    }

    const fullName =
      typeof body.full_name === 'string' && body.full_name.trim().length >= 2
        ? body.full_name.trim()
        : user.full_name;
    const country =
      typeof body.country === 'string' && body.country.trim().length > 0
        ? body.country.trim()
        : user.country;

    await c.env.DB.prepare('UPDATE users SET full_name = ?, country = ? WHERE id = ?')
      .bind(fullName, country, user.id)
      .run();

    const updated = await c.env.DB.prepare('SELECT * FROM users WHERE id = ?')
      .bind(user.id)
      .first<UserRow>();

    return c.json({ user: sanitizeUser(updated!) });
  });

  app.post('/api/me/password', requireAuth, async (c) => {
    const user = c.get('authUser');
    let body: Record<string, unknown>;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON request body.' }, 400);
    }

    const currentPassword = typeof body.current_password === 'string' ? body.current_password : '';
    const newPassword = typeof body.new_password === 'string' ? body.new_password : '';
    const confirmPassword = typeof body.confirm_password === 'string' ? body.confirm_password : '';

    if (!currentPassword || !newPassword) {
      return c.json({ error: 'Current and new passwords are required.' }, 400);
    }
    if (newPassword.length < 8) {
      return c.json({ error: 'New password must be at least 8 characters.' }, 400);
    }
    if (newPassword !== confirmPassword) {
      return c.json({ error: 'New passwords do not match.' }, 400);
    }

    const valid = await verifyPassword(currentPassword, user.password_hash);
    if (!valid) {
      return c.json({ error: 'Current password is incorrect.' }, 401);
    }

    const nextHash = await hashPassword(newPassword);
    await c.env.DB.prepare('UPDATE users SET password_hash = ? WHERE id = ?')
      .bind(nextHash, user.id)
      .run();

    return c.json({ ok: true, message: 'Password updated successfully.' });
  });

  // Marketplace Jobs
  app.get('/api/jobs', requireAuth, async (c) => {
    await releaseExpiredBookings(c.env.DB);
    const user = c.get('authUser');
    const search = (c.req.query('q') || '').trim().toLowerCase();
    const category = (c.req.query('category') || '').trim();

    let sql = `
      SELECT j.*, u.username AS employer_username,
        (SELECT b.status FROM bookings b WHERE b.job_id = j.id AND b.worker_id = ? AND b.status IN ('booked', 'submitted', 'approved') LIMIT 1) AS my_booking_status
      FROM jobs j
      JOIN users u ON u.id = j.employer_id
      WHERE j.status = 'active' AND j.remaining_slots > 0
    `;
    const params: unknown[] = [user.id];

    if (category && category !== 'All') {
      sql += ' AND j.category = ?';
      params.push(category);
    }
    if (search) {
      sql += ' AND (lower(j.title) LIKE ? OR lower(j.description) LIKE ?)';
      params.push(`%${search}%`, `%${search}%`);
    }

    sql += ' ORDER BY j.created_at DESC';

    const result = await c.env.DB.prepare(sql).bind(...params).all();
    return c.json({ jobs: result.results });
  });

  app.post('/api/jobs', requireAuth, async (c) => {
    const user = c.get('authUser');
    let body: Record<string, unknown>;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON request body.' }, 400);
    }

    const title = typeof body.title === 'string' ? body.title.trim() : '';
    const categoryName = typeof body.category === 'string' ? body.category.trim() : '';
    const description = typeof body.description === 'string' ? body.description.trim() : '';
    const proofInstructions =
      typeof body.proof_instructions === 'string' ? body.proof_instructions.trim() : '';
    const rawUrl = typeof body.target_url === 'string' ? body.target_url.trim() : '';
    const rewardCents = Math.round(Number(body.reward_cents));
    const totalSlots = Math.round(Number(body.total_slots));
    const timeLimitMinutes = Math.round(Number(body.time_limit_minutes || 60));
    const autoApprove = body.auto_approve === true ? 1 : 0;

    if (title.length < 5 || title.length > 140) {
      return c.json({ error: 'Job title must be between 5 and 140 characters.' }, 400);
    }

    const catRow = await c.env.DB.prepare(
      'SELECT * FROM categories WHERE name = ? AND is_active = 1'
    )
      .bind(categoryName)
      .first<CategoryRow>();
    if (!catRow) {
      return c.json({ error: 'Please select an active job category.' }, 400);
    }

    if (description.length < 15) {
      return c.json({ error: 'Description must be at least 15 characters.' }, 400);
    }
    if (proofInstructions.length < 10) {
      return c.json({ error: 'Proof instructions must be at least 10 characters.' }, 400);
    }
    let safeUrl: string | null = null;
    if (rawUrl) {
      safeUrl = validateHttpUrl(rawUrl);
      if (!safeUrl) {
        return c.json({ error: 'Target URL must begin with http:// or https://.' }, 400);
      }
    }
    if (!Number.isFinite(rewardCents) || rewardCents < catRow.min_price_cents || rewardCents > 50000) {
      return c.json(
        { error: `Reward per task for ${catRow.name} must be at least $${(catRow.min_price_cents / 100).toFixed(2)}.` },
        400
      );
    }
    if (!Number.isFinite(totalSlots) || totalSlots < catRow.min_slots || totalSlots > 5000) {
      return c.json(
        { error: `Worker slots for ${catRow.name} must be at least ${catRow.min_slots}.` },
        400
      );
    }
    if (!Number.isFinite(timeLimitMinutes) || timeLimitMinutes < 5 || timeLimitMinutes > 1440) {
      return c.json({ error: 'Time limit must be between 5 and 1,440 minutes.' }, 400);
    }

    const totalCost = rewardCents * totalSlots;
    const deduct = await c.env.DB.prepare(
      'UPDATE users SET available_balance_cents = available_balance_cents - ? WHERE id = ? AND available_balance_cents >= ?'
    )
      .bind(totalCost, user.id, totalCost)
      .run();

    if (deduct.meta.changes !== 1) {
      return c.json(
        {
          error: `Insufficient Available Balance. Required escrow: $${(totalCost / 100).toFixed(2)}. Please add funds under New Deposit.`,
        },
        400
      );
    }

    const settings = await getSettingsMap(c.env.DB);
    const needsApproval = settings.require_job_approval === '1' && user.role !== 'admin';
    const initialStatus = needsApproval ? 'pending' : 'active';

    const jobId = randomId('job');
    const now = new Date().toISOString();

    await c.env.DB.prepare(
      `INSERT INTO jobs (id, employer_id, title, category, description, proof_instructions, target_url, reward_cents, total_slots, remaining_slots, time_limit_minutes, auto_approve, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        jobId,
        user.id,
        title,
        catRow.name,
        description,
        proofInstructions,
        safeUrl,
        rewardCents,
        totalSlots,
        totalSlots,
        timeLimitMinutes,
        autoApprove,
        initialStatus,
        now
      )
      .run();

    const created = await c.env.DB.prepare('SELECT * FROM jobs WHERE id = ?')
      .bind(jobId)
      .first();

    return c.json({ job: created }, 201);
  });

  app.get('/api/my-jobs', requireAuth, async (c) => {
    const user = c.get('authUser');
    const jobs = await c.env.DB.prepare(
      `SELECT j.*,
        (SELECT COUNT(*) FROM bookings b WHERE b.job_id = j.id AND b.status = 'submitted') AS pending_review_count,
        (SELECT COUNT(*) FROM bookings b WHERE b.job_id = j.id AND b.status = 'approved') AS approved_count
       FROM jobs j
       WHERE j.employer_id = ?
       ORDER BY j.created_at DESC`
    )
      .bind(user.id)
      .all();
    return c.json({ jobs: jobs.results });
  });

  app.patch('/api/my-jobs/:id/status', requireAuth, async (c) => {
    const user = c.get('authUser');
    const jobId = c.req.param('id');
    let body: Record<string, unknown>;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON request body.' }, 400);
    }

    const nextStatus = body.status === 'paused' ? 'paused' : body.status === 'active' ? 'active' : null;
    if (!nextStatus) {
      return c.json({ error: 'Invalid status value.' }, 400);
    }

    const res = await c.env.DB.prepare(
      "UPDATE jobs SET status = ? WHERE id = ? AND employer_id = ? AND status IN ('active', 'paused')"
    )
      .bind(nextStatus, jobId, user.id)
      .run();

    if (res.meta.changes !== 1) {
      return c.json({ error: 'Job not found or awaiting moderation.' }, 404);
    }

    return c.json({ ok: true, status: nextStatus });
  });

  app.post('/api/my-jobs/:id/cancel', requireAuth, async (c) => {
    const user = c.get('authUser');
    const jobId = c.req.param('id');

    const job = await c.env.DB.prepare('SELECT * FROM jobs WHERE id = ? AND employer_id = ?')
      .bind(jobId, user.id)
      .first<JobRow>();
    if (!job) {
      return c.json({ error: 'Campaign not found.' }, 404);
    }
    if (!['active', 'paused', 'pending'].includes(job.status)) {
      return c.json({ error: 'Campaign is already closed.' }, 400);
    }

    const updated = await c.env.DB.prepare(
      "UPDATE jobs SET status = 'completed', remaining_slots = 0 WHERE id = ? AND employer_id = ? AND status IN ('active', 'paused', 'pending')"
    )
      .bind(job.id, user.id)
      .run();

    if (updated.meta.changes !== 1) {
      return c.json({ error: 'Unable to close campaign right now.' }, 409);
    }

    const refundedCents = Math.max(0, job.remaining_slots) * Math.max(0, job.reward_cents);
    if (refundedCents > 0) {
      await c.env.DB.prepare(
        'UPDATE users SET available_balance_cents = available_balance_cents + ? WHERE id = ?'
      )
        .bind(refundedCents, user.id)
        .run();
    }

    return c.json({ ok: true, refunded_cents: refundedCents });
  });

  app.get('/api/my-jobs/:id/submissions', requireAuth, async (c) => {
    const user = c.get('authUser');
    const jobId = c.req.param('id');

    const job = await c.env.DB.prepare('SELECT * FROM jobs WHERE id = ? AND employer_id = ?')
      .bind(jobId, user.id)
      .first<JobRow>();
    if (!job) {
      return c.json({ error: 'Job not found.' }, 404);
    }

    const submissions = await c.env.DB.prepare(
      `SELECT b.*, u.username AS worker_username, u.country AS worker_country
       FROM bookings b
       JOIN users u ON u.id = b.worker_id
       WHERE b.job_id = ? AND b.status IN ('submitted', 'approved', 'rejected')
       ORDER BY b.submitted_at DESC`
    )
      .bind(jobId)
      .all();

    return c.json({ job, submissions: submissions.results });
  });

  app.post('/api/jobs/:id/book', requireAuth, async (c) => {
    await releaseExpiredBookings(c.env.DB);
    const user = c.get('authUser');
    const jobId = c.req.param('id');

    const job = await c.env.DB.prepare('SELECT * FROM jobs WHERE id = ?')
      .bind(jobId)
      .first<JobRow>();
    if (!job) {
      return c.json({ error: 'Job not found.' }, 404);
    }
    if (job.employer_id === user.id) {
      return c.json({ error: 'You cannot book a task you published yourself.' }, 400);
    }
    if (job.status !== 'active' || job.remaining_slots < 1) {
      return c.json({ error: 'No available slots remain for this job.' }, 409);
    }

    const existing = await c.env.DB.prepare(
      "SELECT id FROM bookings WHERE job_id = ? AND worker_id = ? AND status IN ('booked', 'submitted', 'approved')"
    )
      .bind(jobId, user.id)
      .first();
    if (existing) {
      return c.json({ error: 'You already have an active or completed booking for this job.' }, 409);
    }

    const slotUpdate = await c.env.DB.prepare(
      "UPDATE jobs SET remaining_slots = remaining_slots - 1 WHERE id = ? AND remaining_slots > 0 AND status = 'active'"
    )
      .bind(jobId)
      .run();
    if (slotUpdate.meta.changes !== 1) {
      return c.json({ error: 'Slot was just claimed by another worker.' }, 409);
    }

    const bookingId = randomId('bkg');
    const now = new Date().toISOString();
    await c.env.DB.prepare(
      `INSERT INTO bookings (id, job_id, worker_id, status, booked_at)
       VALUES (?, ?, ?, 'booked', ?)`
    )
      .bind(bookingId, jobId, user.id, now)
      .run();

    const booking = await c.env.DB.prepare('SELECT * FROM bookings WHERE id = ?')
      .bind(bookingId)
      .first();

    return c.json({ booking }, 201);
  });

  app.get('/api/bookings', requireAuth, async (c) => {
    await releaseExpiredBookings(c.env.DB);
    const user = c.get('authUser');
    const scope = c.req.query('scope') || 'all';

    let filterSql = '';
    if (scope === 'active') {
      filterSql = "AND b.status = 'booked'";
    } else if (scope === 'completed') {
      filterSql = "AND b.status IN ('submitted', 'approved', 'rejected')";
    }

    const rows = await c.env.DB.prepare(
      `SELECT b.*, j.title, j.category, j.description, j.proof_instructions, j.target_url, j.reward_cents, j.time_limit_minutes, j.auto_approve, u.username AS employer_username
       FROM bookings b
       JOIN jobs j ON j.id = b.job_id
       JOIN users u ON u.id = j.employer_id
       WHERE b.worker_id = ? ${filterSql}
       ORDER BY b.booked_at DESC`
    )
      .bind(user.id)
      .all();

    return c.json({ bookings: rows.results });
  });

  app.post('/api/bookings/:id/submit', requireAuth, async (c) => {
    const user = c.get('authUser');
    const bookingId = c.req.param('id');

    let body: Record<string, unknown>;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON request body.' }, 400);
    }

    const proofText = typeof body.proof_text === 'string' ? body.proof_text.trim() : '';
    const rawProofUrl = typeof body.proof_url === 'string' ? body.proof_url.trim() : '';

    if (proofText.length < 5) {
      return c.json({ error: 'Please provide proof details (at least 5 characters).' }, 400);
    }

    let safeProofUrl: string | null = null;
    if (rawProofUrl) {
      safeProofUrl = validateHttpUrl(rawProofUrl);
      if (!safeProofUrl) {
        return c.json({ error: 'Proof URL must start with http:// or https://.' }, 400);
      }
    }

    const booking = await c.env.DB.prepare(
      "SELECT * FROM bookings WHERE id = ? AND worker_id = ? AND status = 'booked'"
    )
      .bind(bookingId, user.id)
      .first<BookingRow>();

    if (!booking) {
      return c.json({ error: 'Active booking not found.' }, 404);
    }

    const job = await c.env.DB.prepare('SELECT * FROM jobs WHERE id = ?')
      .bind(booking.job_id)
      .first<JobRow>();
    if (!job) {
      return c.json({ error: 'Associated job not found.' }, 404);
    }

    const now = new Date().toISOString();
    if (job.auto_approve === 1) {
      await c.env.DB.prepare(
        `UPDATE bookings SET status = 'approved', proof_text = ?, proof_url = ?, review_note = 'Instant verification completed.', submitted_at = ?, reviewed_at = ?
         WHERE id = ? AND status = 'booked'`
      )
        .bind(proofText, safeProofUrl, now, now, booking.id)
        .run();

      await creditWorkerAndReferrer(c.env.DB, user.id, booking.id, job.reward_cents);
      return c.json({ status: 'approved', credited_cents: job.reward_cents });
    }

    await c.env.DB.prepare(
      `UPDATE bookings SET status = 'submitted', proof_text = ?, proof_url = ?, submitted_at = ?
       WHERE id = ? AND status = 'booked'`
    )
      .bind(proofText, safeProofUrl, now, booking.id)
      .run();

    return c.json({ status: 'submitted', credited_cents: 0 });
  });

  app.post('/api/bookings/:id/cancel', requireAuth, async (c) => {
    const user = c.get('authUser');
    const bookingId = c.req.param('id');

    const booking = await c.env.DB.prepare(
      "SELECT * FROM bookings WHERE id = ? AND worker_id = ? AND status = 'booked'"
    )
      .bind(bookingId, user.id)
      .first<BookingRow>();

    if (!booking) {
      return c.json({ error: 'Active booking not found.' }, 404);
    }

    await c.env.DB.prepare("UPDATE bookings SET status = 'cancelled' WHERE id = ?")
      .bind(booking.id)
      .run();

    await c.env.DB.prepare('UPDATE jobs SET remaining_slots = remaining_slots + 1 WHERE id = ?')
      .bind(booking.job_id)
      .run();

    return c.json({ ok: true });
  });

  app.post('/api/bookings/:id/review', requireAuth, async (c) => {
    const user = c.get('authUser');
    const bookingId = c.req.param('id');

    let body: Record<string, unknown>;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON request body.' }, 400);
    }

    const action = body.action === 'approve' ? 'approve' : body.action === 'reject' ? 'reject' : null;
    const reviewNote = typeof body.review_note === 'string' ? body.review_note.trim() : '';

    if (!action) {
      return c.json({ error: 'Review action must be approve or reject.' }, 400);
    }

    const booking = await c.env.DB.prepare('SELECT * FROM bookings WHERE id = ?')
      .bind(bookingId)
      .first<BookingRow>();
    if (!booking || booking.status !== 'submitted') {
      return c.json({ error: 'Pending submission not found.' }, 404);
    }

    const job = await c.env.DB.prepare('SELECT * FROM jobs WHERE id = ? AND employer_id = ?')
      .bind(booking.job_id, user.id)
      .first<JobRow>();
    if (!job) {
      return c.json({ error: 'You do not have permission to review this submission.' }, 403);
    }

    const now = new Date().toISOString();
    if (action === 'approve') {
      const updated = await c.env.DB.prepare(
        `UPDATE bookings SET status = 'approved', review_note = ?, reviewed_at = ?
         WHERE id = ? AND status = 'submitted'`
      )
        .bind(reviewNote || 'Approved by employer.', now, booking.id)
        .run();

      if (updated.meta.changes === 1) {
        await creditWorkerAndReferrer(c.env.DB, booking.worker_id, booking.id, job.reward_cents);
      }
      return c.json({ ok: true, status: 'approved' });
    }

    const updated = await c.env.DB.prepare(
      `UPDATE bookings SET status = 'rejected', review_note = ?, reviewed_at = ?
       WHERE id = ? AND status = 'submitted'`
    )
      .bind(reviewNote || 'Proof did not meet task instructions.', now, booking.id)
      .run();

    if (updated.meta.changes === 1) {
      if (job.status === 'completed' || job.status === 'rejected') {
        await c.env.DB.prepare(
          'UPDATE users SET available_balance_cents = available_balance_cents + ? WHERE id = ?'
        )
          .bind(job.reward_cents, job.employer_id)
          .run();
      } else {
        await c.env.DB.prepare('UPDATE jobs SET remaining_slots = remaining_slots + 1 WHERE id = ?')
          .bind(job.id)
          .run();
      }
    }

    return c.json({ ok: true, status: 'rejected' });
  });

  // Deposits (Dynamic payment methods)
  app.get('/api/deposits', requireAuth, async (c) => {
    const user = c.get('authUser');
    const rows = await c.env.DB.prepare(
      'SELECT * FROM deposits WHERE user_id = ? ORDER BY created_at DESC'
    )
      .bind(user.id)
      .all();
    return c.json({ deposits: rows.results });
  });

  app.post('/api/deposits', requireAuth, async (c) => {
    const user = c.get('authUser');
    let body: Record<string, unknown>;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON request body.' }, 400);
    }

    const methodId = typeof body.method_id === 'string' ? body.method_id.trim() : '';
    const methodName = typeof body.method === 'string' ? body.method.trim() : '';
    const referenceCode =
      typeof body.reference_code === 'string' && body.reference_code.trim()
        ? body.reference_code.trim()
        : `DEP-${randomCode(6)}`;
    const proofNote = typeof body.proof_note === 'string' ? body.proof_note.trim() : '';

    const pm = methodId
      ? await c.env.DB.prepare(
          "SELECT * FROM payment_methods WHERE id = ? AND kind = 'deposit' AND is_active = 1"
        )
          .bind(methodId)
          .first<PaymentMethodRow>()
      : await c.env.DB.prepare(
          "SELECT * FROM payment_methods WHERE name = ? AND kind = 'deposit' AND is_active = 1"
        )
          .bind(methodName)
          .first<PaymentMethodRow>();

    if (!pm) {
      return c.json({ error: 'Selected deposit method is unavailable.' }, 400);
    }

    const gwCode = (pm.currency_code || 'USD').toUpperCase();
    const gwSymbol = pm.currency_symbol || '$';
    const gwRate = Number(pm.exchange_rate) > 0 ? Number(pm.exchange_rate) : 1;

    let amountCents: number;
    let gatewayAmount: number;
    if (typeof body.gateway_amount === 'number' && Number.isFinite(body.gateway_amount) && body.gateway_amount > 0) {
      gatewayAmount = Number(body.gateway_amount.toFixed(2));
      amountCents = Math.round((gatewayAmount / gwRate) * 100);
    } else {
      amountCents = Math.round(Number(body.amount_cents));
      gatewayAmount = Number(((amountCents / 100) * gwRate).toFixed(2));
    }

    if (
      !Number.isFinite(amountCents) ||
      amountCents < pm.min_amount_cents ||
      amountCents > pm.max_amount_cents
    ) {
      const minLocal = ((pm.min_amount_cents / 100) * gwRate).toFixed(2);
      const maxLocal = ((pm.max_amount_cents / 100) * gwRate).toFixed(2);
      return c.json(
        {
          error: `Amount for ${pm.name} must be between ${gwSymbol}${minLocal} ${gwCode} and ${gwSymbol}${maxLocal} ${gwCode} ($${(
            pm.min_amount_cents / 100
          ).toFixed(2)} – $${(pm.max_amount_cents / 100).toFixed(2)}).`,
        },
        400
      );
    }

    const depositId = randomId('dep');
    const now = new Date().toISOString();
    const isInstant = pm.is_instant === 1;
    const status = isInstant ? 'completed' : 'pending';

    await c.env.DB.prepare(
      `INSERT INTO deposits (id, user_id, method, amount_cents, gateway_currency, gateway_symbol, gateway_amount, reference_code, proof_note, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        depositId,
        user.id,
        pm.name,
        amountCents,
        gwCode,
        gwSymbol,
        gatewayAmount,
        referenceCode,
        proofNote || null,
        status,
        now
      )
      .run();

    if (isInstant) {
      await c.env.DB.prepare(
        'UPDATE users SET available_balance_cents = available_balance_cents + ? WHERE id = ?'
      )
        .bind(amountCents, user.id)
        .run();
    }

    const deposit = await c.env.DB.prepare('SELECT * FROM deposits WHERE id = ?')
      .bind(depositId)
      .first();

    return c.json({ deposit }, 201);
  });

  // Withdrawals (Dynamic payment methods)
  app.get('/api/withdrawals', requireAuth, async (c) => {
    const user = c.get('authUser');
    const rows = await c.env.DB.prepare(
      'SELECT * FROM withdrawals WHERE user_id = ? ORDER BY created_at DESC'
    )
      .bind(user.id)
      .all();
    return c.json({ withdrawals: rows.results });
  });

  app.post('/api/withdrawals', requireAuth, async (c) => {
    const user = c.get('authUser');
    let body: Record<string, unknown>;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON request body.' }, 400);
    }

    const methodId = typeof body.method_id === 'string' ? body.method_id.trim() : '';
    const methodName = typeof body.method === 'string' ? body.method.trim() : '';
    const destination = typeof body.destination === 'string' ? body.destination.trim() : '';

    const pm = methodId
      ? await c.env.DB.prepare(
          "SELECT * FROM payment_methods WHERE id = ? AND kind = 'withdrawal' AND is_active = 1"
        )
          .bind(methodId)
          .first<PaymentMethodRow>()
      : await c.env.DB.prepare(
          "SELECT * FROM payment_methods WHERE name = ? AND kind = 'withdrawal' AND is_active = 1"
        )
          .bind(methodName)
          .first<PaymentMethodRow>();

    if (!pm) {
      return c.json({ error: 'Selected payout method is unavailable.' }, 400);
    }
    if (destination.length < 4 || destination.length > 140) {
      return c.json({ error: 'Please enter a valid payout destination.' }, 400);
    }

    const gwCode = (pm.currency_code || 'USD').toUpperCase();
    const gwSymbol = pm.currency_symbol || '$';
    const gwRate = Number(pm.exchange_rate) > 0 ? Number(pm.exchange_rate) : 1;

    let amountCents: number;
    if (typeof body.gateway_amount === 'number' && Number.isFinite(body.gateway_amount) && body.gateway_amount > 0) {
      amountCents = Math.round((body.gateway_amount / gwRate) * 100);
    } else {
      amountCents = Math.round(Number(body.amount_cents));
    }

    if (
      !Number.isFinite(amountCents) ||
      amountCents < pm.min_amount_cents ||
      amountCents > pm.max_amount_cents
    ) {
      const minLocal = ((pm.min_amount_cents / 100) * gwRate).toFixed(2);
      const maxLocal = ((pm.max_amount_cents / 100) * gwRate).toFixed(2);
      return c.json(
        {
          error: `Amount for ${pm.name} must be between ${gwSymbol}${minLocal} ${gwCode} and ${gwSymbol}${maxLocal} ${gwCode}.`,
        },
        400
      );
    }

    const deduct = await c.env.DB.prepare(
      'UPDATE users SET withdrawal_balance_cents = withdrawal_balance_cents - ? WHERE id = ? AND withdrawal_balance_cents >= ?'
    )
      .bind(amountCents, user.id, amountCents)
      .run();

    if (deduct.meta.changes !== 1) {
      return c.json({ error: 'Insufficient Withdrawal Balance.' }, 400);
    }

    const withdrawalId = randomId('wd');
    const feeCents = Math.round(amountCents * (pm.fee_percent / 100));
    const netGatewayAmount = Number((((amountCents - feeCents) / 100) * gwRate).toFixed(2));
    const now = new Date().toISOString();

    await c.env.DB.prepare(
      `INSERT INTO withdrawals (id, user_id, method, destination, amount_cents, fee_cents, gateway_currency, gateway_symbol, gateway_amount, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)`
    )
      .bind(
        withdrawalId,
        user.id,
        pm.name,
        destination,
        amountCents,
        feeCents,
        gwCode,
        gwSymbol,
        netGatewayAmount,
        now
      )
      .run();

    const withdrawal = await c.env.DB.prepare('SELECT * FROM withdrawals WHERE id = ?')
      .bind(withdrawalId)
      .first();

    return c.json({ withdrawal }, 201);
  });

  app.post('/api/wallet/transfer', requireAuth, async (c) => {
    const user = c.get('authUser');
    let body: Record<string, unknown>;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON request body.' }, 400);
    }

    const amountCents = Math.round(Number(body.amount_cents));
    if (!Number.isFinite(amountCents) || amountCents < 100) {
      return c.json({ error: 'Minimum transfer amount is $1.00.' }, 400);
    }

    const deduct = await c.env.DB.prepare(
      `UPDATE users
       SET withdrawal_balance_cents = withdrawal_balance_cents - ?,
           available_balance_cents = available_balance_cents + ?
       WHERE id = ? AND withdrawal_balance_cents >= ?`
    )
      .bind(amountCents, amountCents, user.id, amountCents)
      .run();

    if (deduct.meta.changes !== 1) {
      return c.json({ error: 'Insufficient Withdrawal Balance for transfer.' }, 400);
    }

    return c.json({ ok: true });
  });

  app.get('/api/referrals', requireAuth, async (c) => {
    const user = c.get('authUser');
    const settings = await getSettingsMap(c.env.DB);
    const referred = await c.env.DB.prepare(
      `SELECT u.id, u.username, u.country, u.created_at,
        COALESCE((SELECT SUM(rc.amount_cents) FROM referral_commissions rc WHERE rc.referrer_id = ? AND rc.referred_user_id = u.id), 0) AS commission_earned_cents
       FROM users u
       WHERE u.referrer_id = ?
       ORDER BY u.created_at DESC`
    )
      .bind(user.id, user.id)
      .all();

    const totalEarned = await c.env.DB.prepare(
      'SELECT COALESCE(SUM(amount_cents), 0) AS total FROM referral_commissions WHERE referrer_id = ?'
    )
      .bind(user.id)
      .first<{ total: number }>();

    return c.json({
      referral_code: user.referral_code,
      referral_percent: Number(settings.referral_percent ?? 5),
      total_commission_cents: Number(totalEarned?.total ?? 0),
      referred_users: referred.results,
    });
  });

  app.get('/api/support', requireAuth, async (c) => {
    const user = c.get('authUser');
    const rows = await c.env.DB.prepare(
      'SELECT * FROM support_messages WHERE user_id = ? ORDER BY updated_at DESC'
    )
      .bind(user.id)
      .all();
    return c.json({ messages: rows.results });
  });

  app.post('/api/support', requireAuth, async (c) => {
    const user = c.get('authUser');
    let body: Record<string, unknown>;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON request body.' }, 400);
    }

    const subject = typeof body.subject === 'string' ? body.subject.trim() : '';
    const category = typeof body.category === 'string' ? body.category.trim() : 'General';
    const messageBody = typeof body.body === 'string' ? body.body.trim() : '';

    if (subject.length < 3 || subject.length > 120) {
      return c.json({ error: 'Subject must be between 3 and 120 characters.' }, 400);
    }
    if (messageBody.length < 10) {
      return c.json({ error: 'Message must be at least 10 characters.' }, 400);
    }

    const msgId = randomId('sup');
    const now = new Date().toISOString();

    await c.env.DB.prepare(
      `INSERT INTO support_messages (id, user_id, subject, category, body, reply_body, status, is_read, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, NULL, 'open', 1, ?, ?)`
    )
      .bind(msgId, user.id, subject, category, messageBody, now, now)
      .run();

    const created = await c.env.DB.prepare('SELECT * FROM support_messages WHERE id = ?')
      .bind(msgId)
      .first();

    return c.json({ message: created }, 201);
  });

  app.post('/api/support/:id/read', requireAuth, async (c) => {
    const user = c.get('authUser');
    const msgId = c.req.param('id');
    await c.env.DB.prepare(
      'UPDATE support_messages SET is_read = 1 WHERE id = ? AND user_id = ?'
    )
      .bind(msgId, user.id)
      .run();
    return c.json({ ok: true });
  });

  // ==================== ADMIN CONSOLE ROUTES ====================

  app.get('/api/admin/overview', requireAuth, requireAdmin, async (c) => {
    const db = c.env.DB;
    const pendingJobsRow = await db
      .prepare("SELECT COUNT(*) AS count FROM jobs WHERE status = 'pending'")
      .first<{ count: number }>();
    const activeJobsRow = await db
      .prepare("SELECT COUNT(*) AS count FROM jobs WHERE status = 'active'")
      .first<{ count: number }>();
    const activeComplaintsRow = await db
      .prepare("SELECT COUNT(*) AS count FROM support_messages WHERE status = 'open'")
      .first<{ count: number }>();
    const pendingDepositsRow = await db
      .prepare("SELECT COUNT(*) AS count FROM deposits WHERE status = 'pending'")
      .first<{ count: number }>();
    const pendingWithdrawalsRow = await db
      .prepare("SELECT COUNT(*) AS count FROM withdrawals WHERE status = 'pending'")
      .first<{ count: number }>();
    const totalUsersRow = await db
      .prepare('SELECT COUNT(*) AS count FROM users')
      .first<{ count: number }>();
    const totalEscrowRow = await db
      .prepare('SELECT COALESCE(SUM(available_balance_cents), 0) AS total FROM users')
      .first<{ total: number }>();
    const totalPayoutsRow = await db
      .prepare(
        "SELECT COALESCE(SUM(amount_cents), 0) AS total, COALESCE(SUM(fee_cents), 0) AS fees FROM withdrawals WHERE status = 'completed'"
      )
      .first<{ total: number; fees: number }>();

    const announcement = await db
      .prepare('SELECT * FROM announcements ORDER BY published_at DESC LIMIT 1')
      .first();

    return c.json({
      kpis: {
        pending_jobs: Number(pendingJobsRow?.count ?? 0),
        active_jobs: Number(activeJobsRow?.count ?? 0),
        active_complaints: Number(activeComplaintsRow?.count ?? 0),
        pending_deposits: Number(pendingDepositsRow?.count ?? 0),
        pending_withdrawals: Number(pendingWithdrawalsRow?.count ?? 0),
        total_users: Number(totalUsersRow?.count ?? 0),
        total_escrow_cents: Number(totalEscrowRow?.total ?? 0),
        total_payouts_cents: Number(totalPayoutsRow?.total ?? 0),
        total_fees_cents: Number(totalPayoutsRow?.fees ?? 0),
      },
      announcement: announcement || {
        id: 'ann_welcome',
        title: 'Platform Notice',
        body: '',
        is_active: 1,
        published_at: new Date().toISOString(),
      },
    });
  });

  app.put('/api/admin/announcement', requireAuth, requireAdmin, async (c) => {
    let body: Record<string, unknown>;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON request body.' }, 400);
    }

    const title = typeof body.title === 'string' && body.title.trim() ? body.title.trim() : 'Platform Notice';
    const message = typeof body.body === 'string' ? body.body.trim() : '';
    const isActive = body.is_active === true || body.is_active === 1 ? 1 : 0;
    const now = new Date().toISOString();

    const existing = await c.env.DB.prepare('SELECT id FROM announcements LIMIT 1').first<{ id: string }>();
    if (existing) {
      await c.env.DB.prepare(
        'UPDATE announcements SET title = ?, body = ?, is_active = ?, published_at = ? WHERE id = ?'
      )
        .bind(title, message, isActive, now, existing.id)
        .run();
    } else {
      await c.env.DB.prepare(
        'INSERT INTO announcements (id, title, body, is_active, published_at) VALUES (?, ?, ?, ?, ?)'
      )
        .bind('ann_welcome', title, message, isActive, now)
        .run();
    }

    return c.json({ ok: true });
  });

  app.get('/api/admin/users', requireAuth, requireAdmin, async (c) => {
    const q = (c.req.query('q') || '').trim().toLowerCase();
    let sql = `SELECT id, full_name, username, email, country, referral_code, available_balance_cents, withdrawal_balance_cents, role, is_suspended, is_demo, created_at
               FROM users`;
    const params: unknown[] = [];
    if (q) {
      sql += ' WHERE lower(username) LIKE ? OR lower(email) LIKE ? OR lower(full_name) LIKE ?';
      params.push(`%${q}%`, `%${q}%`, `%${q}%`);
    }
    sql += ' ORDER BY created_at DESC';
    const rows = await c.env.DB.prepare(sql).bind(...params).all();
    return c.json({ users: rows.results });
  });

  app.post('/api/admin/users', requireAuth, requireAdmin, async (c) => {
    let body: Record<string, unknown>;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON request body.' }, 400);
    }

    const fullName = typeof body.full_name === 'string' ? body.full_name.trim() : '';
    const username = typeof body.username === 'string' ? body.username.trim().toLowerCase() : '';
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const country = typeof body.country === 'string' && body.country.trim() ? body.country.trim() : 'Bangladesh';
    const role = body.role === 'admin' ? 'admin' : 'user';
    const availableCents = Math.max(0, Math.round(Number(body.available_balance_cents ?? 0)));

    if (fullName.length < 2) return c.json({ error: 'Full name is required.' }, 400);
    if (!/^[a-z0-9_]{3,24}$/.test(username)) {
      return c.json({ error: 'Username must be 3-24 lowercase letters, numbers, or underscores.' }, 400);
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return c.json({ error: 'Valid email address is required.' }, 400);
    }
    if (password.length < 8) {
      return c.json({ error: 'Password must be at least 8 characters.' }, 400);
    }

    const existing = await c.env.DB.prepare('SELECT id FROM users WHERE lower(username) = ? OR lower(email) = ?')
      .bind(username, email)
      .first();
    if (existing) {
      return c.json({ error: 'Username or email is already in use.' }, 409);
    }

    const id = randomId(role === 'admin' ? 'adm' : 'usr');
    const hash = await hashPassword(password);
    const now = new Date().toISOString();

    await c.env.DB.prepare(
      `INSERT INTO users (id, full_name, username, email, password_hash, country, referrer_id, referral_code, available_balance_cents, withdrawal_balance_cents, role, is_suspended, is_demo, created_at)
       VALUES (?, ?, ?, ?, ?, ?, NULL, ?, ?, 0, ?, 0, 0, ?)`
    )
      .bind(id, fullName, username, email, hash, country, randomCode(8), availableCents, role, now)
      .run();

    const created = await c.env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(id).first<UserRow>();
    return c.json({ user: sanitizeUser(created!) }, 201);
  });

  app.patch('/api/admin/users/:id', requireAuth, requireAdmin, async (c) => {
    const adminUser = c.get('authUser');
    const targetId = c.req.param('id');
    let body: Record<string, unknown>;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON request body.' }, 400);
    }

    const target = await c.env.DB.prepare('SELECT * FROM users WHERE id = ?')
      .bind(targetId)
      .first<UserRow>();
    if (!target) {
      return c.json({ error: 'User not found.' }, 404);
    }

    if (typeof body.full_name === 'string' && body.full_name.trim().length >= 2) {
      await c.env.DB.prepare('UPDATE users SET full_name = ? WHERE id = ?')
        .bind(body.full_name.trim().slice(0, 80), target.id)
        .run();
    }

    if (typeof body.email === 'string' && body.email.trim()) {
      const nextEmail = body.email.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextEmail)) {
        return c.json({ error: 'Please enter a valid email address.' }, 400);
      }
      const dupEmail = await c.env.DB.prepare('SELECT id FROM users WHERE lower(email) = ? AND id != ?')
        .bind(nextEmail, target.id)
        .first();
      if (dupEmail) return c.json({ error: 'Email is already in use by another account.' }, 409);
      await c.env.DB.prepare('UPDATE users SET email = ? WHERE id = ?')
        .bind(nextEmail, target.id)
        .run();
    }

    if (typeof body.country === 'string' && body.country.trim()) {
      await c.env.DB.prepare('UPDATE users SET country = ? WHERE id = ?')
        .bind(body.country.trim().slice(0, 80), target.id)
        .run();
    }

    if (typeof body.is_suspended === 'boolean') {
      if (target.id === adminUser.id && body.is_suspended) {
        return c.json({ error: 'You cannot suspend your own admin account.' }, 400);
      }
      await c.env.DB.prepare('UPDATE users SET is_suspended = ? WHERE id = ?')
        .bind(body.is_suspended ? 1 : 0, target.id)
        .run();
    }

    if (body.role === 'admin' || body.role === 'user') {
      if (target.id === adminUser.id && body.role === 'user') {
        return c.json({ error: 'You cannot demote your own active admin session.' }, 400);
      }
      await c.env.DB.prepare('UPDATE users SET role = ? WHERE id = ?')
        .bind(body.role, target.id)
        .run();
    }

    if (typeof body.adjust_available_cents === 'number' && Number.isFinite(body.adjust_available_cents)) {
      const delta = Math.round(body.adjust_available_cents);
      await c.env.DB.prepare(
        'UPDATE users SET available_balance_cents = MAX(0, available_balance_cents + ?) WHERE id = ?'
      )
        .bind(delta, target.id)
        .run();
    }

    if (typeof body.adjust_withdrawal_cents === 'number' && Number.isFinite(body.adjust_withdrawal_cents)) {
      const delta = Math.round(body.adjust_withdrawal_cents);
      await c.env.DB.prepare(
        'UPDATE users SET withdrawal_balance_cents = MAX(0, withdrawal_balance_cents + ?) WHERE id = ?'
      )
        .bind(delta, target.id)
        .run();
    }

    const updated = await c.env.DB.prepare('SELECT * FROM users WHERE id = ?')
      .bind(target.id)
      .first<UserRow>();
    return c.json({ user: sanitizeUser(updated!) });
  });

  app.patch('/api/admin/account', requireAuth, requireAdmin, async (c) => {
    const adminUser = c.get('authUser');
    let body: Record<string, unknown>;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON request body.' }, 400);
    }

    const fullName =
      typeof body.full_name === 'string' && body.full_name.trim().length >= 2
        ? body.full_name.trim().slice(0, 80)
        : adminUser.full_name;
    const username =
      typeof body.username === 'string' && body.username.trim()
        ? body.username.trim().toLowerCase()
        : adminUser.username;
    const email =
      typeof body.email === 'string' && body.email.trim()
        ? body.email.trim().toLowerCase()
        : adminUser.email;
    const currentPassword = typeof body.current_password === 'string' ? body.current_password : '';
    const newPassword = typeof body.new_password === 'string' ? body.new_password : '';

    if (!/^[a-z0-9_]{3,24}$/.test(username)) {
      return c.json({ error: 'Username must be 3-24 lowercase letters, numbers, or underscores.' }, 400);
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return c.json({ error: 'Please enter a valid administrator email address.' }, 400);
    }

    const sensitiveChange =
      username !== adminUser.username || email !== adminUser.email || newPassword.length > 0;
    if (sensitiveChange) {
      if (!currentPassword) {
        return c.json(
          { error: 'Enter your current administrator password to change username, email, or password.' },
          400
        );
      }
      const valid = await verifyPassword(currentPassword, adminUser.password_hash);
      if (!valid) {
        return c.json({ error: 'Current administrator password is incorrect.' }, 401);
      }
    }

    if (newPassword && (newPassword.length < 8 || newPassword.length > 128)) {
      return c.json({ error: 'New password must be between 8 and 128 characters.' }, 400);
    }

    if (username !== adminUser.username || email !== adminUser.email) {
      const dup = await c.env.DB.prepare(
        'SELECT id FROM users WHERE (lower(username) = ? OR lower(email) = ?) AND id != ?'
      )
        .bind(username, email, adminUser.id)
        .first();
      if (dup) {
        return c.json({ error: 'Username or email is already used by another account.' }, 409);
      }
    }

    const nextHash = newPassword ? await hashPassword(newPassword) : adminUser.password_hash;
    await c.env.DB.prepare(
      'UPDATE users SET full_name = ?, username = ?, email = ?, password_hash = ? WHERE id = ?'
    )
      .bind(fullName, username, email, nextHash, adminUser.id)
      .run();

    const updated = await c.env.DB.prepare('SELECT * FROM users WHERE id = ?')
      .bind(adminUser.id)
      .first<UserRow>();
    const secret = await getEffectiveSessionSecret(c.env.DB, c.env.SESSION_SECRET);
    const token = await signSessionToken(updated!.id, updated!.username, secret);
    setSessionCookie(c, token);

    return c.json({ user: sanitizeUser(updated!), token });
  });

  app.get('/api/admin/password-resets', requireAuth, requireAdmin, async (c) => {
    const rows = await c.env.DB.prepare(
      `SELECT r.id, r.user_id, r.requested_at, u.username, u.email, u.full_name, u.role
       FROM password_reset_requests r
       JOIN users u ON u.id = r.user_id
       ORDER BY r.requested_at DESC`
    ).all();
    return c.json({ requests: rows.results });
  });

  app.post('/api/admin/users/:id/reset-password', requireAuth, requireAdmin, async (c) => {
    const targetId = c.req.param('id');
    let body: Record<string, unknown>;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON request body.' }, 400);
    }

    const newPassword = typeof body.new_password === 'string' ? body.new_password : '';
    if (newPassword.length < 8 || newPassword.length > 128) {
      return c.json({ error: 'New password must be between 8 and 128 characters.' }, 400);
    }

    const target = await c.env.DB.prepare('SELECT id FROM users WHERE id = ?')
      .bind(targetId)
      .first<{ id: string }>();
    if (!target) {
      return c.json({ error: 'User not found.' }, 404);
    }

    const hash = await hashPassword(newPassword);
    await c.env.DB.prepare('UPDATE users SET password_hash = ? WHERE id = ?')
      .bind(hash, target.id)
      .run();
    await c.env.DB.prepare('DELETE FROM password_reset_requests WHERE user_id = ?')
      .bind(target.id)
      .run();

    return c.json({ ok: true });
  });

  app.delete('/api/admin/password-resets/:id', requireAuth, requireAdmin, async (c) => {
    const reqId = c.req.param('id');
    await c.env.DB.prepare('DELETE FROM password_reset_requests WHERE id = ?').bind(reqId).run();
    return c.json({ ok: true });
  });

  app.get('/api/admin/jobs', requireAuth, requireAdmin, async (c) => {
    const statusFilter = (c.req.query('status') || '').trim();
    let sql = `
      SELECT j.*, u.username AS employer_username,
        (SELECT COUNT(*) FROM bookings b WHERE b.job_id = j.id AND b.status = 'approved') AS approved_count
      FROM jobs j
      JOIN users u ON u.id = j.employer_id
    `;
    const params: unknown[] = [];
    if (statusFilter && statusFilter !== 'all') {
      sql += ' WHERE j.status = ?';
      params.push(statusFilter);
    }
    sql += ' ORDER BY j.created_at DESC';
    const rows = await c.env.DB.prepare(sql).bind(...params).all();
    return c.json({ jobs: rows.results });
  });

  app.post('/api/admin/jobs', requireAuth, requireAdmin, async (c) => {
    const adminUser = c.get('authUser');
    let body: Record<string, unknown>;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON request body.' }, 400);
    }

    const title = typeof body.title === 'string' ? body.title.trim() : '';
    const categoryName = typeof body.category === 'string' ? body.category.trim() : '';
    const description = typeof body.description === 'string' ? body.description.trim() : '';
    const proofInstructions =
      typeof body.proof_instructions === 'string' ? body.proof_instructions.trim() : '';
    const rawUrl = typeof body.target_url === 'string' ? body.target_url.trim() : '';
    const rewardCents = Math.round(Number(body.reward_cents));
    const totalSlots = Math.round(Number(body.total_slots));
    const timeLimitMinutes = Math.round(Number(body.time_limit_minutes || 30));
    const autoApprove = body.auto_approve === true ? 1 : 0;

    if (title.length < 4) return c.json({ error: 'Title is required.' }, 400);
    if (!categoryName) return c.json({ error: 'Category is required.' }, 400);
    if (description.length < 10) return c.json({ error: 'Instructions must be at least 10 characters.' }, 400);
    if (proofInstructions.length < 6) return c.json({ error: 'Proof instructions are required.' }, 400);
    if (!Number.isFinite(rewardCents) || rewardCents < 1) return c.json({ error: 'Valid unit price is required.' }, 400);
    if (!Number.isFinite(totalSlots) || totalSlots < 1) return c.json({ error: 'Valid quantity is required.' }, 400);

    let safeUrl: string | null = null;
    if (rawUrl) {
      const normalized = rawUrl.startsWith('http://') || rawUrl.startsWith('https://') ? rawUrl : `https://${rawUrl}`;
      safeUrl = validateHttpUrl(normalized);
      if (!safeUrl) return c.json({ error: 'Invalid Action URL.' }, 400);
    }

    const jobId = randomId('job');
    const now = new Date().toISOString();
    await c.env.DB.prepare(
      `INSERT INTO jobs (id, employer_id, title, category, description, proof_instructions, target_url, reward_cents, total_slots, remaining_slots, time_limit_minutes, auto_approve, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?)`
    )
      .bind(
        jobId,
        adminUser.id,
        title,
        categoryName,
        description,
        proofInstructions,
        safeUrl,
        rewardCents,
        totalSlots,
        totalSlots,
        timeLimitMinutes,
        autoApprove,
        now
      )
      .run();

    const created = await c.env.DB.prepare('SELECT * FROM jobs WHERE id = ?').bind(jobId).first();
    return c.json({ job: created }, 201);
  });

  app.patch('/api/admin/jobs/:id', requireAuth, requireAdmin, async (c) => {
    const jobId = c.req.param('id');
    let body: Record<string, unknown>;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON request body.' }, 400);
    }

    const allowed = ['active', 'paused', 'completed', 'rejected'];
    const nextStatus = typeof body.status === 'string' && allowed.includes(body.status) ? body.status : null;
    if (!nextStatus) return c.json({ error: 'Invalid status.' }, 400);

    const job = await c.env.DB.prepare('SELECT * FROM jobs WHERE id = ?').bind(jobId).first<JobRow>();
    if (!job) return c.json({ error: 'Job not found.' }, 404);

    const closing =
      ['pending', 'active', 'paused'].includes(job.status) &&
      (nextStatus === 'rejected' || nextStatus === 'completed');

    if (closing) {
      const upd = await c.env.DB.prepare(
        "UPDATE jobs SET status = ?, remaining_slots = 0 WHERE id = ? AND status IN ('pending', 'active', 'paused')"
      )
        .bind(nextStatus, job.id)
        .run();
      if (upd.meta.changes === 1) {
        const refund = Math.max(0, job.reward_cents) * Math.max(0, job.remaining_slots);
        if (refund > 0) {
          await c.env.DB.prepare(
            'UPDATE users SET available_balance_cents = available_balance_cents + ? WHERE id = ?'
          )
            .bind(refund, job.employer_id)
            .run();
        }
      }
      return c.json({ ok: true, status: nextStatus });
    }

    await c.env.DB.prepare('UPDATE jobs SET status = ? WHERE id = ?').bind(nextStatus, job.id).run();
    return c.json({ ok: true, status: nextStatus });
  });

  // Admin Categories CRUD
  app.get('/api/admin/categories', requireAuth, requireAdmin, async (c) => {
    const rows = await c.env.DB.prepare(
      'SELECT * FROM categories ORDER BY parent_id ASC, name ASC'
    ).all();
    return c.json({ categories: rows.results });
  });

  app.post('/api/admin/categories', requireAuth, requireAdmin, async (c) => {
    let body: Record<string, unknown>;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON request body.' }, 400);
    }

    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const parentId = typeof body.parent_id === 'string' && body.parent_id.trim() ? body.parent_id.trim() : null;
    const minPriceCents = Math.max(0, Math.round(Number(body.min_price_cents ?? 10)));
    const minSlots = Math.max(0, Math.round(Number(body.min_slots ?? 1)));
    const isActive = body.is_active === false ? 0 : 1;

    if (name.length < 2 || name.length > 60) {
      return c.json({ error: 'Category name must be 2-60 characters.' }, 400);
    }

    const existing = await c.env.DB.prepare('SELECT id FROM categories WHERE lower(name) = ?')
      .bind(name.toLowerCase())
      .first();
    if (existing) {
      return c.json({ error: 'A category with that name already exists.' }, 409);
    }

    const id = randomId('cat');
    await c.env.DB.prepare(
      `INSERT INTO categories (id, name, parent_id, min_price_cents, min_slots, is_active, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(id, name, parentId, minPriceCents, minSlots, isActive, new Date().toISOString())
      .run();

    const created = await c.env.DB.prepare('SELECT * FROM categories WHERE id = ?').bind(id).first();
    return c.json({ category: created }, 201);
  });

  app.patch('/api/admin/categories/:id', requireAuth, requireAdmin, async (c) => {
    const catId = c.req.param('id');
    let body: Record<string, unknown>;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON request body.' }, 400);
    }

    const cat = await c.env.DB.prepare('SELECT * FROM categories WHERE id = ?')
      .bind(catId)
      .first<CategoryRow>();
    if (!cat) return c.json({ error: 'Category not found.' }, 404);

    const name = typeof body.name === 'string' && body.name.trim() ? body.name.trim() : cat.name;
    const parentId =
      body.parent_id === null
        ? null
        : typeof body.parent_id === 'string'
        ? body.parent_id.trim() || null
        : cat.parent_id;
    const minPriceCents =
      typeof body.min_price_cents === 'number'
        ? Math.max(0, Math.round(body.min_price_cents))
        : cat.min_price_cents;
    const minSlots =
      typeof body.min_slots === 'number'
        ? Math.max(0, Math.round(body.min_slots))
        : cat.min_slots;
    const isActive =
      typeof body.is_active === 'boolean' ? (body.is_active ? 1 : 0) : cat.is_active;

    await c.env.DB.prepare(
      'UPDATE categories SET name = ?, parent_id = ?, min_price_cents = ?, min_slots = ?, is_active = ? WHERE id = ?'
    )
      .bind(name, parentId === cat.id ? null : parentId, minPriceCents, minSlots, isActive, cat.id)
      .run();

    if (name !== cat.name) {
      await c.env.DB.prepare('UPDATE jobs SET category = ? WHERE category = ?')
        .bind(name, cat.name)
        .run();
    }

    const updated = await c.env.DB.prepare('SELECT * FROM categories WHERE id = ?')
      .bind(cat.id)
      .first();
    return c.json({ category: updated });
  });

  app.delete('/api/admin/categories/:id', requireAuth, requireAdmin, async (c) => {
    const catId = c.req.param('id');
    await c.env.DB.prepare('DELETE FROM categories WHERE id = ?').bind(catId).run();
    return c.json({ ok: true });
  });

  // Admin Deposits & Withdrawals moderation
  app.get('/api/admin/deposits', requireAuth, requireAdmin, async (c) => {
    const status = (c.req.query('status') || 'all').trim();
    const sort = (c.req.query('sort') || 'latest').trim();
    let sql = `
      SELECT d.*, u.username, u.email
      FROM deposits d
      JOIN users u ON u.id = d.user_id
    `;
    const params: unknown[] = [];
    if (status && status !== 'all') {
      sql += ' WHERE d.status = ?';
      params.push(status);
    }
    if (sort === 'oldest') {
      sql += ' ORDER BY d.created_at ASC';
    } else if (sort === 'highest') {
      sql += ' ORDER BY d.amount_cents DESC';
    } else {
      sql += ' ORDER BY d.created_at DESC';
    }
    const rows = await c.env.DB.prepare(sql).bind(...params).all();
    return c.json({ deposits: rows.results });
  });

  app.patch('/api/admin/deposits/:id', requireAuth, requireAdmin, async (c) => {
    const depId = c.req.param('id');
    let body: Record<string, unknown>;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON request body.' }, 400);
    }

    const action = body.action === 'approve' ? 'approve' : body.action === 'reject' ? 'reject' : null;
    if (!action) return c.json({ error: 'Action must be approve or reject.' }, 400);

    const dep = await c.env.DB.prepare('SELECT * FROM deposits WHERE id = ?')
      .bind(depId)
      .first<DepositRow>();
    if (!dep || dep.status !== 'pending') {
      return c.json({ error: 'Pending deposit not found.' }, 404);
    }

    if (action === 'approve') {
      const upd = await c.env.DB.prepare(
        "UPDATE deposits SET status = 'completed' WHERE id = ? AND status = 'pending'"
      )
        .bind(dep.id)
        .run();
      if (upd.meta.changes === 1) {
        await c.env.DB.prepare(
          'UPDATE users SET available_balance_cents = available_balance_cents + ? WHERE id = ?'
        )
          .bind(dep.amount_cents, dep.user_id)
          .run();
      }
      return c.json({ ok: true, status: 'completed' });
    }

    await c.env.DB.prepare("UPDATE deposits SET status = 'rejected' WHERE id = ? AND status = 'pending'")
      .bind(dep.id)
      .run();
    return c.json({ ok: true, status: 'rejected' });
  });

  app.get('/api/admin/withdrawals', requireAuth, requireAdmin, async (c) => {
    const status = (c.req.query('status') || 'all').trim();
    let sql = `
      SELECT w.*, u.username, u.email
      FROM withdrawals w
      JOIN users u ON u.id = w.user_id
    `;
    const params: unknown[] = [];
    if (status && status !== 'all') {
      sql += ' WHERE w.status = ?';
      params.push(status);
    }
    sql += ' ORDER BY w.created_at DESC';
    const rows = await c.env.DB.prepare(sql).bind(...params).all();
    return c.json({ withdrawals: rows.results });
  });

  app.patch('/api/admin/withdrawals/:id', requireAuth, requireAdmin, async (c) => {
    const wdId = c.req.param('id');
    let body: Record<string, unknown>;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON request body.' }, 400);
    }

    const action = body.action === 'approve' ? 'approve' : body.action === 'reject' ? 'reject' : null;
    if (!action) return c.json({ error: 'Action must be approve or reject.' }, 400);

    const wd = await c.env.DB.prepare('SELECT * FROM withdrawals WHERE id = ?')
      .bind(wdId)
      .first<WithdrawalRow>();
    if (!wd || wd.status !== 'pending') {
      return c.json({ error: 'Pending withdrawal not found.' }, 404);
    }

    if (action === 'approve') {
      await c.env.DB.prepare(
        "UPDATE withdrawals SET status = 'completed' WHERE id = ? AND status = 'pending'"
      )
        .bind(wd.id)
        .run();
      return c.json({ ok: true, status: 'completed' });
    }

    const upd = await c.env.DB.prepare(
      "UPDATE withdrawals SET status = 'rejected' WHERE id = ? AND status = 'pending'"
    )
      .bind(wd.id)
      .run();
    if (upd.meta.changes === 1) {
      await c.env.DB.prepare(
        'UPDATE users SET withdrawal_balance_cents = withdrawal_balance_cents + ? WHERE id = ?'
      )
        .bind(wd.amount_cents, wd.user_id)
        .run();
    }
    return c.json({ ok: true, status: 'rejected' });
  });

  // Admin Manual Deposit & Withdrawal Methods CRUD
  app.get('/api/admin/methods', requireAuth, requireAdmin, async (c) => {
    const kind = c.req.query('kind');
    let sql = 'SELECT * FROM payment_methods';
    const params: unknown[] = [];
    if (kind === 'deposit' || kind === 'withdrawal') {
      sql += ' WHERE kind = ?';
      params.push(kind);
    }
    sql += ' ORDER BY created_at DESC';
    const rows = await c.env.DB.prepare(sql).bind(...params).all();
    return c.json({ methods: rows.results });
  });

  app.post('/api/admin/methods', requireAuth, requireAdmin, async (c) => {
    let body: Record<string, unknown>;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON request body.' }, 400);
    }

    const kind = body.kind === 'withdrawal' ? 'withdrawal' : 'deposit';
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const instructions = typeof body.instructions === 'string' ? body.instructions.trim() : '';
    const accountLabel =
      typeof body.account_label === 'string' && body.account_label.trim()
        ? body.account_label.trim()
        : kind === 'deposit'
        ? 'Transaction Reference'
        : 'Payout Account';
    const currencyCode =
      typeof body.currency_code === 'string' && body.currency_code.trim()
        ? body.currency_code.trim().toUpperCase().slice(0, 8)
        : 'USD';
    const currencySymbol =
      typeof body.currency_symbol === 'string' && body.currency_symbol.trim()
        ? body.currency_symbol.trim().slice(0, 6)
        : currencyCode === 'BDT'
        ? '৳'
        : '$';
    const exchangeRate =
      typeof body.exchange_rate === 'number' && Number.isFinite(body.exchange_rate) && body.exchange_rate > 0
        ? body.exchange_rate
        : 1;
    const minAmountCents = Math.max(100, Math.round(Number(body.min_amount_cents ?? 500)));
    const maxAmountCents = Math.max(minAmountCents, Math.round(Number(body.max_amount_cents ?? 500000)));
    const feePercent = Math.max(0, Math.min(50, Number(body.fee_percent ?? 0)));
    const isInstant = kind === 'deposit' && body.is_instant === true ? 1 : 0;
    const isActive = body.is_active === false ? 0 : 1;

    if (name.length < 2) return c.json({ error: 'Method name is required.' }, 400);
    if (instructions.length < 5) return c.json({ error: 'Instructions are required.' }, 400);

    const id = randomId('pm');
    await c.env.DB.prepare(
      `INSERT INTO payment_methods (id, kind, name, instructions, account_label, currency_code, currency_symbol, exchange_rate, min_amount_cents, max_amount_cents, fee_percent, is_instant, is_active, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        id,
        kind,
        name,
        instructions,
        accountLabel,
        currencyCode,
        currencySymbol,
        exchangeRate,
        minAmountCents,
        maxAmountCents,
        feePercent,
        isInstant,
        isActive,
        new Date().toISOString()
      )
      .run();

    const created = await c.env.DB.prepare('SELECT * FROM payment_methods WHERE id = ?')
      .bind(id)
      .first();
    return c.json({ method: created }, 201);
  });

  app.patch('/api/admin/methods/:id', requireAuth, requireAdmin, async (c) => {
    const pmId = c.req.param('id');
    let body: Record<string, unknown>;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON request body.' }, 400);
    }

    const pm = await c.env.DB.prepare('SELECT * FROM payment_methods WHERE id = ?')
      .bind(pmId)
      .first<PaymentMethodRow>();
    if (!pm) return c.json({ error: 'Payment method not found.' }, 404);

    const name = typeof body.name === 'string' && body.name.trim() ? body.name.trim() : pm.name;
    const instructions =
      typeof body.instructions === 'string' && body.instructions.trim()
        ? body.instructions.trim()
        : pm.instructions;
    const accountLabel =
      typeof body.account_label === 'string' && body.account_label.trim()
        ? body.account_label.trim()
        : pm.account_label;
    const currencyCode =
      typeof body.currency_code === 'string' && body.currency_code.trim()
        ? body.currency_code.trim().toUpperCase().slice(0, 8)
        : pm.currency_code || 'USD';
    const currencySymbol =
      typeof body.currency_symbol === 'string' && body.currency_symbol.trim()
        ? body.currency_symbol.trim().slice(0, 6)
        : pm.currency_symbol || '$';
    const exchangeRate =
      typeof body.exchange_rate === 'number' && Number.isFinite(body.exchange_rate) && body.exchange_rate > 0
        ? body.exchange_rate
        : pm.exchange_rate || 1;
    const minAmountCents =
      typeof body.min_amount_cents === 'number'
        ? Math.max(100, Math.round(body.min_amount_cents))
        : pm.min_amount_cents;
    const maxAmountCents =
      typeof body.max_amount_cents === 'number'
        ? Math.max(minAmountCents, Math.round(body.max_amount_cents))
        : pm.max_amount_cents;
    const feePercent =
      typeof body.fee_percent === 'number'
        ? Math.max(0, Math.min(50, body.fee_percent))
        : pm.fee_percent;
    const isInstant =
      typeof body.is_instant === 'boolean'
        ? pm.kind === 'deposit' && body.is_instant
          ? 1
          : 0
        : pm.is_instant;
    const isActive =
      typeof body.is_active === 'boolean' ? (body.is_active ? 1 : 0) : pm.is_active;

    await c.env.DB.prepare(
      `UPDATE payment_methods
       SET name = ?, instructions = ?, account_label = ?, currency_code = ?, currency_symbol = ?, exchange_rate = ?, min_amount_cents = ?, max_amount_cents = ?, fee_percent = ?, is_instant = ?, is_active = ?
       WHERE id = ?`
    )
      .bind(
        name,
        instructions,
        accountLabel,
        currencyCode,
        currencySymbol,
        exchangeRate,
        minAmountCents,
        maxAmountCents,
        feePercent,
        isInstant,
        isActive,
        pm.id
      )
      .run();

    const updated = await c.env.DB.prepare('SELECT * FROM payment_methods WHERE id = ?')
      .bind(pm.id)
      .first();
    return c.json({ method: updated });
  });

  app.delete('/api/admin/methods/:id', requireAuth, requireAdmin, async (c) => {
    const pmId = c.req.param('id');
    await c.env.DB.prepare('DELETE FROM payment_methods WHERE id = ?').bind(pmId).run();
    return c.json({ ok: true });
  });

  // Admin Complaints / Support Management
  app.get('/api/admin/complaints', requireAuth, requireAdmin, async (c) => {
    const status = (c.req.query('status') || 'all').trim();
    let sql = `
      SELECT s.*, u.username, u.email
      FROM support_messages s
      JOIN users u ON u.id = s.user_id
    `;
    const params: unknown[] = [];
    if (status && status !== 'all') {
      sql += ' WHERE s.status = ?';
      params.push(status);
    }
    sql += ' ORDER BY s.updated_at DESC';
    const rows = await c.env.DB.prepare(sql).bind(...params).all();
    return c.json({ complaints: rows.results });
  });

  app.post('/api/admin/complaints/:id/reply', requireAuth, requireAdmin, async (c) => {
    const msgId = c.req.param('id');
    let body: Record<string, unknown>;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON request body.' }, 400);
    }

    const replyBody = typeof body.reply_body === 'string' ? body.reply_body.trim() : '';
    const nextStatus = body.status === 'closed' ? 'closed' : 'answered';
    if (replyBody.length < 3) {
      return c.json({ error: 'Reply cannot be empty.' }, 400);
    }

    const res = await c.env.DB.prepare(
      'UPDATE support_messages SET reply_body = ?, status = ?, is_read = 0, updated_at = ? WHERE id = ?'
    )
      .bind(replyBody, nextStatus, new Date().toISOString(), msgId)
      .run();

    if (res.meta.changes !== 1) return c.json({ error: 'Ticket not found.' }, 404);
    return c.json({ ok: true });
  });

  // Admin FAQ CRUD
  app.get('/api/admin/faqs', requireAuth, requireAdmin, async (c) => {
    const rows = await c.env.DB.prepare(
      'SELECT * FROM faqs ORDER BY sort_order ASC, created_at ASC'
    ).all();
    return c.json({ faqs: rows.results });
  });

  app.post('/api/admin/faqs', requireAuth, requireAdmin, async (c) => {
    let body: Record<string, unknown>;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON request body.' }, 400);
    }

    const question = typeof body.question === 'string' ? body.question.trim() : '';
    const answer = typeof body.answer === 'string' ? body.answer.trim() : '';
    const sortOrder = Math.round(Number(body.sort_order ?? 0));
    const isActive = body.is_active === false ? 0 : 1;

    if (question.length < 5 || answer.length < 5) {
      return c.json({ error: 'Question and answer must be at least 5 characters.' }, 400);
    }

    const id = randomId('faq');
    await c.env.DB.prepare(
      `INSERT INTO faqs (id, question, answer, sort_order, is_active, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
      .bind(id, question, answer, sortOrder, isActive, new Date().toISOString())
      .run();

    const created = await c.env.DB.prepare('SELECT * FROM faqs WHERE id = ?').bind(id).first();
    return c.json({ faq: created }, 201);
  });

  app.patch('/api/admin/faqs/:id', requireAuth, requireAdmin, async (c) => {
    const faqId = c.req.param('id');
    let body: Record<string, unknown>;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON request body.' }, 400);
    }

    const existing = await c.env.DB.prepare('SELECT * FROM faqs WHERE id = ?')
      .bind(faqId)
      .first<{ id: string; question: string; answer: string; sort_order: number; is_active: number }>();
    if (!existing) return c.json({ error: 'FAQ not found.' }, 404);

    const question =
      typeof body.question === 'string' && body.question.trim() ? body.question.trim() : existing.question;
    const answer =
      typeof body.answer === 'string' && body.answer.trim() ? body.answer.trim() : existing.answer;
    const sortOrder =
      typeof body.sort_order === 'number' ? Math.round(body.sort_order) : existing.sort_order;
    const isActive =
      typeof body.is_active === 'boolean' ? (body.is_active ? 1 : 0) : existing.is_active;

    await c.env.DB.prepare(
      'UPDATE faqs SET question = ?, answer = ?, sort_order = ?, is_active = ? WHERE id = ?'
    )
      .bind(question, answer, sortOrder, isActive, existing.id)
      .run();

    const updated = await c.env.DB.prepare('SELECT * FROM faqs WHERE id = ?').bind(existing.id).first();
    return c.json({ faq: updated });
  });

  app.delete('/api/admin/faqs/:id', requireAuth, requireAdmin, async (c) => {
    const faqId = c.req.param('id');
    await c.env.DB.prepare('DELETE FROM faqs WHERE id = ?').bind(faqId).run();
    return c.json({ ok: true });
  });

  // Admin Site Branding, Logo, Banner & Settings
  app.get('/api/admin/settings', requireAuth, requireAdmin, async (c) => {
    const settings = await getSettingsMap(c.env.DB);
    return c.json({ settings });
  });

  app.put('/api/admin/settings', requireAuth, requireAdmin, async (c) => {
    let body: Record<string, unknown>;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON request body.' }, 400);
    }

    const updates: [string, string][] = [];

    if (typeof body.site_name === 'string' && body.site_name.trim()) {
      updates.push(['site_name', body.site_name.trim().slice(0, 60)]);
    }
    if (typeof body.tagline === 'string') {
      updates.push(['tagline', body.tagline.trim().slice(0, 140)]);
    }
    if (typeof body.hero_title === 'string' && body.hero_title.trim()) {
      updates.push(['hero_title', body.hero_title.trim().slice(0, 160)]);
    }
    if (typeof body.hero_subtitle === 'string') {
      updates.push(['hero_subtitle', body.hero_subtitle.trim().slice(0, 320)]);
    }
    if (body.logo_url !== undefined) {
      const check = validateSafeMediaUrl(body.logo_url);
      if (!check.valid) {
        return c.json(
          { error: 'Logo must be a valid HTTPS URL, asset path, or PNG/JPG/WebP image under 1.5MB.' },
          400
        );
      }
      updates.push(['logo_url', check.value]);
    }
    if (body.banner_url !== undefined) {
      const check = validateSafeMediaUrl(body.banner_url);
      if (!check.valid) {
        return c.json(
          { error: 'Banner must be a valid HTTPS URL, asset path, or PNG/JPG/WebP image under 1.5MB.' },
          400
        );
      }
      updates.push(['banner_url', check.value]);
    }
    if (body.referral_percent !== undefined) {
      const pct = Math.max(0, Math.min(50, Math.round(Number(body.referral_percent))));
      updates.push(['referral_percent', String(pct)]);
    }
    if (body.require_job_approval !== undefined) {
      updates.push([
        'require_job_approval',
        body.require_job_approval === true || body.require_job_approval === '1' ? '1' : '0',
      ]);
    }
    if (typeof body.default_currency === 'string' && body.default_currency.trim()) {
      updates.push(['default_currency', body.default_currency.trim().toUpperCase().slice(0, 8)]);
    }
    if (typeof body.support_email === 'string') {
      updates.push(['support_email', body.support_email.trim().slice(0, 120)]);
    }
    if (body.maintenance_mode !== undefined) {
      updates.push([
        'maintenance_mode',
        body.maintenance_mode === true || body.maintenance_mode === '1' ? '1' : '0',
      ]);
    }
    if (typeof body.maintenance_message === 'string') {
      updates.push(['maintenance_message', body.maintenance_message.trim().slice(0, 320)]);
    }

    for (const [k, v] of updates) {
      await c.env.DB.prepare(
        'INSERT INTO site_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
      )
        .bind(k, v)
        .run();
    }

    const settings = await getSettingsMap(c.env.DB);
    return c.json({ settings });
  });

  app.put('/api/admin/currencies', requireAuth, requireAdmin, async (c) => {
    let body: Record<string, unknown>;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON request body.' }, 400);
    }

    const rawList = Array.isArray(body.currencies) ? body.currencies : [];
    const normalized: { code: string; name: string; symbol: string; rate_to_usd: number; is_active: boolean }[] = [];
    const seen = new Set<string>();

    for (const item of rawList) {
      if (!item || typeof item !== 'object') continue;
      const rec = item as Record<string, unknown>;
      const code = typeof rec.code === 'string' ? rec.code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8) : '';
      const name = typeof rec.name === 'string' ? rec.name.trim().slice(0, 48) : code;
      const symbol = typeof rec.symbol === 'string' && rec.symbol.trim() ? rec.symbol.trim().slice(0, 6) : code;
      const rate = Number(rec.rate_to_usd);
      if (!code || seen.has(code) || !Number.isFinite(rate) || rate <= 0) continue;
      seen.add(code);
      normalized.push({
        code,
        name: name || code,
        symbol,
        rate_to_usd: code === 'USD' ? 1 : Number(rate.toFixed(6)),
        is_active: code === 'USD' ? true : rec.is_active !== false,
      });
    }

    if (!seen.has('USD')) {
      normalized.unshift({ code: 'USD', name: 'US Dollar', symbol: '$', rate_to_usd: 1, is_active: true });
    }

    const requestedDefault =
      typeof body.default_currency === 'string' ? body.default_currency.trim().toUpperCase() : 'USD';
    const validDefault = normalized.find((cur) => cur.code === requestedDefault && cur.is_active)
      ? requestedDefault
      : 'USD';

    await c.env.DB.prepare(
      "INSERT INTO site_settings (key, value) VALUES ('currencies_json', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
    )
      .bind(JSON.stringify(normalized))
      .run();

    await c.env.DB.prepare(
      "INSERT INTO site_settings (key, value) VALUES ('default_currency', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
    )
      .bind(validDefault)
      .run();

    const settings = await getSettingsMap(c.env.DB);
    return c.json({ settings, currencies: normalized, default_currency: validDefault });
  });

  return app;
}
