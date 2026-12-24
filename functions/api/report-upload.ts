import { json } from '../_lib/guard';
import { getR2Bucket, getR2PublicUrl } from '../_lib/r2';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function onRequestPost(context: any) {
  const { request, env } = context;

  try {
    const bucket = getR2Bucket(env);
    if (!bucket) {
      return json(
        {
          error: 'Cloudflare R2 storage binding (R2_STORAGE or BUCKET) is not configured in environment',
          success: false,
        },
        503,
        CORS_HEADERS
      );
    }

    const formData = await request.formData();
    const file = formData.get('file') || formData.get('image');
    if (!file || !(file instanceof File)) {
      return json({ error: 'No valid image file provided', success: false }, 400, CORS_HEADERS);
    }

    const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      return json({ error: 'Only JPG, PNG, and WebP images are allowed', success: false }, 415, CORS_HEADERS);
    }

    if (file.size > 10 * 1024 * 1024) {
      return json({ error: 'Image must be under 10MB', success: false }, 400, CORS_HEADERS);
    }

    const buffer = await file.arrayBuffer();
    const rawExt = file.name.split('.').pop() || 'jpg';
    const ext = rawExt.toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
    const filename = `reports/report-${Date.now()}-${Math.random().toString(36).substring(2, 9)}.${ext}`;

    await bucket.put(filename, buffer, {
      httpMetadata: {
        contentType: file.type || 'image/jpeg',
      },
    });

    const url = getR2PublicUrl(env, filename);
    return json({ success: true, url, key: filename }, 200, CORS_HEADERS);
  } catch (err: any) {
    return json({ success: false, error: err?.message || 'Upload failed' }, 500, CORS_HEADERS);
  }
}
