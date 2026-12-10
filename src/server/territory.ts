import { sql } from './db';

/** Must match TERRITORY_CELL_DEG in src/lib/geo.ts (~40m tiles). */
export const CELL_DEG = 0.0004;
const MAX_CELLS_PER_RUN = 6000;
const MAX_FILL_BOX_CELLS = 60000;
const LOOP_CLOSE_METERS = 80;
const MIN_LOOP_POINTS = 8;
const MAX_INTERP_SEGMENT_METERS = 400;

type Pt = [number, number];
type Cell = [number, number];

const key = (ix: number, iy: number) => `${ix}:${iy}`;
const toCell = (lng: number, lat: number): Cell => [Math.floor(lng / CELL_DEG), Math.floor(lat / CELL_DEG)];

function haversine(a: Pt, b: Pt): number {
  const R = 6371000;
  const rad = Math.PI / 180;
  const dLat = (b[1] - a[1]) * rad;
  const dLng = (b[0] - a[0]) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * rad) * Math.cos(b[1] * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

function pointInPolygon(x: number, y: number, poly: Pt[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export function pathCells(coords: Pt[]): Map<string, Cell> {
  const cells = new Map<string, Cell>();
  const add = (lng: number, lat: number) => {
    if (cells.size >= MAX_CELLS_PER_RUN) return;
    const [ix, iy] = toCell(lng, lat);
    cells.set(key(ix, iy), [ix, iy]);
  };
  for (let i = 0; i < coords.length; i++) {
    const p = coords[i];
    add(p[0], p[1]);
    if (i === 0) continue;
    const prev = coords[i - 1];
    if (haversine(prev, p) > MAX_INTERP_SEGMENT_METERS) continue;
    const steps = Math.ceil((Math.max(Math.abs(p[0] - prev[0]), Math.abs(p[1] - prev[1])) / CELL_DEG) * 2);
    for (let s = 1; s < steps; s++) {
      const t = s / steps;
      add(prev[0] + (p[0] - prev[0]) * t, prev[1] + (p[1] - prev[1]) * t);
    }
  }
  return cells;
}

export function loopInteriorCells(coords: Pt[]): Map<string, Cell> | null {
  if (coords.length < MIN_LOOP_POINTS) return null;
  if (haversine(coords[0], coords[coords.length - 1]) > LOOP_CLOSE_METERS) return null;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const [x, y] of coords) {
    minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    minY = Math.min(minY, y); maxY = Math.max(maxY, y);
  }
  const [x0, y0] = toCell(minX, minY);
  const [x1, y1] = toCell(maxX, maxY);
  if ((x1 - x0 + 1) * (y1 - y0 + 1) > MAX_FILL_BOX_CELLS) return null;
  const inside = new Map<string, Cell>();
  for (let ix = x0; ix <= x1; ix++) {
    for (let iy = y0; iy <= y1; iy++) {
      if (pointInPolygon((ix + 0.5) * CELL_DEG, (iy + 0.5) * CELL_DEG, coords)) inside.set(key(ix, iy), [ix, iy]);
    }
  }
  return inside;
}

export function ownerColor(userId: string): string {
  let h = 2166136261;
  for (let i = 0; i < userId.length; i++) h = Math.imul(h ^ userId.charCodeAt(i), 16777619);
  return `hsl(${(h >>> 0) % 360}, 85%, 58%)`;
}

export interface ClaimSummary {
  claimed: number;
  stolen: number;
  refreshed: number;
  loop: boolean;
  loopBonus: number;
}

/** Claim tiles for a saved run. Ownership changes are written to Postgres. */
export async function claimForRun(runId: string, userId: string, coordinates: Pt[]): Promise<ClaimSummary> {
  const summary: ClaimSummary = { claimed: 0, stolen: 0, refreshed: 0, loop: false, loopBonus: 0 };
  if (coordinates.length < 2) return summary;

  const all = new Map(pathCells(coordinates));
  const interior = loopInteriorCells(coordinates);
  if (interior) {
    summary.loop = true;
    for (const [k, v] of interior) {
      if (!all.has(k)) {
        all.set(k, v);
        summary.loopBonus += 1;
      }
    }
  }
  const cells = [...all.values()];
  if (cells.length === 0) return summary;
  const ixs = cells.map((c) => c[0]);
  const iys = cells.map((c) => c[1]);

  const q = sql();
  const existing = await q`
    select t.ix, t.iy, t.owner_id from territory_cells t
    join unnest(${ixs}::int[], ${iys}::int[]) as u(ix, iy) on u.ix = t.ix and u.iy = t.iy`;
  const owners = new Map<string, string>();
  for (const r of existing) owners.set(key(Number(r.ix), Number(r.iy)), String(r.owner_id));
  for (const k of all.keys()) {
    const o = owners.get(k);
    if (!o) summary.claimed += 1;
    else if (o === userId) summary.refreshed += 1;
    else summary.stolen += 1;
  }

  await q`
    insert into territory_cells (ix, iy, owner_id, run_id, claimed_at)
    select u.ix, u.iy, ${userId}, ${runId}, now() from unnest(${ixs}::int[], ${iys}::int[]) as u(ix, iy)
    on conflict (ix, iy) do update set owner_id = excluded.owner_id, run_id = excluded.run_id, claimed_at = excluded.claimed_at`;
  return summary;
}

const AREA_SQL_FACTOR = (CELL_DEG * 111320) ** 2;

export async function userTotals(userId: string): Promise<{ tiles: number; areaM2: number }> {
  const rows = await sql()`
    select count(*)::int as tiles,
           coalesce(sum(${AREA_SQL_FACTOR}::float8 * cos(radians((iy + 0.5) * ${CELL_DEG}::float8))), 0)::float8 as area
    from territory_cells where owner_id = ${userId}`;
  return { tiles: Number(rows[0].tiles), areaM2: Math.round(Number(rows[0].area)) };
}

export async function leaderboard(meId: string) {
  const rows = await sql()`
    select u.id, u.name, count(t.ix)::int as tiles,
           coalesce(sum(${AREA_SQL_FACTOR}::float8 * cos(radians((t.iy + 0.5) * ${CELL_DEG}::float8))), 0)::float8 as area
    from users u left join territory_cells t on t.owner_id = u.id
    group by u.id, u.name
    order by tiles desc, u.name asc`;
  const ranked = rows.map((r, i) => ({
    userId: String(r.id),
    name: String(r.name),
    color: ownerColor(String(r.id)),
    tiles: Number(r.tiles),
    areaM2: Math.round(Number(r.area)),
    mine: String(r.id) === meId,
    rank: i + 1,
  }));
  return { leaders: ranked.slice(0, 20), me: ranked.find((r) => r.mine) ?? null, totalRunners: ranked.length };
}

export async function cellsInBounds(
  b: { minLng: number; minLat: number; maxLng: number; maxLat: number },
  meId: string,
  limit = 8000
) {
  const [x0, y0] = toCell(b.minLng, b.minLat);
  const [x1, y1] = toCell(b.maxLng, b.maxLat);
  const rows = await sql()`
    select ix, iy, owner_id from territory_cells
    where ix between ${x0} and ${x1} and iy between ${y0} and ${y1} limit ${limit}`;
  const ids = [...new Set(rows.map((r) => String(r.owner_id)))];
  const users = ids.length ? await sql()`select id, name from users where id = any(${ids}::text[])` : [];
  const names = new Map(users.map((u) => [String(u.id), String(u.name)]));
  const owners = ids.map((id) => ({ userId: id, name: names.get(id) ?? 'Unknown', color: ownerColor(id), mine: id === meId }));
  const index = new Map(ids.map((id, i) => [id, i]));
  return {
    cellSize: CELL_DEG,
    owners,
    cells: rows.map((r) => [Number(r.ix), Number(r.iy), index.get(String(r.owner_id)) as number]),
    truncated: rows.length >= limit,
  };
}
