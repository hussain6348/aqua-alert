// @ts-nocheck
import { createClient } from "@libsql/client/web";
import { sendBookingPushAlerts } from "../_lib/push";

const jsonResponse = (data: any, status = 200) => {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
    },
  });
};

export const onRequestOptions = async () => {
  return new Response(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
    },
  });
};

export const onRequestPost = async (context: any) => {
  try {
    const env = context?.env || {};
    const tursoUrl = (env.TURSO_DATABASE_URL || "").trim();
    const tursoToken = (env.TURSO_AUTH_TOKEN || "").trim();

    if (!tursoUrl || !tursoToken) {
      return jsonResponse({ success: false, error: "Database pending keys: TURSO_DATABASE_URL or TURSO_AUTH_TOKEN not set", code: "DB_PENDING" }, 400);
    }

    if (tursoUrl === "libsql://" || tursoUrl === "https://" || tursoUrl === "http://" || tursoUrl.endsWith("://")) {
      return jsonResponse({ success: false, error: `Database URL is incomplete ('${tursoUrl}'). Missing database hostname.`, code: "DB_INVALID_URL" }, 400);
    }

    if (!tursoUrl.startsWith("libsql://") && !tursoUrl.startsWith("https://") && !tursoUrl.startsWith("http://") && !tursoUrl.startsWith("wss://")) {
      return jsonResponse({ success: false, error: "Invalid database URL protocol. Expected libsql:// or https://", code: "DB_INVALID_URL" }, 400);
    }

    let body: any = {};
    try {
      body = await context.request.json();
    } catch {
      body = {};
    }

    const db = createClient({
      url: tursoUrl,
      authToken: tursoToken,
    });

    // 1. Extract the booking fields from the frontend body
    const clientId = body.client_id || body.client_name || "default";
    const customerName = body.customer_name || body.client_name || "Unknown";
    const customerPhone = body.customer_phone || body.client_phone || "Unknown";
    const customerEmail = body.customer_email || body.email || "Unknown";
    const serviceName = body.service_name || "Service";
    const bookingDate = body.booking_date || body.date || "Unknown";
    const bookingTime = body.booking_time || body.time || "Unknown";

    const insertSql = "INSERT INTO bookings (client_id, customer_name, customer_phone, customer_email, service_name, booking_date, booking_time) VALUES (?, ?, ?, ?, ?, ?, ?)";
    const insertArgs = [clientId, customerName, customerPhone, customerEmail, serviceName, bookingDate, bookingTime];

    // 1b. Duplicate / double-submit protection (2-minute idempotency window for identical slot + phone + service)
    try {
      const dedupeResult = await db.execute({
        sql: "SELECT id FROM bookings WHERE client_id = ? AND customer_phone = ? AND service_name = ? AND booking_date = ? AND booking_time = ? AND created_at >= datetime('now', '-2 minutes') ORDER BY id DESC LIMIT 1",
        args: [clientId, customerPhone, serviceName, bookingDate, bookingTime],
      });
      const existingId = dedupeResult?.rows?.[0]?.id;
      if (existingId != null) {
        return jsonResponse({
          success: true,
          duplicate: true,
          message: "Booking already recorded",
          bookingId: String(existingId),
        });
      }
    } catch (dedupeErr: any) {
      const dedupeMsg = String(dedupeErr?.message || "").toLowerCase();
      if (!dedupeMsg.includes("no such table") && !dedupeMsg.includes("no such column")) {
        throw dedupeErr;
      }
    }

    // 2. High-Speed Fast-Path Insert (bypasses redundant DDL queries when table already exists)
    let insertResult: any = null;
    try {
      insertResult = await db.execute({ sql: insertSql, args: insertArgs });
    } catch (insertErr: any) {
      const errMsg = String(insertErr?.message || "").toLowerCase();
      if (errMsg.includes("no such table") || errMsg.includes("no such column") || errMsg.includes("has no column")) {
        // Auto-Migration: Ensure bookings table exists with customer_email column
        await db.execute(`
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
          await db.execute("ALTER TABLE bookings ADD COLUMN customer_email TEXT;");
        } catch {}
        insertResult = await db.execute({ sql: insertSql, args: insertArgs });
      } else {
        throw insertErr;
      }
    }

    const name = (customerName && customerName !== 'Unknown') ? customerName : 'New Customer';
    const service = (serviceName && serviceName !== 'Unknown') ? serviceName : 'Appointment';
    const when = [bookingDate, bookingTime].filter((x) => x && x !== 'Unknown').join(' at ');

    const pushPromise = sendBookingPushAlerts(db, {
      title: 'New Booking Received',
      body: `${name} booked ${service}${when ? ` (${when})` : ''}`,
      url: '/admin',
    }).catch((err) => console.error('Push failed:', err));

    if (typeof context.waitUntil === 'function') {
      context.waitUntil(pushPromise);
    }

    const bookingId = insertResult?.lastInsertRowid ? String(insertResult.lastInsertRowid) : undefined;

    return jsonResponse({
      success: true,
      message: "Booking saved to Turso database",
      bookingId,
    });
  } catch (error: any) {
    const errorMessage = error?.message || "Internal server error";
    const isAuthError = errorMessage.includes("401") || errorMessage.includes("400") || errorMessage.toLowerCase().includes("unauthorized") || errorMessage.toLowerCase().includes("jwt");

    console.error("[API/BOOK ERROR]", { message: errorMessage, code: isAuthError ? "TURSO_AUTH_ERROR" : "TURSO_EXEC_ERROR" });

    return jsonResponse({ success: false, error: errorMessage, code: isAuthError ? "TURSO_AUTH_ERROR" : "TURSO_EXEC_ERROR" }, 500);
  }
};
