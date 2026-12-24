import { createClient } from '@libsql/client/web';
import { requireAdmin, json } from '../_lib/guard';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Admin-Token',
  'Cache-Control': 'no-store, no-cache, max-age=0, must-revalidate',
};

function getTursoClient(env: any) {
  const url = (env?.TURSO_DATABASE_URL || '').trim();
  const authToken = (env?.TURSO_AUTH_TOKEN || '').trim();
  if (!url || !authToken) return null;
  return createClient({ url, authToken });
}

async function ensureAlertsTable(client: any) {
  await client.execute(`
    CREATE TABLE IF NOT EXISTS alerts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      zone TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'outage',
      severity TEXT NOT NULL DEFAULT 'warning',
      status TEXT NOT NULL DEFAULT 'active',
      description TEXT NOT NULL,
      outage_start TEXT,
      estimated_restoration TEXT,
      restoration_progress INTEGER NOT NULL DEFAULT 0,
      lat REAL,
      lng REAL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )
  `);

  try { await client.execute('ALTER TABLE alerts ADD COLUMN lat REAL'); } catch {}
  try { await client.execute('ALTER TABLE alerts ADD COLUMN lng REAL'); } catch {}
}

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function onRequestGet(context: any) {
  const { request, env } = context;
  const client = getTursoClient(env);
  if (!client) {
    return json({ success: true, alerts: [], source: 'unconfigured' }, 200, CORS_HEADERS);
  }

  try {
    await ensureAlertsTable(client);
    const url = new URL(request.url);
    const zone = url.searchParams.get('zone');
    const severity = url.searchParams.get('severity');

    let sql = 'SELECT * FROM alerts WHERE 1=1';
    const args: any[] = [];
    if (zone && zone !== 'All') {
      sql += ' AND zone = ?';
      args.push(zone);
    }
    if (severity && severity !== 'all') {
      sql += ' AND severity = ?';
      args.push(severity);
    }
    sql += ' ORDER BY id DESC LIMIT 100';

    const res = await client.execute({ sql, args });
    return json({ success: true, alerts: res.rows, source: 'turso' }, 200, CORS_HEADERS);
  } catch (err: any) {
    return json({ success: false, error: err?.message || 'Failed to load alerts' }, 500, CORS_HEADERS);
  }
}

export async function onRequestPost(context: any) {
  const { request, env } = context;
  const denied = await requireAdmin(request, env);
  if (denied) return denied;

  const client = getTursoClient(env);
  if (!client) {
    return json({ success: false, error: 'Database not configured' }, 503, CORS_HEADERS);
  }

  try {
    await ensureAlertsTable(client);
    const body = await request.json();
    const now = new Date().toISOString();
    const lat = body.lat !== undefined && body.lat !== null && body.lat !== '' ? Number(body.lat) : null;
    const lng = body.lng !== undefined && body.lng !== null && body.lng !== '' ? Number(body.lng) : null;
    const res = await client.execute({
      sql: `INSERT INTO alerts (title, zone, category, severity, status, description, outage_start, estimated_restoration, restoration_progress, lat, lng, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        String(body.title || '').trim(),
        String(body.zone || 'Downtown Core').trim(),
        String(body.category || 'outage').trim(),
        String(body.severity || 'warning').trim(),
        String(body.status || 'active').trim(),
        String(body.description || '').trim(),
        body.outage_start || now,
        body.estimated_restoration || null,
        Number(body.restoration_progress ?? 0),
        Number.isFinite(lat) ? lat : null,
        Number.isFinite(lng) ? lng : null,
        now,
        now,
      ],
    });
    return json({ success: true, id: Number(res.lastInsertRowid) }, 201, CORS_HEADERS);
  } catch (err: any) {
    return json({ success: false, error: err?.message || 'Failed to create alert' }, 500, CORS_HEADERS);
  }
}

export async function onRequestDelete(context: any) {
  const { request, env } = context;
  const denied = await requireAdmin(request, env);
  if (denied) return denied;

  const client = getTursoClient(env);
  if (!client) {
    return json({ success: false, error: 'Database not configured' }, 503, CORS_HEADERS);
  }

  try {
    await ensureAlertsTable(client);
    const url = new URL(request.url);
    const id = Number(url.searchParams.get('id'));
    if (!Number.isFinite(id) || id <= 0) {
      return json({ success: false, error: 'Valid alert id is required' }, 400, CORS_HEADERS);
    }

    await client.execute({
      sql: 'DELETE FROM alerts WHERE id = ?',
      args: [id],
    });

    return json({ success: true, deleted_id: id }, 200, CORS_HEADERS);
  } catch (err: any) {
    return json({ success: false, error: err?.message || 'Failed to delete alert' }, 500, CORS_HEADERS);
  }
}
