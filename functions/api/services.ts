// @ts-nocheck
import { createClient } from '@libsql/client/web';
import { deleteR2UrlsIfUnreferenced, parseImageList } from '../_lib/r2';

interface Env {
  TURSO_DATABASE_URL: string;
  TURSO_AUTH_TOKEN: string;
}

const jsonHeaders = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
  'Cache-Control': 'no-store, no-cache, max-age=0, must-revalidate',
};

const ensureServicesColumns = async (client: ReturnType<typeof createClient>) => {
  await client.execute(`
    CREATE TABLE IF NOT EXISTS services (
      id TEXT PRIMARY KEY, name TEXT, category TEXT, price INTEGER,
      currency TEXT, currency_symbol TEXT,
      duration TEXT, description TEXT, images TEXT, badge TEXT
    )
  `);

  const addCol = async (sql: string) => {
    try {
      await client.execute(sql);
    } catch (err: any) {
      const msg = String(err?.message || err || '').toLowerCase();
      if (!msg.includes('duplicate column') && !msg.includes('already exists')) {
        throw err;
      }
    }
  };

  await addCol('ALTER TABLE services ADD COLUMN currency TEXT');
  await addCol('ALTER TABLE services ADD COLUMN currency_symbol TEXT');
};

export const onRequestGet: PagesFunction<Env> = async (context) => {
  try {
    const env = context.env || {};
    if (!env.TURSO_DATABASE_URL || !env.TURSO_AUTH_TOKEN) {
      return new Response(JSON.stringify({ error: 'Turso database credentials missing in environment' }), {
        headers: jsonHeaders,
        status: 503,
      });
    }

    const client = createClient({
      url: env.TURSO_DATABASE_URL.trim(),
      authToken: env.TURSO_AUTH_TOKEN.trim(),
    });

    let result;
    try {
      result = await client.execute('SELECT * FROM services');
    } catch (err: any) {
      const msg = String(err?.message || err || '').toLowerCase();
      if (msg.includes('no such table') || msg.includes('no such column') || msg.includes('has no column')) {
        await ensureServicesColumns(client);
        result = await client.execute('SELECT * FROM services');
      } else {
        throw err;
      }
    }
    const services = (result.rows || []).map((row: any) => ({
      id: row.id,
      name: row.name,
      category: row.category,
      price: row.price,
      currency: row.currency ? String(row.currency).trim().toUpperCase() : undefined,
      currencySymbol: row.currency_symbol ? String(row.currency_symbol) : undefined,
      duration: row.duration != null ? String(row.duration) : '30 mins',
      description: row.description,
      badge: row.badge,
      images: (() => {
        try {
          return typeof row.images === 'string' ? JSON.parse(row.images || '[]') : (row.images || []);
        } catch {
          return [row.images].filter(Boolean);
        }
      })()
    }));

    return new Response(JSON.stringify(services), {
      headers: jsonHeaders,
      status: 200,
    });
  } catch (err: any) {
    console.error("GET Services Error:", err);
    return new Response(JSON.stringify({ error: err.message || 'Failed to get services' }), {
      headers: jsonHeaders,
      status: 500,
    });
  }
};

export const onRequestPost: PagesFunction<Env> = async (context) => {
  try {
    const env = context.env || {};
    if (!env.TURSO_DATABASE_URL || !env.TURSO_AUTH_TOKEN) {
      return new Response(JSON.stringify({ error: 'Turso database credentials missing in environment' }), {
        headers: jsonHeaders,
        status: 503,
      });
    }

    const client = createClient({
      url: env.TURSO_DATABASE_URL.trim(),
      authToken: env.TURSO_AUTH_TOKEN.trim(),
    });

    let body: any = {};
    try {
      body = await context.request.json();
    } catch {
      return new Response(JSON.stringify({ error: 'Invalid JSON request body' }), {
        headers: jsonHeaders,
        status: 400,
      });
    }

    const id = body.id || `SRV-${Math.floor(Math.random() * 10000)}`;
    const name = body.name || 'Untitled Service';
    const category = body.category || 'General';
    const price = Math.max(0, Number(body.price) || 0);
    const currency = typeof body.currency === 'string' && body.currency.trim() ? body.currency.trim().toUpperCase() : null;
    const currencySymbol = typeof body.currencySymbol === 'string' && body.currencySymbol.trim()
      ? body.currencySymbol.trim()
      : (typeof body.currency_symbol === 'string' && body.currency_symbol.trim() ? body.currency_symbol.trim() : null);
    const duration = String(body.duration || (body.duration_minutes ? `${body.duration_minutes} mins` : '') || '30 mins').trim();
    const description = body.description || '';
    const badge = body.badge || '';

    const rawImages = Array.isArray(body.images)
      ? body.images
      : Array.isArray(body.imageUrls)
      ? body.imageUrls
      : body.images
      ? [body.images]
      : body.image || body.image_path
      ? [body.image || body.image_path]
      : [];
    const nextImages = Array.from(
      new Set(rawImages.map((u: any) => (typeof u === 'string' ? u.trim() : '')).filter(Boolean))
    ).slice(0, 5);
    let imagesJson = '[]';
    try {
      imagesJson = JSON.stringify(nextImages);
    } catch {
      imagesJson = '[]';
    }

    let oldImages: string[] = [];
    try {
      const existingRes = await client.execute({
        sql: 'SELECT images FROM services WHERE id = ?',
        args: [id],
      });
      if (existingRes.rows && existingRes.rows.length > 0) {
        oldImages = parseImageList(existingRes.rows[0]?.images);
      }
    } catch {
      // Table may not exist yet before ensureServicesColumns creates it
    }

    const upsertService = () => client.execute({
      sql: `INSERT INTO services (id, name, category, price, currency, currency_symbol, duration, description, images, badge)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
            name=excluded.name, category=excluded.category, price=excluded.price,
            currency=excluded.currency, currency_symbol=excluded.currency_symbol,
            duration=excluded.duration, description=excluded.description, images=excluded.images, badge=excluded.badge`,
      args: [id, name, category, price, currency, currencySymbol, duration, description, imagesJson, badge]
    });

    try {
      await upsertService();
    } catch (err: any) {
      const msg = String(err?.message || err || '').toLowerCase();
      if (msg.includes('no such table') || msg.includes('no such column') || msg.includes('has no column')) {
        await ensureServicesColumns(client);
        await upsertService();
      } else {
        throw err;
      }
    }

    const nextSet = new Set(nextImages);
    const removedImages = oldImages.filter((u) => !nextSet.has(u));
    if (removedImages.length > 0) {
      await deleteR2UrlsIfUnreferenced(env, removedImages);
    }

    return new Response(JSON.stringify({ success: true, id }), {
      headers: jsonHeaders,
      status: 200,
    });
  } catch (err: any) {
    console.error("POST Services Error:", err);
    return new Response(JSON.stringify({ error: err.message || 'Failed to save service' }), {
      headers: jsonHeaders,
      status: 500,
    });
  }
};

export const onRequestDelete: PagesFunction<Env> = async (context) => {
  try {
    const env = context.env || {};
    if (!env.TURSO_DATABASE_URL || !env.TURSO_AUTH_TOKEN) {
      return new Response(JSON.stringify({ error: 'Turso database credentials missing in environment' }), {
        headers: jsonHeaders,
        status: 503,
      });
    }

    const url = new URL(context.request.url);
    let id = url.searchParams.get('id');

    if (!id) {
      try {
        const body: any = await context.request.json();
        id = body?.id;
      } catch {}
    }

    if (!id) {
      return new Response(JSON.stringify({ error: 'Missing service ID to delete' }), {
        headers: jsonHeaders,
        status: 400,
      });
    }

    const client = createClient({
      url: env.TURSO_DATABASE_URL.trim(),
      authToken: env.TURSO_AUTH_TOKEN.trim(),
    });

    let oldImages: string[] = [];
    try {
      const existingRes = await client.execute({
        sql: 'SELECT images FROM services WHERE id = ?',
        args: [id],
      });
      if (existingRes.rows && existingRes.rows.length > 0) {
        oldImages = parseImageList(existingRes.rows[0]?.images);
      }
    } catch {}

    await client.execute({
      sql: 'DELETE FROM services WHERE id = ?',
      args: [id],
    });

    if (oldImages.length > 0) {
      await deleteR2UrlsIfUnreferenced(env, oldImages);
    }

    return new Response(JSON.stringify({ success: true, id }), {
      headers: jsonHeaders,
      status: 200,
    });
  } catch (err: any) {
    console.error("DELETE Services Error:", err);
    return new Response(JSON.stringify({ error: err.message || 'Failed to delete service' }), {
      headers: jsonHeaders,
      status: 500,
    });
  }
};