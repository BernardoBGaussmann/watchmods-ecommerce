// tests/image-storage.test.js
// Limpeza best-effort das fotos no Supabase Storage

import test from 'node:test';
import assert from 'node:assert/strict';
import { storageObjectFromUrl, removeStorageImages } from '../services/imageStorage.js';

const BASE = 'https://proj.supabase.co';
const PUB = `${BASE}/storage/v1/object/public`;

test('storageObjectFromUrl só reconhece objetos públicos deste projeto', () => {
  assert.deepEqual(
    storageObjectFromUrl(`${PUB}/fotos/relogios/capa 1.png`, BASE),
    { bucket: 'fotos', path: 'relogios/capa 1.png' }
  );
  assert.deepEqual(storageObjectFromUrl(`${PUB}/fotos/a.png?token=x`, BASE), { bucket: 'fotos', path: 'a.png' });

  for (const url of [
    'data:image/png;base64,AAA',
    'https://externa.com/foto.png',
    `${BASE}/storage/v1/object/sign/fotos/a.png`,
    `https://outro.supabase.co/storage/v1/object/public/fotos/a.png`,
    `${PUB}/fotos`,
    null
  ]) assert.equal(storageObjectFromUrl(url, BASE), null, String(url));
});

test('removeStorageImages apaga só o que é do Storage e conta falhas', async () => {
  const chamadas = [];
  const fetchImpl = async (url, opts) => {
    chamadas.push({ url, opts });
    if (url.endsWith('falha.png')) return { ok: false, status: 500 };
    if (url.endsWith('explode.png')) throw new Error('rede');
    return { ok: true, status: 200 };
  };

  const r = await removeStorageImages(
    [`${PUB}/fotos/ok.png`, `${PUB}/fotos/falha.png`, `${PUB}/fotos/explode.png`, 'https://externa.com/x.png', 'data:image/png;base64,AAA'],
    { supabaseUrl: BASE, serviceRoleKey: 'service-role', fetchImpl }
  );

  assert.deepEqual(r, { removed: 1, failed: 2, skipped: 2 });
  assert.equal(chamadas.length, 3);
  assert.equal(chamadas[0].url, `${BASE}/storage/v1/object/fotos/ok.png`);
  assert.equal(chamadas[0].opts.method, 'DELETE');
  assert.equal(chamadas[0].opts.headers.Authorization, 'Bearer service-role');
});

test('sem service role key não chama fetch e não falha', async () => {
  let chamou = false;
  const r = await removeStorageImages([`${PUB}/fotos/a.png`], {
    supabaseUrl: BASE, serviceRoleKey: '', fetchImpl: async () => { chamou = true; }
  });

  assert.deepEqual(r, { removed: 0, failed: 0, skipped: 1 });
  assert.equal(chamou, false);
});

test('lista vazia é no-op', async () => {
  assert.deepEqual(await removeStorageImages([]), { removed: 0, failed: 0, skipped: 0 });
  assert.deepEqual(await removeStorageImages(null), { removed: 0, failed: 0, skipped: 0 });
});
