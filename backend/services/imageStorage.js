// services/imageStorage.js
// Best-effort cleanup of watch photos in Supabase Storage. Never throws:
// the database deletion is already committed and must not depend on the bucket.

import { env } from '../config/env.js';

const PUBLIC_PATH = '/storage/v1/object/public/';

/**
 * Resolves a public Supabase Storage URL into { bucket, path }.
 * Returns null for data: URIs, external hosts or malformed URLs.
 */
export function storageObjectFromUrl(url, supabaseUrl = env.supabaseUrl) {
  if (typeof url !== 'string' || !supabaseUrl) return null;
  const base = supabaseUrl.replace(/\/+$/, '');
  if (!url.startsWith(`${base}${PUBLIC_PATH}`)) return null;

  const rest = url.slice(base.length + PUBLIC_PATH.length).split(/[?#]/)[0];
  const [bucket, ...segments] = rest.split('/');
  if (!bucket || !segments.length) return null;

  try {
    return { bucket, path: decodeURIComponent(segments.join('/')) };
  } catch {
    return null;
  }
}

/**
 * Deletes the given images that live in this project's Storage.
 * @returns {Promise<{removed:number, failed:number, skipped:number}>}
 */
export async function removeStorageImages(urls, {
  supabaseUrl = env.supabaseUrl,
  serviceRoleKey = env.supabaseServiceRoleKey,
  fetchImpl = fetch
} = {}) {
  const lista = Array.isArray(urls) ? urls : [];
  const targets = lista.map((url) => storageObjectFromUrl(url, supabaseUrl)).filter(Boolean);

  // Without a service role key the cleanup is skipped; the deletion already succeeded.
  if (!targets.length || !serviceRoleKey) {
    return { removed: 0, failed: 0, skipped: lista.length };
  }

  const base = supabaseUrl.replace(/\/+$/, '');
  let removed = 0;
  let failed = 0;

  for (const { bucket, path } of targets) {
    const encoded = path.split('/').map(encodeURIComponent).join('/');
    try {
      const res = await fetchImpl(`${base}/storage/v1/object/${bucket}/${encoded}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${serviceRoleKey}`, apikey: serviceRoleKey }
      });
      if (res.ok) removed++;
      else failed++;
    } catch {
      failed++;
    }
  }

  return { removed, failed, skipped: lista.length - targets.length };
}
