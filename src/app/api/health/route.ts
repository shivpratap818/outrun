import { databaseUrl } from '@/server/db';
import { json } from '@/server/http';

export const dynamic = 'force-dynamic';

export async function GET() {
  // Names only, never values: helps diagnose which variables the deployment can see.
  const dbEnvNames = Object.keys(process.env).filter((k) => /(DATABASE|POSTGRES|NEON|^PG)/i.test(k));
  return json({
    ok: true,
    service: 'aura-run',
    timestamp: new Date().toISOString(),
    db: Boolean(databaseUrl()),
    authSecret: Boolean(process.env.AUTH_SECRET),
    vercelEnv: process.env.VERCEL_ENV ?? null,
    commit: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? null,
    dbEnvNames,
  });
}
