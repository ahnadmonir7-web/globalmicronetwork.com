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
  return api.fetch(context.request, {
    DB: context.env.DB,
    SESSION_SECRET: context.env.SESSION_SECRET,
    ADMIN_PASSCODE: context.env.ADMIN_PASSCODE,
  });
}
