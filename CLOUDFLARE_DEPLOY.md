# Deploying globalmicronetwork.com to Cloudflare

This app uses a Web-Standard Hono backend (`src/api/app.ts`), Web Crypto authentication, and a D1-compatible SQLite layer so both the React frontend and `/api/*` backend deploy natively to Cloudflare.

## Option 1: Cloudflare Workers Builds (Git Integration — Automatic)

1. Push this repository to GitHub/GitLab and connect it to **Cloudflare Workers & Pages** (Build command: `npm run build`, Deploy command: `npx wrangler deploy`).
2. `wrangler.jsonc` omits `database_id` so Wrangler automatically provisions and binds `globalmicronetwork-db` as `DB` on your first deployment without triggering `[code: 10021]`.
   - If you already created a D1 database manually in the Cloudflare Dashboard, either add its UUID as `"database_id": "<your-uuid>"` inside `wrangler.jsonc`, or select it in **Settings -> Bindings**.
3. In Cloudflare **Settings -> Variables and Secrets**, add:
   - `SESSION_SECRET` (at least 32 random characters, saved as a Secret).
   - Optional: `ADMIN_PASSCODE` (to enable direct admin passcode login).
4. Schema tables and initial seed data auto-initialize on the first API request (`ensureSchema` + `ensureSeeded`). You can also manually apply `schema.sql` anytime with:
   ```bash
   npx wrangler d1 execute globalmicronetwork-db --remote --file=./schema.sql
   ```

## Option 2: Manual CLI Deployment (Wrangler)

1. Log in to Cloudflare:
   ```bash
   npx wrangler login
   ```
2. Build and deploy:
   ```bash
   npm run build
   npx wrangler deploy
   ```
3. Set your production signing secret:
   ```bash
   npx wrangler secret put SESSION_SECRET
   ```

## Option 3: Cloudflare Pages + Pages Functions + D1

1. Connect your repository to **Cloudflare Pages** with:
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
2. In Cloudflare Pages **Settings -> Bindings**, bind your D1 database as `DB`.
3. In **Settings -> Environment Variables**, add `SESSION_SECRET` (at least 32 random characters).
4. `functions/api/[[route]].ts` handles all `/api/*` requests automatically.
