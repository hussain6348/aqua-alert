import { createClient } from '@libsql/client/web';
import { requireAdmin, json } from '../../_lib/guard';
import { deleteR2UrlsIfUnreferenced } from '../../_lib/r2';

export async function onRequestOptions() {
  return new Response(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Admin-Token',
    },
  });
}

export async function onRequestPut(context: any) {
  const { request, env } = context;
  const denied = await requireAdmin(request, env);
  if (denied) return denied;

  try {
    const tursoUrl = env?.TURSO_DATABASE_URL;
    const tursoToken = env?.TURSO_AUTH_TOKEN;

    if (!tursoUrl || !tursoToken || typeof tursoUrl !== 'string' || typeof tursoToken !== 'string' || !tursoUrl.trim() || !tursoToken.trim()) {
      return json({ success: false, error: 'Database pending' }, 400);
    }

    const id = context.params?.id;
    let body: any = {};
    try {
      body = await request.json();
    } catch {
      body = {};
    }

    const { name, price, description, image_path } = body;
    const client = createClient({ url: tursoUrl.trim(), authToken: tursoToken.trim() });

    let oldImagePath: string | null = null;
    try {
      const result = await client.execute({ sql: 'SELECT image_path FROM products WHERE id = ?', args: [id] });
      oldImagePath = result.rows.length > 0 ? (result.rows[0].image_path as string) : null;
    } catch (lookupError) {
      console.error('Non-fatal product lookup error:', lookupError);
    }

    await client.execute({
      sql: 'UPDATE products SET name = ?, price = ?, description = ?, image_path = ? WHERE id = ?',
      args: [name, price, description || '', image_path, id],
    });

    if (oldImagePath && oldImagePath !== image_path) {
      await deleteR2UrlsIfUnreferenced(env, [oldImagePath]);
    }

    return json({ success: true });
  } catch (error: any) {
    return json({ error: error?.message || 'Server error' }, 500);
  }
}

export async function onRequestDelete(context: any) {
  const { request, env } = context;
  const denied = await requireAdmin(request, env);
  if (denied) return denied;

  try {
    const tursoUrl = env?.TURSO_DATABASE_URL;
    const tursoToken = env?.TURSO_AUTH_TOKEN;

    if (!tursoUrl || !tursoToken || typeof tursoUrl !== 'string' || typeof tursoToken !== 'string' || !tursoUrl.trim() || !tursoToken.trim()) {
      return json({ success: false, error: 'Database pending' }, 400);
    }

    const id = context.params?.id;
    const client = createClient({ url: tursoUrl.trim(), authToken: tursoToken.trim() });

    let oldImagePath: string | null = null;
    try {
      const result = await client.execute({ sql: 'SELECT image_path FROM products WHERE id = ?', args: [id] });
      oldImagePath = result.rows.length > 0 ? (result.rows[0].image_path as string) : null;
    } catch (lookupError) {
      console.error('Non-fatal product lookup error:', lookupError);
    }

    await client.execute({
      sql: 'DELETE FROM products WHERE id = ?',
      args: [id],
    });

    if (oldImagePath) {
      await deleteR2UrlsIfUnreferenced(env, [oldImagePath]);
    }

    return json({ success: true });
  } catch (error: any) {
    return json({ error: error?.message || 'Server error' }, 500);
  }
}
