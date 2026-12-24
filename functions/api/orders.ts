// @ts-nocheck
import { createClient } from "@libsql/client/web";
import { requireAdmin } from "../_lib/guard";

const jsonHeaders = {
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Admin-Token",
  "Access-Control-Allow-Methods": "GET, PATCH, OPTIONS",
  "Cache-Control": "no-store, no-cache, max-age=0, must-revalidate",
};

export async function onRequestOptions() {
  return new Response(null, {
    status: 204,
    headers: jsonHeaders,
  });
}

async function ensureOrdersTable(db: any) {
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
}

export async function onRequestGet(context: any) {
  const denied = await requireAdmin(context.request, context.env);
  if (denied) return denied;

  try {
    const env = context.env || {};
    const tursoUrl = (env.TURSO_DATABASE_URL || "").trim();
    const tursoToken = (env.TURSO_AUTH_TOKEN || "").trim();

    if (!tursoUrl || !tursoToken) {
      return new Response(JSON.stringify({ success: true, orders: [] }), {
        headers: jsonHeaders,
        status: 200,
      });
    }

    const url = new URL(context.request.url);
    const page = Math.max(1, parseInt(url.searchParams.get("page") || "1", 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(url.searchParams.get("limit") || "50", 10) || 50));
    const offset = Math.max(0, (page - 1) * limit);

    const client = createClient({
      url: tursoUrl,
      authToken: tursoToken,
    });

    const runQuery = () =>
      client.execute({
        sql: "SELECT id, customer_name, customer_phone, customer_address, items, total, status, created_at FROM orders ORDER BY rowid DESC LIMIT ? OFFSET ?",
        args: [limit, offset],
      });

    let result;
    try {
      result = await runQuery();
    } catch (dbErr: any) {
      const errMsg = String(dbErr?.message || "").toLowerCase();
      if (errMsg.includes("no such table") || errMsg.includes("no such column")) {
        await ensureOrdersTable(client);
        result = await runQuery();
      } else {
        throw dbErr;
      }
    }

    const orders = (result?.rows || []).map((row: any) => {
      let parsedItems = [];
      try {
        parsedItems = typeof row.items === "string" ? JSON.parse(row.items) : (row.items || []);
      } catch {
        parsedItems = [];
      }
      return {
        id: row.id != null ? String(row.id) : "",
        customerName: row.customer_name || "",
        customerPhone: row.customer_phone || "",
        customerAddress: row.customer_address || "",
        items: parsedItems,
        total: Number(row.total) || 0,
        status: row.status || "pending",
        createdAt: row.created_at || new Date().toISOString(),
      };
    });

    return new Response(JSON.stringify({ success: true, orders }), {
      headers: jsonHeaders,
      status: 200,
    });
  } catch (error: any) {
    console.error("GET Orders Error:", error);
    return new Response(
      JSON.stringify({ success: false, error: error.message || "Failed to fetch orders" }),
      { headers: jsonHeaders, status: 500 }
    );
  }
}

export async function onRequestPatch(context: any) {
  const denied = await requireAdmin(context.request, context.env);
  if (denied) return denied;

  try {
    let body: any = {};
    try {
      body = await context.request.json();
    } catch {
      return new Response(JSON.stringify({ error: "Invalid JSON format" }), {
        headers: jsonHeaders,
        status: 400,
      });
    }

    const ALLOWED_STATUSES = ["pending", "confirmed", "processing", "completed", "cancelled"];
    const rawId = body?.id != null ? String(body.id).trim() : "";
    const rawStatus = body?.status != null ? String(body.status).trim() : "";

    if (!rawId || rawId.length > 64 || !ALLOWED_STATUSES.includes(rawStatus.toLowerCase())) {
      return new Response(JSON.stringify({ error: "Invalid order update payload" }), {
        headers: jsonHeaders,
        status: 400,
      });
    }

    const env = context.env || {};
    const tursoUrl = (env.TURSO_DATABASE_URL || "").trim();
    const tursoToken = (env.TURSO_AUTH_TOKEN || "").trim();

    if (!tursoUrl || !tursoToken) {
      return new Response(
        JSON.stringify({ error: "Turso database credentials missing in environment" }),
        { headers: jsonHeaders, status: 503 }
      );
    }

    const client = createClient({
      url: tursoUrl,
      authToken: tursoToken,
    });

    const updateOrder = () =>
      client.execute({
        sql: "UPDATE orders SET status = ? WHERE id = ?",
        args: [rawStatus, rawId],
      });

    try {
      await updateOrder();
    } catch {
      await ensureOrdersTable(client);
      await updateOrder();
    }

    return new Response(JSON.stringify({ success: true, id: rawId, status: rawStatus }), {
      headers: jsonHeaders,
      status: 200,
    });
  } catch (error: any) {
    console.error("PATCH Orders Error:", error);
    return new Response(
      JSON.stringify({ error: error.message || "Failed to update order status" }),
      { headers: jsonHeaders, status: 500 }
    );
  }
}
