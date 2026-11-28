import 'dotenv/config';
import crypto from 'node:crypto';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { createApiApp } from './src/api/app.ts';
import { createNodeSqliteD1 } from './src/api/node-sqlite-adapter.ts';

function resolveVpsSessionSecret(): string {
  const envSecret = process.env.SESSION_SECRET?.trim();
  if (envSecret && envSecret.length >= 16) {
    return envSecret;
  }

  const secretFile = path.resolve(process.cwd(), 'data/.session_secret');
  try {
    if (fs.existsSync(secretFile)) {
      const saved = fs.readFileSync(secretFile, 'utf8').trim();
      if (saved.length >= 32) return saved;
    }
    const dir = path.dirname(secretFile);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const generated = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(secretFile, generated, { mode: 0o600 });
    return generated;
  } catch {
    return crypto.randomBytes(32).toString('hex');
  }
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  const port = Number(process.env.PORT || 3000);
  const distDir = path.resolve(process.cwd(), 'dist');
  const distIndex = path.join(distDir, 'index.html');
  const hasVite = fs.existsSync(path.resolve(process.cwd(), 'node_modules/vite/package.json'));
  const isProd =
    process.env.NODE_ENV === 'production' ||
    process.env.npm_lifecycle_event === 'start' ||
    process.argv.includes('--prod') ||
    (fs.existsSync(distIndex) && !hasVite);

  const db = createNodeSqliteD1();
  const api = createApiApp();
  const sessionSecret = resolveVpsSessionSecret();

  if (isProd && !process.env.SESSION_SECRET) {
    console.warn(
      '[security] SESSION_SECRET not set in environment; using persistent secret in data/.session_secret.'
    );
  }

  app.use('/api', async (req, res, next) => {
    try {
      const forwardedProto = req.get('x-forwarded-proto')?.split(',')[0]?.trim();
      const protocol = forwardedProto || req.protocol || 'http';
      const host = req.get('x-forwarded-host') || req.get('host') || `localhost:${port}`;
      const url = new URL(req.originalUrl, `${protocol}://${host}`);

      const headers = new Headers();
      for (const [key, value] of Object.entries(req.headers)) {
        if (Array.isArray(value)) {
          for (const item of value) headers.append(key, item);
        } else if (typeof value === 'string') {
          headers.set(key, value);
        }
      }

      let bodyBytes: Uint8Array | undefined;
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        const chunks: Buffer[] = [];
        for await (const chunk of req) {
          chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
        }
        if (chunks.length > 0) {
          bodyBytes = new Uint8Array(Buffer.concat(chunks));
        }
      }

      const webRequest = new Request(url.toString(), {
        method: req.method,
        headers,
        body: bodyBytes as BodyInit | undefined,
      });

      const webResponse = await api.fetch(webRequest, {
        DB: db,
        SESSION_SECRET: sessionSecret,
        ADMIN_PASSCODE: process.env.ADMIN_PASSCODE,
      });

      res.status(webResponse.status);
      const setCookies =
        typeof (webResponse.headers as { getSetCookie?: () => string[] }).getSetCookie === 'function'
          ? (webResponse.headers as { getSetCookie: () => string[] }).getSetCookie()
          : [];
      webResponse.headers.forEach((value, key) => {
        const lower = key.toLowerCase();
        if (lower === 'transfer-encoding' || lower === 'set-cookie') return;
        res.setHeader(key, value);
      });
      if (setCookies.length > 0) {
        res.setHeader('Set-Cookie', setCookies);
      } else {
        const rawCookie = webResponse.headers.get('set-cookie');
        if (rawCookie) res.setHeader('Set-Cookie', rawCookie);
      }

      const arrayBuf = await webResponse.arrayBuffer();
      res.send(Buffer.from(arrayBuf));
    } catch (err) {
      next(err);
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      if (fs.existsSync(distIndex)) {
        res.sendFile(distIndex);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.use(
    (
      err: unknown,
      req: express.Request,
      res: express.Response,
      _next: express.NextFunction
    ) => {
      console.error('[server error]', err);
      if (req.originalUrl.startsWith('/api')) {
        res.status(500).json({ error: 'Internal server error.' });
        return;
      }
      res.status(500).send('Internal server error.');
    }
  );

  const server = app.listen(port, '0.0.0.0', () => {
    console.log(
      `globalmicronetwork.com server running on http://0.0.0.0:${port} (${
        isProd ? 'production' : 'development'
      })`
    );
  });

  const shutdown = (signal: string) => {
    console.log(`Received ${signal}, shutting down gracefully...`);
    server.close(() => {
      process.exit(0);
    });
    setTimeout(() => process.exit(0), 5000).unref();
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

startServer();
