import { createId, sql } from '@/server/db';
import { fail, handle, json, requireUser } from '@/server/http';
import { claimForRun, userTotals } from '@/server/territory';

export const dynamic = 'force-dynamic';

function mapRun(r: Record<string, unknown>) {
  return {
    id: String(r.id),
    userId: String(r.user_id),
    title: String(r.title),
    distanceMeters: Number(r.distance_meters),
    durationSeconds: Number(r.duration_seconds),
    avgPaceSecPerKm: Number(r.avg_pace_sec_per_km),
    calories: Number(r.calories),
    mapStyle: String(r.map_style),
    auraTheme: String(r.aura_theme),
    coordinates: r.coordinates as [number, number][],
    createdAt: new Date(String(r.created_at)).toISOString(),
  };
}

export function GET(req: Request) {
  return handle(async () => {
    const user = await requireUser(req);
    if (!user) return fail('Unauthorized. Please sign in again.', 401);
    const rows = await sql()`select * from runs where user_id = ${user.id} order by created_at desc limit 200`;
    return json({ runs: rows.map(mapRun) });
  });
}

export function POST(req: Request) {
  return handle(async () => {
    const user = await requireUser(req);
    if (!user) return fail('Unauthorized. Please sign in again.', 401);

    const b = await req.json().catch(() => ({}));
    const duration = Number(b.durationSeconds);
    const distance = Number(b.distanceMeters);
    if (!Number.isFinite(duration) || duration <= 0) return fail('Run duration must be greater than zero.', 400);
    if (!Number.isFinite(distance) || distance < 0) return fail('Run distance must be non-negative.', 400);

    const coordinates: [number, number][] = Array.isArray(b.coordinates)
      ? b.coordinates
          .filter((p: unknown) => Array.isArray(p) && p.length >= 2 && Number.isFinite(Number(p[0])) && Number.isFinite(Number(p[1])))
          .slice(0, 20000)
          .map((p: number[]) => [Number(p[0]), Number(p[1])] as [number, number])
      : [];

    const num = (v: unknown) => (Number.isFinite(Number(v)) ? Math.round(Number(v)) : 0);
    const id = createId('run');
    const rows = await sql()`
      insert into runs (id, user_id, title, distance_meters, duration_seconds, avg_pace_sec_per_km, calories, map_style, aura_theme, coordinates)
      values (${id}, ${user.id}, ${String(b.title || 'Aura Run Session').trim().slice(0, 80)}, ${Math.round(distance)},
              ${Math.round(duration)}, ${num(b.avgPaceSecPerKm)}, ${num(b.calories)}, ${String(b.mapStyle || 'dark')},
              ${String(b.auraTheme || 'indigo-cyan')}, ${JSON.stringify(coordinates)}::jsonb)
      returning *`;

    const summary = await claimForRun(id, user.id, coordinates);
    const totals = await userTotals(user.id);
    return json({ run: mapRun(rows[0]), territory: { ...summary, totalTiles: totals.tiles, totalAreaM2: totals.areaM2 } }, 201);
  });
}
