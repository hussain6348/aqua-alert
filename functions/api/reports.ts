import { createClient } from '@libsql/client/web';
import { json } from '../_lib/guard';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PATCH, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Admin-Token',
  'Cache-Control': 'no-store, no-cache, max-age=0, must-revalidate',
};

function getTursoClient(env: any) {
  const url = (env?.TURSO_DATABASE_URL || '').trim();
  const authToken = (env?.TURSO_AUTH_TOKEN || '').trim();
  if (!url || !authToken) return null;
  return createClient({ url, authToken });
}

async function ensureReportsTable(client: any) {
  await client.execute(`
    CREATE TABLE IF NOT EXISTS community_reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      zone TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'leak',
      severity TEXT NOT NULL DEFAULT 'warning',
      description TEXT NOT NULL,
      reporter_name TEXT,
      reporter_contact TEXT,
      reporter_email TEXT,
      photo_url TEXT,
      lat REAL,
      lng REAL,
      status TEXT NOT NULL DEFAULT 'open',
      claimed_by TEXT,
      claimed_contact TEXT,
      claimed_at TEXT,
      created_at TEXT NOT NULL
    )
  `);
  try { await client.execute('ALTER TABLE community_reports ADD COLUMN lat REAL'); } catch {}
  try { await client.execute('ALTER TABLE community_reports ADD COLUMN lng REAL'); } catch {}
  try { await client.execute('ALTER TABLE community_reports ADD COLUMN claimed_by TEXT'); } catch {}
  try { await client.execute('ALTER TABLE community_reports ADD COLUMN claimed_contact TEXT'); } catch {}
  try { await client.execute('ALTER TABLE community_reports ADD COLUMN claimed_at TEXT'); } catch {}
  try { await client.execute('ALTER TABLE community_reports ADD COLUMN reporter_email TEXT'); } catch {}
}

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function onRequestGet(context: any) {
  const { request, env } = context;
  const client = getTursoClient(env);
  if (!client) {
    return json({ success: true, reports: [], source: 'fallback' }, 200, CORS_HEADERS);
  }

  try {
    await ensureReportsTable(client);
    const url = new URL(request.url);
    const zone = url.searchParams.get('zone');
    const mine = url.searchParams.get('mine');
    const email = url.searchParams.get('email');
    const idsParam = url.searchParams.get('ids');

    let sql = 'SELECT * FROM community_reports WHERE 1=1';
    const args: any[] = [];
    if (zone && zone !== 'All') {
      sql += ' AND zone = ?';
      args.push(zone);
    }
    if (mine === '1') {
      if (email) {
        sql += ' AND LOWER(reporter_email) = ?';
        args.push(email.trim().toLowerCase());
      } else if (idsParam) {
        const ids = idsParam
          .split(',')
          .map((s) => Number(s.trim()))
          .filter((n) => Number.isInteger(n) && n > 0);
        if (ids.length === 0) {
          return json({ success: true, reports: [], source: 'turso' }, 200, CORS_HEADERS);
        }
        sql += ` AND id IN (${ids.map(() => '?').join(',')})`;
        args.push(...ids);
      } else {
        return json({ success: true, reports: [], source: 'turso' }, 200, CORS_HEADERS);
      }
    }
    sql += ' ORDER BY id DESC LIMIT 50';
    const res = await client.execute({ sql, args });
    return json({ success: true, reports: res.rows, source: 'turso' }, 200, CORS_HEADERS);
  } catch (err: any) {
    return json({ success: false, error: err?.message || 'Failed to load reports' }, 500, CORS_HEADERS);
  }
}

export async function onRequestPost(context: any) {
  const { request, env } = context;
  const client = getTursoClient(env);
  if (!client) {
    return json({ success: false, error: 'Database not configured' }, 503, CORS_HEADERS);
  }

  try {
    await ensureReportsTable(client);
    const body = await request.json();
    const title = String(body.title || '').trim();
    const zone = String(body.zone || '').trim();
    const description = String(body.description || '').trim();
    if (!title || !zone || !description) {
      return json({ success: false, error: 'Title, zone, and description are required' }, 400, CORS_HEADERS);
    }

    const lat = body.lat !== undefined && body.lat !== null && body.lat !== '' ? Number(body.lat) : null;
    const lng = body.lng !== undefined && body.lng !== null && body.lng !== '' ? Number(body.lng) : null;
    const now = new Date().toISOString();
    const res = await client.execute({
      sql: `INSERT INTO community_reports (title, zone, category, severity, description, reporter_name, reporter_contact, reporter_email, photo_url, lat, lng, status, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', ?)`,
      args: [
        title,
        zone,
        String(body.category || 'leak').trim(),
        String(body.severity || 'warning').trim(),
        description,
        body.reporter_name ? String(body.reporter_name).trim() : null,
        body.reporter_contact ? String(body.reporter_contact).trim() : null,
        body.reporter_email ? String(body.reporter_email).trim().toLowerCase() : null,
        body.photo_url ? String(body.photo_url).trim() : null,
        Number.isFinite(lat) ? lat : null,
        Number.isFinite(lng) ? lng : null,
        now,
      ],
    });

    return json({ success: true, id: Number(res.lastInsertRowid), created_at: now }, 201, CORS_HEADERS);
  } catch (err: any) {
    return json({ success: false, error: err?.message || 'Failed to submit report' }, 500, CORS_HEADERS);
  }
}

export async function onRequestPatch(context: any) {
  const { request, env } = context;
  const client = getTursoClient(env);
  if (!client) {
    return json({ success: false, error: 'Database not configured' }, 503, CORS_HEADERS);
  }

  try {
    await ensureReportsTable(client);
    const body = await request.json();
    const id = Number(body.id);
    if (!Number.isFinite(id) || id <= 0) {
      return json({ success: false, error: 'Valid report id is required' }, 400, CORS_HEADERS);
    }

    const action = String(body.action || 'claim').toLowerCase();
    if (action === 'release') {
      await client.execute({
        sql: `UPDATE community_reports SET status = 'open', claimed_by = NULL, claimed_contact = NULL, claimed_at = NULL WHERE id = ?`,
        args: [id],
      });
      return json({ success: true, id, status: 'open', claimed_by: null }, 200, CORS_HEADERS);
    }

    const claimedBy = String(body.claimed_by || '').trim();
    if (!claimedBy) {
      return json({ success: false, error: 'Volunteer name is required' }, 400, CORS_HEADERS);
    }
    const claimedContact = body.claimed_contact ? String(body.claimed_contact).trim() : null;
    const now = new Date().toISOString();

    await client.execute({
      sql: `UPDATE community_reports SET status = 'claimed', claimed_by = ?, claimed_contact = ?, claimed_at = ? WHERE id = ?`,
      args: [claimedBy, claimedContact, now, id],
    });

    return json({
      success: true,
      id,
      status: 'claimed',
      claimed_by: claimedBy,
      claimed_contact: claimedContact,
      claimed_at: now,
    }, 200, CORS_HEADERS);
  } catch (err: any) {
    return json({ success: false, error: err?.message || 'Failed to update report' }, 500, CORS_HEADERS);
  }
}
