/**
 * Territory engine.
 *
 * The world is a fixed grid of tiles (CELL_DEG degrees on a side, roughly 40m).
 * Every tile has at most one owner. Finishing a run:
 *   1. claims every tile the route passes through,
 *   2. if the route is a closed loop (ends near where it started) also claims the tiles
 *      inside the loop ("circle of territory"),
 *   3. takes over tiles owned by other runners (steals them).
 *
 * Storage (db.json):  db.territory = { cells: { "ix:iy": { o: userId, t: isoTime, r: runId } } }
 */

export const CELL_DEG = 0.0004; // ~44m north-south
const MAX_CELLS_PER_RUN = 6000;
const MAX_FILL_BOX_CELLS = 60000;
const LOOP_CLOSE_METERS = 80;
const MIN_LOOP_POINTS = 8;
const MAX_INTERP_SEGMENT_METERS = 400; // longer jumps are GPS gaps; do not paint across them

const cellKey = (ix, iy) => `${ix}:${iy}`;
const toCell = (lng, lat) => [Math.floor(lng / CELL_DEG), Math.floor(lat / CELL_DEG)];

function haversine(a, b) {
  const R = 6371000;
  const rad = Math.PI / 180;
  const dLat = (b[1] - a[1]) * rad;
  const dLng = (b[0] - a[0]) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a[1] * rad) * Math.cos(b[1] * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Approximate area of one tile in square metres at a given latitude. */
export function cellAreaM2(lat) {
  const h = CELL_DEG * 111320;
  const w = CELL_DEG * 111320 * Math.cos((lat * Math.PI) / 180);
  return h * w;
}

function pointInPolygon(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const yi = poly[i][1];
    const xj = poly[j][0];
    const yj = poly[j][1];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Tiles touched by the route, interpolating between GPS fixes so there are no gaps. */
export function pathCells(coords) {
  const cells = new Map();
  const add = (lng, lat) => {
    if (cells.size >= MAX_CELLS_PER_RUN) return;
    const [ix, iy] = toCell(lng, lat);
    cells.set(cellKey(ix, iy), [ix, iy]);
  };
  for (let i = 0; i < coords.length; i++) {
    const p = coords[i];
    add(p[0], p[1]);
    if (i === 0) continue;
    const prev = coords[i - 1];
    const dist = haversine(prev, p);
    if (dist > MAX_INTERP_SEGMENT_METERS) continue;
    const steps = Math.ceil((Math.max(Math.abs(p[0] - prev[0]), Math.abs(p[1] - prev[1])) / CELL_DEG) * 2);
    for (let s = 1; s < steps; s++) {
      const t = s / steps;
      add(prev[0] + (p[0] - prev[0]) * t, prev[1] + (p[1] - prev[1]) * t);
    }
  }
  return cells;
}

/** If the route is a closed loop, return tiles whose centre lies inside it. */
export function loopInteriorCells(coords) {
  if (coords.length < MIN_LOOP_POINTS) return null;
  if (haversine(coords[0], coords[coords.length - 1]) > LOOP_CLOSE_METERS) return null;

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const [x, y] of coords) {
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  const [x0, y0] = toCell(minX, minY);
  const [x1, y1] = toCell(maxX, maxY);
  if ((x1 - x0 + 1) * (y1 - y0 + 1) > MAX_FILL_BOX_CELLS) return null;

  const inside = new Map();
  for (let ix = x0; ix <= x1; ix++) {
    for (let iy = y0; iy <= y1; iy++) {
      const cx = (ix + 0.5) * CELL_DEG;
      const cy = (iy + 0.5) * CELL_DEG;
      if (pointInPolygon(cx, cy, coords)) inside.set(cellKey(ix, iy), [ix, iy]);
    }
  }
  return inside;
}

export function ensureTerritory(db) {
  if (db.territory && db.territory.cells) return;
  db.territory = { cells: {} };
  // Back-fill from existing runs, oldest first
  const runs = [...(db.runs || [])].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
  for (const run of runs) claimForRun(db, run);
}

/** Claim tiles for a run. Returns a summary of what changed. */
export function claimForRun(db, run) {
  if (!db.territory) db.territory = { cells: {} };
  const coords = (run.coordinates || []).map((p) => [Number(p[0]), Number(p[1])]);
  const summary = { claimed: 0, stolen: 0, refreshed: 0, loop: false, loopBonus: 0 };
  if (coords.length < 2) return summary;

  const route = pathCells(coords);
  const interior = loopInteriorCells(coords);
  const all = new Map(route);
  if (interior) {
    summary.loop = true;
    for (const [k, v] of interior) {
      if (!all.has(k)) {
        all.set(k, v);
        summary.loopBonus += 1;
      }
    }
  }

  const cells = db.territory.cells;
  for (const key of all.keys()) {
    const existing = cells[key];
    if (!existing) summary.claimed += 1;
    else if (existing.o === run.userId) summary.refreshed += 1;
    else summary.stolen += 1;
    cells[key] = { o: run.userId, t: run.createdAt, r: run.id };
  }
  return summary;
}

export function ownerColor(userId) {
  let h = 2166136261;
  for (let i = 0; i < userId.length; i++) h = Math.imul(h ^ userId.charCodeAt(i), 16777619);
  const hue = (h >>> 0) % 360;
  return `hsl(${hue}, 85%, 58%)`;
}

export function territoryStats(db) {
  const byUser = new Map();
  for (const [key, cell] of Object.entries(db.territory.cells)) {
    const iy = Number(key.split(':')[1]);
    const lat = (iy + 0.5) * CELL_DEG;
    const entry = byUser.get(cell.o) || { count: 0, areaM2: 0 };
    entry.count += 1;
    entry.areaM2 += cellAreaM2(lat);
    byUser.set(cell.o, entry);
  }
  return byUser;
}

export function leaderboard(db, meId) {
  const stats = territoryStats(db);
  const rows = db.users
    .map((u) => {
      const s = stats.get(u.id) || { count: 0, areaM2: 0 };
      return {
        userId: u.id,
        name: u.name,
        color: ownerColor(u.id),
        tiles: s.count,
        areaM2: Math.round(s.areaM2),
        mine: u.id === meId,
      };
    })
    .sort((a, b) => b.tiles - a.tiles)
    .map((r, i) => ({ ...r, rank: i + 1 }));
  return { leaders: rows.slice(0, 20), me: rows.find((r) => r.mine) || null, totalRunners: rows.length };
}

/** Tiles inside a lng/lat bounding box, grouped with an owner table. */
export function cellsInBounds(db, { minLng, minLat, maxLng, maxLat }, meId, limit = 8000) {
  const [x0, y0] = toCell(minLng, minLat);
  const [x1, y1] = toCell(maxLng, maxLat);
  const owners = [];
  const ownerIndex = new Map();
  const out = [];
  for (const [key, cell] of Object.entries(db.territory.cells)) {
    const [ixs, iys] = key.split(':');
    const ix = Number(ixs);
    const iy = Number(iys);
    if (ix < x0 || ix > x1 || iy < y0 || iy > y1) continue;
    let idx = ownerIndex.get(cell.o);
    if (idx === undefined) {
      const user = db.users.find((u) => u.id === cell.o);
      idx = owners.length;
      ownerIndex.set(cell.o, idx);
      owners.push({
        userId: cell.o,
        name: user ? user.name : 'Unknown',
        color: ownerColor(cell.o),
        mine: cell.o === meId,
      });
    }
    out.push([ix, iy, idx]);
    if (out.length >= limit) break;
  }
  return { cellSize: CELL_DEG, owners, cells: out, truncated: out.length >= limit };
}
