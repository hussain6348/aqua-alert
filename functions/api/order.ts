import { createClient } from '@libsql/client/web';

export const onRequestPost = async (context: any) => {
  const jsonHeaders = {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
  };

  try {
    const { request, env } = context;
    let body: any = {};
    try {
      body = await request.json();
    } catch {
      body = {};
    }
    const randomSuffix =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID().slice(0, 6).toUpperCase()
        : Math.random().toString(36).substring(2, 8).toUpperCase();
    const rawId = body?.orderId ? String(body.orderId).replace(/[^a-zA-Z0-9_-]/g, '').substring(0, 50) : '';
    const orderId = rawId || `ORD-${Date.now()}-${randomSuffix}`;
    
    const tursoUrl = env?.TURSO_DATABASE_URL;
    const tursoToken = env?.TURSO_AUTH_TOKEN;

    if (
      tursoUrl &&
      tursoToken &&
      typeof tursoUrl === 'string' &&
      typeof tursoToken === 'string' &&
      tursoUrl.trim() !== '' &&
      tursoToken.trim() !== ''
    ) {
      const cleanUrl = tursoUrl.trim();
      if (
        cleanUrl.startsWith('libsql://') ||
        cleanUrl.startsWith('https://') ||
        cleanUrl.startsWith('http://') ||
        cleanUrl.startsWith('wss://')
      ) {
        try {
          const db = createClient({ url: cleanUrl, authToken: tursoToken.trim() });
          const insertOrder = () => db.execute({
            sql: `INSERT INTO orders (id, customer_name, customer_phone, customer_address, items, total, status) VALUES (?, ?, ?, ?, ?, ?, ?)`,
            args: [
              orderId,
              body.customerName || '',
              body.customerPhone || '',
              body.customerAddress || '',
              JSON.stringify(body.items || []),
              body.total || 0,
              'pending',
            ],
          });

          try {
            await insertOrder();
          } catch (insertErr: any) {
            const errMsg = String(insertErr?.message || '').toLowerCase();
            if (errMsg.includes('unique constraint') || errMsg.includes('primary key')) {
              return new Response(
                JSON.stringify({ success: false, error: 'Order ID already exists', code: 'ORDER_CONFLICT' }),
                { status: 409, headers: jsonHeaders }
              );
            }
            await db.execute(`
              CREATE TABLE IF NOT EXISTS orders (
                id TEXT PRIMARY KEY,
                customer_name TEXT,
                customer_phone TEXT,
                customer_address TEXT,
                items TEXT,
                total REAL,
                status TEXT DEFAULT 'pending',
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
              )
            `);
            try {
              await insertOrder();
            } catch (retryErr: any) {
              const retryMsg = String(retryErr?.message || '').toLowerCase();
              if (retryMsg.includes('unique constraint') || retryMsg.includes('primary key')) {
                return new Response(
                  JSON.stringify({ success: false, error: 'Order ID already exists', code: 'ORDER_CONFLICT' }),
                  { status: 409, headers: jsonHeaders }
                );
              }
              throw retryErr;
            }
          }
        } catch (e) {
          console.error('Error inserting order:', e);
        }
      }
    }
    
    return new Response(JSON.stringify({ success: true, orderId }), {
      status: 200,
      headers: jsonHeaders,
    });
  } catch (err: any) {
    return new Response(
      JSON.stringify({ success: false, error: err?.message || 'Server error' }),
      { status: 500, headers: jsonHeaders }
    );
  }
};
