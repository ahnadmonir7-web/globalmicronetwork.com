import { createApiApp } from './src/api/app.ts';
import type { D1Database } from './src/api/db.ts';

interface AssetsFetcher {
  fetch(input: Request | string): Promise<Response>;
}

interface WorkerEnv {
  DB?: D1Database;
  ASSETS: AssetsFetcher;
  SESSION_SECRET?: string;
  ADMIN_PASSCODE?: string;
}

const api = createApiApp();

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) {
      if (!env.DB) {
        return Response.json(
          {
            error:
              'Cloudflare D1 binding "DB" is not attached yet. Attach a D1 database named "DB" in Cloudflare Workers Settings -> Bindings or redeploy with wrangler.jsonc.',
          },
          { status: 503 }
        );
      }
      return api.fetch(request, {
        DB: env.DB,
        SESSION_SECRET: env.SESSION_SECRET,
        ADMIN_PASSCODE: env.ADMIN_PASSCODE,
      });
    }
    return env.ASSETS.fetch(request);
  },
};
