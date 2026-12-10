import { fail, handle, json, requireUser } from '@/server/http';
import { CELL_DEG, cellsInBounds } from '@/server/territory';

export const dynamic = 'force-dynamic';

export function GET(req: Request) {
  return handle(async () => {
    const user = await requireUser(req);
    if (!user) return fail('Unauthorized. Please sign in again.', 401);

    const sp = new URL(req.url).searchParams;
    const b = {
      minLng: Number(sp.get('minLng')),
      minLat: Number(sp.get('minLat')),
      maxLng: Number(sp.get('maxLng')),
      maxLat: Number(sp.get('maxLat')),
    };
    if (Object.values(b).some((v) => !Number.isFinite(v)) || b.minLng > b.maxLng || b.minLat > b.maxLat) {
      return fail('minLng, minLat, maxLng and maxLat are required.', 400);
    }
    if (b.maxLng - b.minLng > 0.25 || b.maxLat - b.minLat > 0.25) {
      return json({ cellSize: CELL_DEG, owners: [], cells: [], truncated: false, tooWide: true });
    }
    return json(await cellsInBounds(b, user.id));
  });
}
