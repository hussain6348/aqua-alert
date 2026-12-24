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

export async function onRequestGet(context: any) {
  const denied = await requireAdmin(context.request, context.env);
  if (denied) return denied;

  try {
    const env = context.env || {};
    const tursoUrl = (env.TURSO_DATABASE_URL || "").trim();
    const tursoToken = (env.TURSO_AUTH_TOKEN || "").trim();

    if (!tursoUrl || !tursoToken) {
      return new Response(
        JSON.stringify({ error: "Turso database credentials missing in environment" }),
        { headers: jsonHeaders, status: 503 }
      );
    }

    if (
      !tursoUrl.startsWith("libsql://") &&
      !tursoUrl.startsWith("https://") &&
      !tursoUrl.startsWith("http://") &&
      !tursoUrl.startsWith("wss://")
    ) {
      return new Response(
        JSON.stringify({ error: "Invalid TURSO_DATABASE_URL format" }),
        { headers: jsonHeaders, status: 503 }
      );
    }

    const url = new URL(context.request.url);
    const page = Math.max(1, parseInt(url.searchParams.get("page") || "1", 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(url.searchParams.get("limit") || "50", 10) || 50));
    const searchDate = (url.searchParams.get("date") || url.searchParams.get("booking_date") || "").trim();
    const offset = Math.max(0, (page - 1) * limit);

    const client = createClient({
      url: tursoUrl,
      authToken: tursoToken,
    });

    const runQuery = async () => {
      let sql = "";
      let args: any[] = [];
      if (searchDate) {
        sql = "SELECT * FROM bookings WHERE booking_date = ? ORDER BY rowid DESC LIMIT ? OFFSET ?";
        args = [searchDate, limit, offset];
      } else {
        sql = "SELECT * FROM bookings ORDER BY rowid DESC LIMIT ? OFFSET ?";
        args = [limit, offset];
      }
      return await client.execute({ sql, args });
    };

    let result;
    try {
      result = await runQuery();
    } catch (dbErr: any) {
      const errMsg = String(dbErr?.message || "").toLowerCase();
      // If table doesn't exist or column is missing, run idempotent auto-migration
      if (errMsg.includes("no such table") || errMsg.includes("no such column")) {
        await client.execute(`
          CREATE TABLE IF NOT EXISTS bookings (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            client_id TEXT,
            customer_name TEXT,
            customer_phone TEXT,
            customer_email TEXT,
            service_name TEXT,
            booking_date TEXT,
            booking_time TEXT,
            status TEXT DEFAULT 'Pending',
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
          )
        `);
        try {
          await client.execute("ALTER TABLE bookings ADD COLUMN customer_email TEXT;");
        } catch {}
        result = await runQuery();
      } else {
        throw dbErr;
      }
    }

    const rows = (result?.rows || []).map((row: any) => ({
      id: row.id != null ? String(row.id) : "",
      client_id: row.client_id || "",
      customer_name: row.customer_name || row.customerName || row.name || "",
      customer_phone: row.customer_phone || row.customerPhone || row.phone || "",
      customer_email: row.customer_email || row.customerEmail || row.email || "",
      service_name: row.service_name || row.serviceName || row.service || "",
      booking_date: row.booking_date || row.bookingDate || row.date || "",
      booking_time: row.booking_time || row.bookingTime || row.time || "",
      status: row.status || "Pending",
      created_at: row.created_at || row.createdAt || new Date().toISOString(),
    }));

    return new Response(JSON.stringify(rows), {
      headers: jsonHeaders,
      status: 200,
    });
  } catch (error: any) {
    console.error("GET Bookings Error:", error);
    return new Response(
      JSON.stringify({ error: error.message || "Failed to fetch bookings" }),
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
      return new Response(JSON.stringify({ error: "Invalid booking update payload" }), {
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

    await client.execute({
      sql: "UPDATE bookings SET status = ? WHERE id = ?",
      args: [rawStatus, rawId],
    });

    return new Response(JSON.stringify({ success: true, id: rawId, status: rawStatus }), {
      headers: jsonHeaders,
      status: 200,
    });
  } catch (error: any) {
    console.error("PATCH Bookings Error:", error);
    return new Response(
      JSON.stringify({ error: error.message || "Failed to update booking status" }),
      { headers: jsonHeaders, status: 500 }
    );
  }
}
