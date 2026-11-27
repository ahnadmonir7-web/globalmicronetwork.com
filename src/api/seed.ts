import type { D1Database } from './db.ts';
import { hashPassword } from './crypto.ts';

let seedPromise: Promise<void> | null = null;

export async function ensureSeeded(db: D1Database): Promise<void> {
  if (!seedPromise) {
    seedPromise = runSeed(db).catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  return seedPromise;
}

async function runSeed(db: D1Database): Promise<void> {
  const now = new Date().toISOString();

  // 1. Seed default site_settings if empty (and migrate default TaskHarbor name if unchanged)
  const existingSetting = await db.prepare('SELECT key FROM site_settings LIMIT 1').first();
  if (!existingSetting) {
    const defaults: [string, string][] = [
      ['site_name', 'globalmicronetwork.com'],
      ['tagline', 'Micro-Task Marketplace & Escrow Workspace'],
      ['logo_url', ''],
      ['banner_url', '/src/assets/images/auth_workspace_hero_1795761808202.jpg'],
      ['hero_title', 'Verified micro-tasks and escrow payouts in one clean ledger.'],
      [
        'hero_subtitle',
        'Book focused assignments with transparent per-task rewards, or fund escrow-backed jobs for fast verification across QA, research, and content review.',
      ],
      ['referral_percent', '5'],
      ['require_job_approval', '0'],
    ];
    for (const [k, v] of defaults) {
      await db
        .prepare('INSERT OR IGNORE INTO site_settings (key, value) VALUES (?, ?)')
        .bind(k, v)
        .run();
    }
  } else {
    await db
      .prepare(
        "UPDATE site_settings SET value = 'globalmicronetwork.com' WHERE key = 'site_name' AND value = 'TaskHarbor'"
      )
      .run();
    await db
      .prepare(
        "UPDATE announcements SET body = REPLACE(body, 'TaskHarbor', 'globalmicronetwork.com') WHERE id = 'ann_welcome' AND body LIKE '%TaskHarbor%'"
      )
      .run();
    await db
      .prepare(
        "UPDATE payment_methods SET instructions = REPLACE(instructions, 'TaskHarbor', 'globalmicronetwork.com') WHERE instructions LIKE '%TaskHarbor%'"
      )
      .run();
    await db
      .prepare(
        "UPDATE payment_methods SET instructions = REPLACE(instructions, 'settlements@taskharbor.example', 'settlements@globalmicronetwork.com') WHERE instructions LIKE '%taskharbor.example%'"
      )
      .run();
  }

  // 2. Seed categories if empty
  const existingCat = await db.prepare('SELECT id FROM categories LIMIT 1').first();
  if (!existingCat) {
    const categories = [
      { id: 'cat_qa', name: 'Testing & QA', parent_id: null, min_price_cents: 50, min_slots: 5 },
      { id: 'cat_data', name: 'Data & Research', parent_id: null, min_price_cents: 50, min_slots: 5 },
      { id: 'cat_content', name: 'Content & Review', parent_id: null, min_price_cents: 75, min_slots: 5 },
      { id: 'cat_survey', name: 'Survey & Feedback', parent_id: null, min_price_cents: 25, min_slots: 10 },
      { id: 'cat_social', name: 'Social & Community', parent_id: null, min_price_cents: 20, min_slots: 10 },
      { id: 'cat_mobile', name: 'Mobile Apps', parent_id: 'cat_qa', min_price_cents: 100, min_slots: 10 },
      { id: 'cat_custom', name: 'Custom', parent_id: null, min_price_cents: 50, min_slots: 5 },
    ];
    for (const c of categories) {
      await db
        .prepare(
          `INSERT OR IGNORE INTO categories (id, name, parent_id, min_price_cents, min_slots, is_active, created_at)
           VALUES (?, ?, ?, ?, ?, 1, ?)`
        )
        .bind(c.id, c.name, c.parent_id, c.min_price_cents, c.min_slots, now)
        .run();
    }
  }

  // 3. Seed payment_methods if empty
  const existingMethod = await db.prepare('SELECT id FROM payment_methods LIMIT 1').first();
  if (!existingMethod) {
    const methods = [
      {
        id: 'pm_dep_sandbox',
        kind: 'deposit',
        name: 'Instant Sandbox Credit',
        instructions: 'Automatically credits your Available Balance immediately for evaluation and testing.',
        account_label: 'Reference ID (optional)',
        min_amount_cents: 500,
        max_amount_cents: 500000,
        fee_percent: 0,
        is_instant: 1,
      },
      {
        id: 'pm_dep_bank',
        kind: 'deposit',
        name: 'Bank Transfer (Manual)',
        instructions: 'Send funds to globalmicronetwork.com Escrow Holdings (Account: 4092-8812-0041, SWIFT: GMNWUS33) and paste your bank wire reference below.',
        account_label: 'Bank Transfer Reference / Receipt ID',
        min_amount_cents: 1000,
        max_amount_cents: 1000000,
        fee_percent: 0,
        is_instant: 0,
      },
      {
        id: 'pm_dep_usdt',
        kind: 'deposit',
        name: 'USDT (TRC20)',
        instructions: 'Transfer USDT via TRON (TRC20) network to wallet: TX9kP7mR2vQ8nL4jW6yB3cF5hD1zA9eU2x and submit your TxHash.',
        account_label: 'TRON Transaction Hash (TxID)',
        min_amount_cents: 500,
        max_amount_cents: 1000000,
        fee_percent: 0,
        is_instant: 0,
      },
      {
        id: 'pm_dep_wise',
        kind: 'deposit',
        name: 'Wise Transfer',
        instructions: 'Send USD/EUR via Wise to settlements@globalmicronetwork.com and enter your Wise transfer number.',
        account_label: 'Wise Transfer Number',
        min_amount_cents: 1000,
        max_amount_cents: 500000,
        fee_percent: 0,
        is_instant: 0,
      },
      {
        id: 'pm_wd_paypal',
        kind: 'withdrawal',
        name: 'PayPal',
        instructions: 'Payouts are processed within 24 hours to verified PayPal email addresses.',
        account_label: 'PayPal Email Address',
        min_amount_cents: 500,
        max_amount_cents: 250000,
        fee_percent: 2,
        is_instant: 0,
      },
      {
        id: 'pm_wd_wise',
        kind: 'withdrawal',
        name: 'Wise',
        instructions: 'Direct multi-currency payout via Wise email or IBAN.',
        account_label: 'Wise Email or Account Number',
        min_amount_cents: 1000,
        max_amount_cents: 500000,
        fee_percent: 1.5,
        is_instant: 0,
      },
      {
        id: 'pm_wd_usdt',
        kind: 'withdrawal',
        name: 'USDT (TRC20)',
        instructions: 'Crypto payouts settle to valid TRC20 wallet addresses.',
        account_label: 'USDT TRC20 Wallet Address',
        min_amount_cents: 500,
        max_amount_cents: 500000,
        fee_percent: 1,
        is_instant: 0,
      },
      {
        id: 'pm_wd_bank',
        kind: 'withdrawal',
        name: 'Bank Transfer',
        instructions: 'Provide your full bank name, SWIFT/routing code, and account number.',
        account_label: 'Bank Name & Account / IBAN',
        min_amount_cents: 2000,
        max_amount_cents: 1000000,
        fee_percent: 2.5,
        is_instant: 0,
      },
    ];
    for (const m of methods) {
      await db
        .prepare(
          `INSERT OR IGNORE INTO payment_methods (id, kind, name, instructions, account_label, min_amount_cents, max_amount_cents, fee_percent, is_instant, is_active, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`
        )
        .bind(
          m.id,
          m.kind,
          m.name,
          m.instructions,
          m.account_label,
          m.min_amount_cents,
          m.max_amount_cents,
          m.fee_percent,
          m.is_instant,
          now
        )
        .run();
    }
  }

  // 4. Seed FAQs if empty
  const existingFaq = await db.prepare('SELECT id FROM faqs LIMIT 1').first();
  if (!existingFaq) {
    const faqs = [
      {
        id: 'faq_1',
        question: 'What is the difference between Available Balance and Withdrawal Balance?',
        answer:
          'Available Balance holds funds deposited for posting micro-job campaigns in escrow. Withdrawal Balance holds earnings from approved tasks and referral commissions ready to be cashed out or converted into Available Balance.',
        sort_order: 1,
      },
      {
        id: 'faq_2',
        question: 'How do task bookings and slot reservations work?',
        answer:
          'When you click Book This Task on Find Jobs, one slot is reserved for your account. Complete the steps and submit proof from the Bookings page. If you decide not to complete it, cancel the booking to release the slot back to other workers.',
        sort_order: 2,
      },
      {
        id: 'faq_3',
        question: 'When are task rewards credited?',
        answer:
          'Instant-verification tasks credit your Withdrawal Balance immediately upon proof submission. Employer-reviewed tasks credit as soon as the employer approves your submission under My Jobs.',
        sort_order: 3,
      },
      {
        id: 'faq_4',
        question: 'How do manual deposits and withdrawals work?',
        answer:
          'Manual deposits appear in the Admin approval queue and credit your Available Balance once verified. Withdrawal requests deduct immediately from your Withdrawal Balance and are settled by operations via your selected payout method.',
        sort_order: 4,
      },
      {
        id: 'faq_5',
        question: 'How does the referral program calculate bonuses?',
        answer:
          'You earn the configured referral commission percentage whenever a user who registered with your referral username or code has a task submission approved.',
        sort_order: 5,
      },
    ];
    for (const f of faqs) {
      await db
        .prepare(
          `INSERT OR IGNORE INTO faqs (id, question, answer, sort_order, is_active, created_at)
           VALUES (?, ?, ?, ?, 1, ?)`
        )
        .bind(f.id, f.question, f.answer, f.sort_order, now)
        .run();
    }
  }

  // 5. Seed initial marketplace accounts & sample data only on fresh install
  const existingUser = await db.prepare('SELECT id FROM users LIMIT 1').first();
  if (existingUser) return;

  const randomBytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(randomBytes);
  const opsSecret = Array.from(randomBytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

  const opsHash = await hashPassword(opsSecret);
  const demoHash = await hashPassword(`${opsSecret}-demo`);

  await db
    .prepare(
      `INSERT INTO users (id, full_name, username, email, password_hash, country, referrer_id, referral_code, available_balance_cents, withdrawal_balance_cents, role, is_suspended, is_demo, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'user', 0, 0, ?)`
    )
    .bind(
      'usr_harbor_ops',
      'Harbor Marketplace Ops',
      'harbor_ops',
      'ops@taskharbor.example',
      opsHash,
      'United States',
      null,
      'HARBOROPS',
      250000,
      0,
      now
    )
    .run();

  await db
    .prepare(
      `INSERT INTO users (id, full_name, username, email, password_hash, country, referrer_id, referral_code, available_balance_cents, withdrawal_balance_cents, role, is_suspended, is_demo, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'user', 0, 1, ?)`
    )
    .bind(
      'usr_demo_worker',
      'Maya Lin',
      'maya_demo',
      'maya.demo@taskharbor.example',
      demoHash,
      'Canada',
      'usr_harbor_ops',
      'MAYADEMO1',
      2500,
      1450,
      now
    )
    .run();

  const sampleJobs = [
    {
      id: 'job_qa_checkout',
      employer_id: 'usr_harbor_ops',
      title: 'Test mobile checkout responsiveness and report layout issues',
      category: 'Testing & QA',
      description:
        'Open the staging storefront page on a 375px mobile viewport, navigate from product list to cart summary, and note any clipped buttons or text overlaps.',
      proof_instructions:
        'Submit a brief 2-sentence summary of the viewport width tested and whether the checkout button remained sticky and readable.',
      target_url: 'https://example.com',
      reward_cents: 185,
      total_slots: 40,
      remaining_slots: 34,
      time_limit_minutes: 30,
      auto_approve: 1,
    },
    {
      id: 'job_data_verify',
      employer_id: 'usr_harbor_ops',
      title: 'Verify public SaaS pricing tiers for 3 cloud storage vendors',
      category: 'Data & Research',
      description:
        'Check the current monthly starter plan pricing for three listed cloud backup providers and confirm whether annual billing discounts are offered.',
      proof_instructions:
        'Provide the verified starter price per month for each vendor in bullet points.',
      target_url: 'https://example.org',
      reward_cents: 240,
      total_slots: 25,
      remaining_slots: 19,
      time_limit_minutes: 45,
      auto_approve: 1,
    },
    {
      id: 'job_content_alt',
      employer_id: 'usr_harbor_ops',
      title: 'Write concise accessibility alt-text for 5 technical diagrams',
      category: 'Content & Review',
      description:
        'Review five architectural system diagrams and write clear, screen-reader-friendly alt descriptions under 140 characters each.',
      proof_instructions:
        'Paste the 5 numbered alt-text descriptions in your submission response.',
      target_url: null,
      reward_cents: 320,
      total_slots: 20,
      remaining_slots: 14,
      time_limit_minutes: 60,
      auto_approve: 0,
    },
    {
      id: 'job_survey_dev',
      employer_id: 'usr_harbor_ops',
      title: 'Complete 4-minute developer onboarding usability feedback form',
      category: 'Survey & Feedback',
      description:
        'Evaluate a concise CLI documentation flow and answer five multiple-choice clarity questions.',
      proof_instructions:
        'Paste your completion confirmation code and one suggestion for improving the quickstart guide.',
      target_url: 'https://example.net',
      reward_cents: 150,
      total_slots: 60,
      remaining_slots: 51,
      time_limit_minutes: 20,
      auto_approve: 1,
    },
    {
      id: 'job_social_review',
      employer_id: 'usr_harbor_ops',
      title: 'Audit community release notes for broken anchor links',
      category: 'Social & Community',
      description:
        'Scan the v2.4 release notes page, verify each table-of-contents link scrolls to the correct heading, and log any dead anchors.',
      proof_instructions:
        'List any broken anchor IDs found or confirm "All 8 section anchors verified working."',
      target_url: 'https://example.com',
      reward_cents: 125,
      total_slots: 50,
      remaining_slots: 42,
      time_limit_minutes: 25,
      auto_approve: 1,
    },
  ];

  for (const job of sampleJobs) {
    await db
      .prepare(
        `INSERT INTO jobs (id, employer_id, title, category, description, proof_instructions, target_url, reward_cents, total_slots, remaining_slots, time_limit_minutes, auto_approve, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?)`
      )
      .bind(
        job.id,
        job.employer_id,
        job.title,
        job.category,
        job.description,
        job.proof_instructions,
        job.target_url,
        job.reward_cents,
        job.total_slots,
        job.remaining_slots,
        job.time_limit_minutes,
        job.auto_approve,
        now
      )
      .run();
  }

  await db
    .prepare(
      `INSERT INTO bookings (id, job_id, worker_id, status, proof_text, proof_url, review_note, booked_at, submitted_at, reviewed_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      'bkg_demo_1',
      'job_qa_checkout',
      'usr_demo_worker',
      'approved',
      'Tested on 375x812 viewport. Cart summary and sticky checkout button aligned cleanly with zero horizontal overflow.',
      'https://example.com/report/375px',
      'Clear and accurate verification.',
      now,
      now,
      now
    )
    .run();

  await db
    .prepare(
      `INSERT INTO deposits (id, user_id, method, amount_cents, reference_code, proof_note, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind('dep_demo_1', 'usr_demo_worker', 'Instant Sandbox Credit', 2500, 'SBX-904218', 'Initial workspace deposit', 'completed', now)
    .run();

  await db
    .prepare(
      `INSERT INTO deposits (id, user_id, method, amount_cents, reference_code, proof_note, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind('dep_demo_pending', 'usr_demo_worker', 'Bank Transfer (Manual)', 5000, 'WIRE-77821', 'Sent from checking account ending 4421', 'pending', now)
    .run();

  await db
    .prepare(
      `INSERT INTO withdrawals (id, user_id, method, destination, amount_cents, fee_cents, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind('wd_demo_pending', 'usr_demo_worker', 'PayPal', 'maya.lin@example.com', 500, 10, 'pending', now)
    .run();

  await db
    .prepare(
      `INSERT INTO support_messages (id, user_id, subject, category, body, reply_body, status, is_read, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      'sup_demo_1',
      'usr_demo_worker',
      'Welcome to globalmicronetwork.com Payouts',
      'Billing & Payouts',
      'How quickly do approved tasks move into my Withdrawal Balance?',
      'Once an employer approves your proof submission (or immediately on instant-verified tasks), funds credit directly to your Withdrawal Balance.',
      'answered',
      0,
      now,
      now
    )
    .run();

  await db
    .prepare(
      `INSERT INTO announcements (id, title, body, is_active, published_at)
       VALUES (?, ?, ?, 1, ?)`
    )
    .bind(
      'ann_welcome',
      'Platform Notice',
      'Welcome to globalmicronetwork.com. Verified micro-task payouts credit directly to your Withdrawal Balance, and employers can fund escrow-backed jobs with zero hidden fees.',
      now
    )
    .run();
}
