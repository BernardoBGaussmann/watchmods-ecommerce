// tests/brands.test.js
// Marcas: slug, validação de SVG e mapeamentos (sem DB real)

import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_SVG_BYTES, slugify, assertSvg, svgToLogoUrl, mapBrand } from '../services/brands.js';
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

test('mapBrand mapeia logoUrl e só inclui watchCount quando vem do banco', () => {
  const com = mapBrand({ id: 'b1', name: 'Seiko', slug: 'seiko', logo_url: 'data:image/svg+xml;base64,x', watch_count: '3' });
  assert.deepEqual(com, { id: 'b1', name: 'Seiko', slug: 'seiko', logoUrl: 'data:image/svg+xml;base64,x', watchCount: 3 });

  const sem = mapBrand({ id: 'b2', name: 'Brew', slug: 'brew' });
  assert.equal(sem.logoUrl, null);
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
