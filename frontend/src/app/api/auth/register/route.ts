import { hashPassword, signToken } from '@/server/auth';
import { createId, sql } from '@/server/db';
import { fail, handle, json, sanitizeUser } from '@/server/http';

export const dynamic = 'force-dynamic';

export function POST(req: Request) {
  return handle(async () => {
    const body = await req.json().catch(() => ({}));
    const name = String(body.name || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');

    if (name.length < 2) return fail('Name must be at least 2 characters.', 400);
    if (!email.includes('@')) return fail('Please provide a valid email address.', 400);
    if (password.length < 6) return fail('Password must be at least 6 characters.', 400);

    const q = sql();
    const exists = await q`select 1 from users where email = ${email}`;
    if (exists.length) return fail('An account with this email already exists.', 409);

    const id = createId('usr');
    const rows = await q`
      insert into users (id, name, email, password_hash) values (${id}, ${name}, ${email}, ${hashPassword(password)})
      returning id, name, email, aura_gradient, created_at`;
    const user = sanitizeUser(rows[0]);
    return json({ token: signToken(user), user }, 201);
  });
}
