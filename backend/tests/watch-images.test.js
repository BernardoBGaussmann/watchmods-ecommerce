// tests/watch-images.test.js
// Fotos múltiplas: normalização/validação, resolução legada e mapWatch (sem DB real)

import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizarImages, imagemValida, listarImages, substituirImages, resolverImages } from '../services/watchImages.js';
import { mapWatch } from '../services/catalog.js';

const A = 'https://exemplo.com/a.jpg', B = 'https://exemplo.com/b.jpg';

const rejeita = (fn, trecho) => assert.throws(fn,
  (e) => e.status === 400 && e.message.includes(trecho));

test('normalizarImages: trim, ignora vazios/não-strings e dedupe preservando a ordem', () => {
  assert.deepEqual(
    normalizarImages([`  ${A} `, '', '   ', B, A, 123, null, undefined]),
    [A, B]
  );
  assert.deepEqual(normalizarImages(['data:image/png;base64,xyz']), ['data:image/png;base64,xyz']);
  assert.deepEqual(normalizarImages([]), []);
});

test('normalizarImages rejeita não-array e URL fora da regra https/data:image máx. 4096', () => {
  rejeita(() => normalizarImages('https://exemplo.com/a.jpg'), 'Fotos inválidas');
  rejeita(() => normalizarImages(null), 'Fotos inválidas');
  rejeita(() => normalizarImages(['ftp://exemplo.com/a.jpg']), 'Foto inválida');
  rejeita(() => normalizarImages(['http://exemplo.com/a.jpg']), 'Foto inválida');
  rejeita(() => normalizarImages(['https://exemplo.com/' + 'x'.repeat(4096)]), 'Foto inválida');
  rejeita(() => normalizarImages(['texto qualquer']), 'Foto inválida');
});

test('imagemValida segue a regra atual de https/data:image até 4096 chars', () => {
  assert.equal(imagemValida(A), true);
  assert.equal(imagemValida('data:image/jpeg;base64,/9j/'), true);
  assert.equal(imagemValida(`https://exemplo.com/${'x'.repeat(4076)}`), true);
  assert.equal(imagemValida('http://exemplo.com/a.jpg'), false);
  assert.equal(imagemValida('https://exemplo.com/' + 'x'.repeat(4096)), false);
  assert.equal(imagemValida(''), false);
  assert.equal(imagemValida(null), false);
});

test('resolverImages: banco vence, depois image_url legado, depois []', () => {
  assert.deepEqual(resolverImages({ image_url: A }, [B, A]), [B, A]);
  assert.deepEqual(resolverImages({ image_url: A }, []), [A]);
  assert.deepEqual(resolverImages({ image_url: A }, undefined), [A]);
  assert.deepEqual(resolverImages({ image_url: null }, undefined), []);
  assert.deepEqual(resolverImages({}, []), []);
});

test('mapWatch com images do banco usa a lista e a primeira como capa', () => {
  const w = mapWatch({ id: 'w1', image_url: A, case_size: '40mm', price_cents: 100, stock: 1, featured: false }, [B, A]);
  assert.deepEqual(w.images, [B, A]);
  assert.equal(w.imageUrl, B);
});

test('mapWatch sem images cai para image_url (chamada antiga de um argumento)', () => {
  const w = mapWatch({ id: 'w1', image_url: A, case_size: '40mm', price_cents: 100, stock: 1, featured: false });
  assert.deepEqual(w.images, [A]);
  assert.equal(w.imageUrl, A);

  const sem = mapWatch({ id: 'w2', case_size: '40mm', price_cents: 100, stock: 1, featured: false });
  assert.deepEqual(sem.images, []);
});

test('listarImages: ids vazio não consulta; com ids monta Map ordenado numa query', async () => {
  const chamadas = [];
  const exec = {
    query: async (sql, params) => {
      chamadas.push(sql);
      assert.match(sql, /ANY/);
      assert.deepEqual(params, [['w1', 'w2']]);
      return { rows: [
        { watch_id: 'w1', url: A }, { watch_id: 'w1', url: B }, { watch_id: 'w2', url: B }
      ] };
    }
  };

  assert.deepEqual(await listarImages(exec, []), new Map());
  assert.equal(chamadas.length, 0);

  const mapa = await listarImages(exec, ['w1', 'w2']);
  assert.equal(chamadas.length, 1);
  assert.deepEqual(mapa.get('w1'), [A, B]);
  assert.deepEqual(mapa.get('w2'), [B]);
});

test('substituirImages apaga e reinsere posicionado, normalizando a entrada', async () => {
  const chamadas = [];
  const exec = { query: async (sql, params) => { chamadas.push([sql, params]); return { rows: [] }; } };

  const urls = await substituirImages(exec, 'w1', [` ${A} `, B, A]);
  assert.deepEqual(urls, [A, B]);
  assert.match(chamadas[0][0], /^DELETE FROM watch_images/);
  assert.deepEqual(chamadas[0][1], ['w1']);
  assert.deepEqual(chamadas.slice(1).map(([, p]) => p), [['w1', A, 0], ['w1', B, 1]]);
});

// Regressão: o client do pg lê `this` dentro de query(); desvincular o método quebra em produção
// ("Cannot read properties of undefined (reading '_Promise')") mesmo com os fakes de arrow function passando.
test('listarImages/substituirImages preservam o this de exec.query (client real do pg)', async () => {
  const exec = {
    chamadas: 0,
    async query(sql) {
      if (!this || !('chamadas' in this)) throw new TypeError("Cannot read properties of undefined (reading '_Promise')");
      this.chamadas++;
      return { rows: sql.startsWith('SELECT') ? [{ watch_id: 'w1', url: A }] : [] };
    }
  };

  const mapa = await listarImages(exec, ['w1']);
  assert.deepEqual(mapa.get('w1'), [A]);
  await substituirImages(exec, 'w1', [A, B]);
  assert.equal(exec.chamadas, 4); // 1 SELECT + 1 DELETE + 2 INSERTs
});
