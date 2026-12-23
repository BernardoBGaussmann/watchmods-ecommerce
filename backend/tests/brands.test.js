// tests/brands.test.js
// Marcas: slug, validação de SVG e mapeamentos (sem DB real)

import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_SVG_BYTES, MAX_DESCRICAO, slugify, assertSvg, svgToLogoUrl, mapBrand, listBrands, createBrand, updateBrand } from '../services/brands.js';
import { mapWatch } from '../services/catalog.js';

const SVG_OK = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><path d="M0 0h10v10z"/></svg>';

const rejeitaSvg = (svg) => assert.throws(() => assertSvg(svg),
  (e) => e.status === 400 && /SVG/.test(e.message));

test('slugify: acentos, caixa e espaços viram hífen', () => {
  assert.equal(slugify('Furlan Marri'), 'furlan-marri');
  assert.equal(slugify('NOMOS'), 'nomos');
  assert.equal(slugify('Relógio São Paulo'), 'relogio-sao-paulo');
  assert.equal(slugify('  Christopher   Ward '), 'christopher-ward');
  assert.equal(slugify('MD Watches'), 'md-watches');
  assert.equal(slugify(''), 'marca');
  assert.equal(slugify('!!!'), 'marca');
});

test('assertSvg aceita SVG simples e devolve trimado', () => {
  assert.equal(assertSvg(`  ${SVG_OK}\n`), SVG_OK);
});

test('assertSvg rejeita script, javascript:, evento, não-SVG e oversize', () => {
  rejeitaSvg('<svg><script>alert(1)</script></svg>');
  rejeitaSvg('<svg><a href="javascript:alert(1)"><text>x</text></a></svg>');
  rejeitaSvg('<svg onload="alert(1)"><path d="M0 0"/></svg>');
  rejeitaSvg('<svg><foreignObject><body>x</body></foreignObject></svg>');
  rejeitaSvg('<div>não é svg</div>');
  rejeitaSvg('');
  rejeitaSvg(null);
  rejeitaSvg(123);
  rejeitaSvg(`<svg>${'x'.repeat(MAX_SVG_BYTES + 1)}</svg>`);
});

test('svgToLogoUrl gera data URL que decodifica de volta ao SVG', () => {
  const url = svgToLogoUrl(SVG_OK);
  assert.ok(url.startsWith('data:image/svg+xml;base64,'));
  assert.equal(
    Buffer.from(url.split(',')[1], 'base64').toString('utf8'), SVG_OK);
});

test('mapBrand mapeia logoUrl/description e só inclui watchCount quando vem do banco', () => {
  const com = mapBrand({ id: 'b1', name: 'Seiko', slug: 'seiko', logo_url: 'data:image/svg+xml;base64,x', description: 'Tradição japonesa', watch_count: '3' });
  assert.deepEqual(com, { id: 'b1', name: 'Seiko', slug: 'seiko', logoUrl: 'data:image/svg+xml;base64,x', description: 'Tradição japonesa', watchCount: 3 });

  const sem = mapBrand({ id: 'b2', name: 'Brew', slug: 'brew' });
  assert.equal(sem.logoUrl, null);
  assert.equal(sem.description, null);
  assert.equal('watchCount' in sem, false);
});

test('mapWatch monta brand a partir dos aliases b_* e brandId/model', () => {
  const w = mapWatch({
    id: 'w1', name: 'Seiko 5 automático', case_size: '38mm', price_cents: 120000,
    image_url: 'https://example.com/w.jpg', stock: 2, featured: false,
    description: null, movement: 'Automático', brand_id: 'b1', model: '5 automático',
    b_id: 'b1', b_name: 'Seiko', b_slug: 'seiko', b_logo_url: 'data:image/svg+xml;base64,x'
  });
  assert.equal(w.brandId, 'b1');
  assert.equal(w.model, '5 automático');
  assert.deepEqual(w.brand, { id: 'b1', name: 'Seiko', slug: 'seiko', logoUrl: 'data:image/svg+xml;base64,x' });
});

test('mapWatch sem marca retorna brand null e brandId/model null', () => {
  const w = mapWatch({
    id: 'w2', name: 'Antigo', case_size: '40mm', price_cents: 100,
    image_url: 'https://example.com/w.jpg', stock: 1, featured: false
  });
  assert.equal(w.brand, null);
  assert.equal(w.brandId, null);
  assert.equal(w.model, null);
});

/** Fake db mínimo para o CRUD de marcas (mesmo SQL do service). */
function fakeDb() {
  const state = { marcas: new Map() };
  const query = async (sql, params = []) => {
    const s = sql.replace(/\s+/g, ' ').trim();
    if (s.startsWith('SELECT * FROM brands WHERE id = $1')) {
      const m = state.marcas.get(params[0]);
      return { rows: m ? [{ ...m }] : [] };
    }
    if (s.startsWith('INSERT INTO brands')) {
      const [id, name, slug, logo_url, description] = params;
      const m = { id, name, slug, logo_url, description };
      state.marcas.set(id, m);
      return { rows: [{ ...m }] };
    }
    if (s.startsWith('UPDATE brands SET')) {
      const m = state.marcas.get(params[0]);
      for (const [, col, n] of s.matchAll(/(\w+) = \$(\d+)/g)) m[col] = params[Number(n) - 1];
      return { rows: [{ ...m }] };
    }
    if (s.startsWith('SELECT b.*')) {
      return { rows: [...state.marcas.values()].map((m) => ({ ...m, watch_count: 2 })) };
    }
    return { rows: [], rowCount: 0 };
  };
  return { query, state };
}

test('listBrands devolve description e watchCount mapeados', async () => {
  const db = fakeDb();
  await createBrand({ name: 'Seiko', description: 'Tradição japonesa' }, { db });
  const [marca] = await listBrands({ db });
  assert.equal(marca.description, 'Tradição japonesa');
  assert.equal(marca.watchCount, 2);
});

test('createBrand grava description aparada e trata vazio como null', async () => {
  const db = fakeDb();
  const comTexto = await createBrand({ name: 'Seiko', description: '  Tradição japonesa  ' }, { db });
  assert.equal(comTexto.description, 'Tradição japonesa');
  const vazia = await createBrand({ name: 'Brew', description: '   ' }, { db });
  assert.equal(vazia.description, null);
});

test('updateBrand troca e limpa description (null)', async () => {
  const db = fakeDb();
  const marca = await createBrand({ name: 'Seiko', description: 'Antiga' }, { db });
  assert.equal((await updateBrand(marca.id, { description: 'Nova' }, { db })).description, 'Nova');
  assert.equal((await updateBrand(marca.id, { description: null }, { db })).description, null);
});

test('description acima do máximo é rejeitada com 400 antes do banco', async () => {
  let tocouBanco = false;
  const db = { query: async () => { tocouBanco = true; return { rows: [] }; } };
  await assert.rejects(
    createBrand({ name: 'Seiko', description: 'x'.repeat(MAX_DESCRICAO + 1) }, { db }),
    (e) => e.status === 400 && /5000/.test(e.message)
  );
  assert.equal(tocouBanco, false);
});
