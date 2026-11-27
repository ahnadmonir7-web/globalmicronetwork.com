import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import type { D1AllResult, D1Database, D1PreparedStatement, D1RunResult } from './db.ts';

function toSqlParams(values: unknown[]): SQLInputValue[] {
  return values.map((v) => {
    if (v === undefined) return null;
    if (v === null || typeof v === 'string' || typeof v === 'number' || typeof v === 'bigint') {
      return v;
    }
    if (typeof v === 'boolean') return v ? 1 : 0;
    if (v instanceof Uint8Array) return v;
    return String(v);
  });
}

class NodeSqliteStatement implements D1PreparedStatement {
  private readonly db: DatabaseSync;
  private readonly sql: string;
  private readonly params: SQLInputValue[];

  constructor(db: DatabaseSync, sql: string, params: SQLInputValue[] = []) {
    this.db = db;
    this.sql = sql;
    this.params = params;
  }

  bind(...values: unknown[]): D1PreparedStatement {
    return new NodeSqliteStatement(this.db, this.sql, toSqlParams(values));
  }

  async first<T = Record<string, unknown>>(column?: string): Promise<T | null> {
    const stmt = this.db.prepare(this.sql);
    const row = stmt.get(...this.params) as Record<string, unknown> | undefined;
    if (!row) return null;
    if (column) {
      return (row[column] ?? null) as T | null;
    }
    return row as T;
  }

  async all<T = Record<string, unknown>>(): Promise<D1AllResult<T>> {
    const stmt = this.db.prepare(this.sql);
    const rows = stmt.all(...this.params) as T[];
    return { results: rows, success: true };
  }

  async run(): Promise<D1RunResult> {
    const stmt = this.db.prepare(this.sql);
    const info = stmt.run(...this.params);
    return {
      success: true,
      meta: {
        changes: Number(info.changes ?? 0),
        last_row_id: Number(info.lastInsertRowid ?? 0),
      },
    };
  }
}

function resolveDefaultDbPath(): string {
  const configured = process.env.DATABASE_PATH?.trim();
  if (configured) {
    return path.resolve(process.cwd(), configured);
  }
  const legacyPath = path.resolve(process.cwd(), 'data/taskharbor.db');
  if (fs.existsSync(legacyPath)) {
    return legacyPath;
  }
  return path.resolve(process.cwd(), 'data/globalmicronetwork.db');
}

export function createNodeSqliteD1(dbFilePath = resolveDefaultDbPath()): D1Database {
  const dir = path.dirname(dbFilePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const sqlite = new DatabaseSync(dbFilePath);
  sqlite.exec('PRAGMA journal_mode = WAL;');
  sqlite.exec('PRAGMA foreign_keys = ON;');

  return {
    prepare(query: string): D1PreparedStatement {
      return new NodeSqliteStatement(sqlite, query);
    },
    async exec(query: string): Promise<void> {
      sqlite.exec(query);
    },
  };
}
