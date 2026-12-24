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

function decodeJwtPayload(token: string): any | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const decoded = atob(padded);
    return JSON.parse(decoded);
  } catch {
    return null;
  }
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

    if (action === 'google') {
      const credential = String(body.credential || '').trim();
      if (!credential) {
        return json({ success: false, error: 'Missing Google credential' }, 400, CORS_HEADERS);
      }

      let email = '';
      let name = '';

      // Verify with Google tokeninfo when possible, fallback to JWT payload decode
      try {
        const verifyRes = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`);
        if (verifyRes.ok) {
          const info = await verifyRes.json();
          email = String(info.email || '').trim().toLowerCase();
          name = String(info.name || info.email || 'Google User').trim();
        }
      } catch {
        // ignore network error and fallback to JWT decode
      }

      if (!email) {
        const payload = decodeJwtPayload(credential);
        if (!payload?.email) {
          return json({ success: false, error: 'Invalid Google ID token' }, 401, CORS_HEADERS);
        }
        email = String(payload.email).trim().toLowerCase();
        name = String(payload.name || payload.email || 'Google User').trim();
      }

      let preferredZone: string | null = null;
      const client = getTursoClient(env);
      if (client) {
        await ensureProfilesTable(client);
        const existing = await client.execute({
          sql: 'SELECT preferred_zone FROM user_profiles WHERE email = ?',
          args: [email],
        });
        preferredZone = (existing.rows?.[0]?.preferred_zone as string) || null;

        const now = new Date().toISOString();
        await client.execute({
          sql: `INSERT INTO user_profiles (email, name, role, preferred_zone, updated_at)
                VALUES (?, ?, 'google', ?, ?)
                ON CONFLICT(email) DO UPDATE SET name = excluded.name, updated_at = excluded.updated_at`,
          args: [email, name, preferredZone, now],
        });
      }

      const session = { role: 'google', name, email, preferred_zone: preferredZone };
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
