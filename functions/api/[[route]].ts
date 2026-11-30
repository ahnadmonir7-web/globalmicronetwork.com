import { createApiApp } from '../../src/api/app.ts';
import type { D1Database } from '../../src/api/db.ts';

interface PagesContext {
  request: Request;
  env: {
    DB: D1Database;
    SESSION_SECRET?: string;
    ADMIN_PASSCODE?: string;
  };
}

const api = createApiApp();

export async function onRequest(context: PagesContext): Promise<Response> {
  if (!context.env.DB) {
    return Response.json(
      {
        error:
          'Cloudflare D1 binding "DB" is not attached yet. Attach a D1 database named "DB" in Cloudflare Pages Settings -> Bindings.',
      },
      { status: 503 }
    );
  }
  return api.fetch(context.request, {
    DB: context.env.DB,
    SESSION_SECRET: context.env.SESSION_SECRET,
    ADMIN_PASSCODE: context.env.ADMIN_PASSCODE,
  });
}
