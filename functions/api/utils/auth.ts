// @ts-nocheck
import { timingSafeEqual } from '../../_lib/guard';

const jsonHeaders = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Admin-Token',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
};

export async function verifyAuth(request: Request, env: any): Promise<Response | null> {
  // CORS preflight bypass
  if (request.method === 'OPTIONS') {
    return null;
  }

  let token: string | null = null;

  const authHeader = request.headers.get('Authorization') || request.headers.get('authorization');
  if (authHeader) {
    if (authHeader.startsWith('Bearer ') || authHeader.startsWith('bearer ')) {
      token = authHeader.slice(7).trim();
    } else {
      token = authHeader.trim();
    }
  }

  if (!token) {
    const xToken = request.headers.get('X-Admin-Token') || request.headers.get('x-admin-token');
    if (xToken) {
      token = xToken.trim();
    }
  }

  if (!token) {
    const cookieHeader = request.headers.get('cookie') || request.headers.get('Cookie');
    if (cookieHeader) {
      const match = cookieHeader.match(/(?:^|;\s*)(?:huzada_booking_admin_token|admin_token|auth_token|token)=([^;]+)/i);
      if (match && match[1]) {
        try {
          token = decodeURIComponent(match[1].trim());
        } catch {
          token = match[1].trim();
        }
      }
    }
  }

  if (!token) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: jsonHeaders,
    });
  }

  // When production secrets are configured, use ONLY the configured secrets.
  // 'admin123' is permitted ONLY as a local development fallback when NO secrets are set in env.
  const adminPassword = (env?.ADMIN_PASSWORD || '').trim();
  const primarySecret = (env?.ADMIN_SECRET || '').trim();
  const configuredSecrets = [adminPassword, primarySecret].filter(Boolean);
  const candidateSecrets = configuredSecrets.length > 0 ? Array.from(new Set(configuredSecrets)) : ['admin123'];

  // 1. Direct secret match using constant-time comparison
  for (const secret of candidateSecrets) {
    if (timingSafeEqual(token, secret)) {
      return null;
    }
  }

  // 2. HMAC-SHA256 signed session token verification
  const parts = token.split('.');
  if (parts.length === 2) {
    const [encodedPayload, providedSig] = parts;
    try {
      const payloadStr = atob(encodedPayload);
      const payload = JSON.parse(payloadStr);

      // Expiration verification
      if (payload?.exp && typeof payload.exp === 'number' && Date.now() > payload.exp) {
        return new Response(JSON.stringify({ error: 'Unauthorized', message: 'Token expired' }), {
          status: 401,
          headers: jsonHeaders,
        });
      }

      const encoder = new TextEncoder();
      const payloadBytes = encoder.encode(payloadStr);

      for (const secret of candidateSecrets) {
        try {
          const key = await crypto.subtle.importKey(
            'raw',
            encoder.encode(secret),
            { name: 'HMAC', hash: 'SHA-256' },
            false,
            ['sign']
          );

          const signature = await crypto.subtle.sign('HMAC', key, payloadBytes);
          const calculatedSig = Array.from(new Uint8Array(signature))
            .map((b) => b.toString(16).padStart(2, '0'))
            .join('');

          if (timingSafeEqual(calculatedSig.toLowerCase(), providedSig.toLowerCase())) {
            return null;
          }
        } catch {}
      }
    } catch {}
  }

  return new Response(JSON.stringify({ error: 'Unauthorized' }), {
    status: 401,
    headers: jsonHeaders,
  });
}
