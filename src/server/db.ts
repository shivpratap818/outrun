import { neon } from '@neondatabase/serverless';
import crypto from 'node:crypto';
import { hashPassword } from './auth';

export class ConfigError extends Error {}

export type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
type Sql = (strings: TemplateStringsArray, ...values: unknown[]) => Promise<Row[]>;
let client: Sql | null = null;
let ready: Promise<void> | null = null;

export function sql(): Sql {
  const url = process.env.DATABASE_URL;
  if (!url) throw new ConfigError('DATABASE_URL is not set. Add a Neon Postgres database to this project.');
  if (!client) {
    const raw = neon(url);
    client = (strings, ...values) => raw(strings, ...values) as unknown as Promise<Row[]>;
  }
  return client;
}

export function createId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
}

/** Creates tables on first use and seeds the demo runner. Safe to call on every request. */
export function ensureSchema(): Promise<void> {
  if (!ready) {
    ready = (async () => {
      const q = sql();
      await q`create table if not exists users (
        id text primary key,
        name text not null,
        email text unique not null,
        password_hash text not null,
        aura_gradient text not null default 'indigo-cyan',
        created_at timestamptz not null default now()
      )`;
      await q`create table if not exists runs (
        id text primary key,
        user_id text not null references users(id),
        title text not null,
        distance_meters integer not null,
        duration_seconds integer not null,
        avg_pace_sec_per_km integer not null default 0,
        calories integer not null default 0,
        map_style text not null default 'dark',
        aura_theme text not null default 'indigo-cyan',
        coordinates jsonb not null default '[]',
        created_at timestamptz not null default now()
      )`;
      await q`create index if not exists runs_user_idx on runs (user_id, created_at desc)`;
      await q`create table if not exists territory_cells (
        ix integer not null,
        iy integer not null,
        owner_id text not null references users(id),
        run_id text,
        claimed_at timestamptz not null default now(),
        primary key (ix, iy)
      )`;
      await q`create index if not exists territory_owner_idx on territory_cells (owner_id)`;
      await q`insert into users (id, name, email, password_hash, created_at)
        values ('usr_demo_aura', 'Aarav Sen', 'runner@shareaura.app', ${hashPassword('aura1234')}, '2026-12-01T06:30:00Z')
        on conflict do nothing`;
    })().catch((e) => {
      ready = null; // retry next request
      throw e;
    });
  }
  return ready;
}
