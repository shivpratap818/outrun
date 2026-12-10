import { NextResponse } from 'next/server';
import { verifyToken } from './auth';
import { ConfigError, ensureSchema, sql } from './db';

export interface DbUser {
  id: string;
  name: string;
  email: string;
  auraGradient: string;
  createdAt: string;
}

export const json = (body: unknown, status = 200) => NextResponse.json(body, { status });
export const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

export function sanitizeUser(row: Record<string, unknown>): DbUser {
  return {
    id: String(row.id),
    name: String(row.name),
    email: String(row.email),
    auraGradient: String(row.aura_gradient ?? 'indigo-cyan'),
    createdAt: new Date(String(row.created_at)).toISOString(),
  };
}

/** Wraps a route: prepares the DB, maps errors to JSON responses. */
export async function handle(fn: () => Promise<NextResponse>): Promise<NextResponse> {
  try {
    await ensureSchema();
    return await fn();
  } catch (e) {
    if (e instanceof ConfigError) return fail(e.message, 503);
    console.error(e);
    const detail = e instanceof Error ? `${e.name}: ${e.message}`.slice(0, 300) : String(e).slice(0, 300);
    return NextResponse.json({ error: `Server error - ${detail}` }, { status: 500 });
  }
}

export async function requireUser(req: Request): Promise<DbUser | null> {
  const header = req.headers.get('authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  const payload = verifyToken(token);
  if (!payload) return null;
  const rows = await sql()`select id, name, email, aura_gradient, created_at from users where id = ${payload.sub}`;
  return rows[0] ? sanitizeUser(rows[0]) : null;
}
