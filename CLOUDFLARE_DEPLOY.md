# Deploying TaskHarbor to Cloudflare

TaskHarbor uses a Web-Standard Hono backend (`src/api/app.ts`), Web Crypto authentication, and a D1-compatible SQLite layer so both the React frontend and backend API deploy natively to Cloudflare.

## Option 1: Cloudflare Workers + Static Assets + D1 (Recommended)

1. Install Wrangler or use `npx wrangler`:
   ```bash
   npx wrangler login
   ```
2. Create a Cloudflare D1 database:
   ```bash
   npx wrangler d1 create taskharbor-db
   ```
3. Copy the returned `database_id` into `wrangler.jsonc` under `d1_databases[0].database_id`.
4. Apply the SQL schema to your D1 database:
   ```bash
   npx wrangler d1 execute taskharbor-db --remote --file=./schema.sql
   ```
5. Set a signing secret for user session tokens:
   ```bash
   npx wrangler secret put SESSION_SECRET
   ```
6. Build the frontend and deploy both frontend + backend together:
   ```bash
   npm run build
   npx wrangler deploy
   ```

## Option 2: Cloudflare Pages + Pages Functions + D1

1. Connect your repository to **Cloudflare Pages** with:
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
2. In Cloudflare Pages **Settings -> Bindings**, bind your D1 database as `DB`.
3. In **Settings -> Environment Variables**, add `SESSION_SECRET` (at least 32 random characters).
4. `functions/api/[[route]].ts` will automatically handle all `/api/*` requests on Cloudflare's edge network.
