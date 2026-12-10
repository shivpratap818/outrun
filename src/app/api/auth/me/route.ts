import { fail, handle, json, requireUser } from '@/server/http';

export const dynamic = 'force-dynamic';

export function GET(req: Request) {
  return handle(async () => {
    const user = await requireUser(req);
    if (!user) return fail('Unauthorized. Please sign in again.', 401);
    return json({ user });
  });
}
