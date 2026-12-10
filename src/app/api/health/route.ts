import { databaseUrl } from '@/server/db';
import { json } from '@/server/http';

export const dynamic = 'force-dynamic';

export async function GET() {
  return json({ ok: true, service: 'aura-run', timestamp: new Date().toISOString(), db: Boolean(databaseUrl()) });
}
