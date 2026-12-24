import { createClient } from '@libsql/client/web';
import { json } from '../_lib/guard';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Cache-Control': 'no-store, no-cache, max-age=0, must-revalidate',
};

function getTursoClient(env: any) {
  const url = (env?.TURSO_DATABASE_URL || '').trim();
  const authToken = (env?.TURSO_AUTH_TOKEN || '').trim();
  if (!url || !authToken) return null;
  return createClient({ url, authToken });
}

async function ensureProfilesTable(client: any) {
  await client.execute(`
    CREATE TABLE IF NOT EXISTS user_profiles (
      email TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'google',
      preferred_zone TEXT,
      updated_at TEXT NOT NULL
    )
  `);
}

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function onRequestGet(context: any) {
  const { request, env } = context;
  const url = new URL(request.url);
  const email = (url.searchParams.get('email') || '').trim().toLowerCase();

  if (!email) {
    return json({ success: true, profile: null }, 200, CORS_HEADERS);
  }

  const client = getTursoClient(env);
  if (!client) {
    return json({ success: true, profile: null }, 200, CORS_HEADERS);
  }

  try {
    await ensureProfilesTable(client);
    const res = await client.execute({
      sql: 'SELECT email, name, role, preferred_zone, updated_at FROM user_profiles WHERE email = ?',
      args: [email],
    });
    const profile = res.rows?.[0] || null;
    return json({ success: true, profile }, 200, CORS_HEADERS);
  } catch (err: any) {
    return json({ success: false, error: err?.message || 'Failed to load profile' }, 500, CORS_HEADERS);
  }
}

export async function onRequestPost(context: any) {
  const { request, env } = context;
  try {
    const body = await request.json();
    const action = String(body.action || '').toLowerCase();

    if (action === 'logout') {
      return json({ success: true }, 200, {
        ...CORS_HEADERS,
        'Set-Cookie': 'aqua_session=; Path=/; Max-Age=0; SameSite=Lax',
      });
    }

    if (action === 'guest') {
      const session = { role: 'guest', name: 'Guest', email: null, preferred_zone: null };
      return json({ success: true, session }, 200, CORS_HEADERS);
    }

    if (action === 'zone') {
      const email = String(body.email || '').trim().toLowerCase();
      const zone = body.preferred_zone ? String(body.preferred_zone).trim() : null;
      if (!email) {
        return json({ success: true, preferred_zone: zone }, 200, CORS_HEADERS);
      }
      const client = getTursoClient(env);
      if (client) {
        await ensureProfilesTable(client);
        const now = new Date().toISOString();
        await client.execute({
          sql: `UPDATE user_profiles SET preferred_zone = ?, updated_at = ? WHERE email = ?`,
          args: [zone, now, email],
        });
      }
      return json({ success: true, preferred_zone: zone }, 200, CORS_HEADERS);
    }

    return json({ success: false, error: 'Unknown action' }, 400, CORS_HEADERS);
  } catch (err: any) {
    return json({ success: false, error: err?.message || 'Session error' }, 500, CORS_HEADERS);
  }
}
