import { createClient } from '@libsql/client/web';
import { getR2Bucket, extractFileKey, safeDecodeKey } from './_lib/r2';

const CONTENT_TYPE_BY_EXT: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  svg: 'image/svg+xml',
  ico: 'image/x-icon',
};

export async function onRequestGet(context: any) {
  const { request, env } = context;

  try {
    if (env?.TURSO_DATABASE_URL && env?.TURSO_AUTH_TOKEN) {
      const client = createClient({
        url: env.TURSO_DATABASE_URL.trim(),
        authToken: env.TURSO_AUTH_TOKEN.trim(),
      });

      let logoUrl = '';

      try {
        const bizRes = await client.execute({
          sql: 'SELECT data FROM business_info WHERE id = ?',
          args: ['default'],
        });
        if (bizRes.rows?.[0]?.data) {
          const parsed = JSON.parse(String(bizRes.rows[0].data));
          logoUrl = (parsed?.logo || parsed?.imageSlots?.logo || '').trim();
        }
      } catch {}

      if (!logoUrl) {
        try {
          const themeRes = await client.execute({
            sql: 'SELECT image_url FROM theme_settings WHERE slot_id = ?',
            args: ['logo'],
          });
          if (themeRes.rows?.[0]?.image_url) {
            logoUrl = String(themeRes.rows[0].image_url).trim();
          }
        } catch {}
      }

      if (logoUrl) {
        const rawKey = extractFileKey(logoUrl, env);
        const bucket = getR2Bucket(env);
        if (rawKey && bucket) {
          const decodedKey = safeDecodeKey(rawKey);
          let object = await bucket.get(decodedKey);
          if (!object && rawKey !== decodedKey) {
            object = await bucket.get(rawKey);
          }
          if (object) {
            const headers = new Headers();
            object.writeHttpMetadata(headers);
            if (!headers.get('content-type')) {
              const ext = decodedKey.split('.').pop()?.toLowerCase() || '';
              headers.set('content-type', CONTENT_TYPE_BY_EXT[ext] || 'image/png');
            }
            headers.set('Cache-Control', 'public, max-age=300, stale-while-revalidate=86400');
            return new Response(object.body, { status: 200, headers });
          }
        }
      }
    }
  } catch {}

  const fallbackRes = await env.ASSETS.fetch(new URL('/huzada-logo.png', request.url));
  const headers = new Headers(fallbackRes.headers);
  headers.set('Cache-Control', 'public, max-age=300, stale-while-revalidate=86400');
  return new Response(fallbackRes.body, {
    status: fallbackRes.status,
    headers,
  });
}
