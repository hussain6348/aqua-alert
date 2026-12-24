// @ts-nocheck
import { requireAdmin } from '../_lib/guard';

const jsonHeaders = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Admin-Token',
  'Access-Control-Allow-Methods': 'GET, PATCH, OPTIONS',
  'Cache-Control': 'no-store, no-cache, max-age=0, must-revalidate',
};

export const onRequestOptions: PagesFunction = async () =>
  new Response(null, {
    status: 204,
    headers: jsonHeaders,
  });

interface Env {
  TURSO_DATABASE_URL?: string;
  TURSO_AUTH_TOKEN?: string;
}

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const denied = await requireAdmin(context.request, context.env);
  if (denied) return denied;

  const { env } = context;
  if (!env?.TURSO_DATABASE_URL || !env?.TURSO_AUTH_TOKEN) {
    return new Response(JSON.stringify({ success: true, appointments: [] }), {
      headers: jsonHeaders,
    });
  }
  try {
    const res = await fetch(`${env.TURSO_DATABASE_URL.replace('libsql://', 'https://')}/v2/pipeline`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.TURSO_AUTH_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        requests: [
          {
            type: 'execute',
            stmt: { sql: 'SELECT * FROM appointments ORDER BY created_at DESC;' },
          },
        ],
      }),
    });
    const data = (await res.json()) as any;
    const rows = data?.results?.[0]?.response?.result?.rows || [];
    const appointments = rows.map((r: any) => ({
      id: String(r[0]?.value ?? ''),
      customerName: String(r[1]?.value ?? ''),
      customerPhone: String(r[2]?.value ?? ''),
      serviceName: String(r[3]?.value ?? ''),
      date: String(r[4]?.value ?? ''),
      time: String(r[5]?.value ?? ''),
      notes: String(r[6]?.value ?? ''),
      status: String(r[7]?.value ?? 'pending'),
      createdAt: String(r[8]?.value ?? new Date().toISOString()),
    }));
    return new Response(JSON.stringify({ success: true, appointments }), {
      headers: jsonHeaders,
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ success: false, error: err.message }), {
      status: 500,
      headers: jsonHeaders,
    });
  }
};

export const onRequestPatch: PagesFunction<Env> = async (context) => {
  const denied = await requireAdmin(context.request, context.env);
  if (denied) return denied;

  const { request, env } = context;
  try {
    const { id, status } = ((await request.json()) || {}) as { id: string; status: string };
    const ALLOWED_STATUSES = ['pending', 'confirmed', 'processing', 'completed', 'cancelled'];
    const rawId = id != null ? String(id).trim() : '';
    const rawStatus = status != null ? String(status).trim() : '';
    if (!rawId || rawId.length > 64 || !ALLOWED_STATUSES.includes(rawStatus.toLowerCase())) {
      return new Response(JSON.stringify({ success: false, error: 'Invalid appointment update payload' }), {
        status: 400,
        headers: jsonHeaders,
      });
    }
    if (env?.TURSO_DATABASE_URL && env?.TURSO_AUTH_TOKEN) {
      await fetch(`${env.TURSO_DATABASE_URL.replace('libsql://', 'https://')}/v2/pipeline`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${env.TURSO_AUTH_TOKEN}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          requests: [
            {
              type: 'execute',
              stmt: {
                sql: 'UPDATE appointments SET status = ? WHERE id = ?;',
                args: [
                  { type: 'text', value: rawStatus },
                  { type: 'text', value: rawId },
                ],
              },
            },
          ],
        }),
      });
    }
    return new Response(JSON.stringify({ success: true, id: rawId, status: rawStatus }), {
      headers: jsonHeaders,
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ success: false, error: err.message }), {
      status: 500,
      headers: jsonHeaders,
    });
  }
};
