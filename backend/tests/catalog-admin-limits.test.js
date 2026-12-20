// tests/catalog-admin-limits.test.js
// Limites de caseSize/size e mapeamento de erros do Postgres para 4xx no catálogo admin

import test from 'node:test';
import assert from 'node:assert/strict';
import { createWatch, updateWatch, validarRelogio } from '../services/catalogAdmin.js';
import { relogioCreateSchema } from '../schemas/admin.js';

function fakeDb({ relogio = null, erroPg = null } = {}) {
  const marca = { id: 'marca-1', name: 'Rolex', slug: 'rolex', logo_url: null };
  const state = { relogio, queries: [] };

  const query = async (sql, params = []) => {
    const s = sql.replace(/\s+/g, ' ').trim();
    state.queries.push({ sql: s, params });

    if (s.startsWith('SELECT * FROM brands WHERE id = $1'))
      return { rows: params[0] === marca.id ? [marca] : [] };
    if (erroPg && (s.startsWith('INSERT INTO watches') || s.startsWith('UPDATE watches SET')))
      throw Object.assign(new Error('erro do Postgres'), erroPg);
    if (s.startsWith('INSERT INTO watches')) {
      state.relogio = {
        id: params[0], name: params[1], price_cents: params[3], image_url: params[4],
        case_size: params[5], case_size_mm: params[6], case_size_mm_all: params[7], stock: params[8], featured: params[9], movement: params[10],
        brand_id: params[11], model: params[12], internal_code: params[13],
        reference: params[14], size: params[15], line: params[16], active: true, updated_at: 'agora'
      };
      return { rows: [{ ...state.relogio }] };
    }
    if (s.startsWith('SELECT * FROM watches WHERE id = $1 FOR UPDATE'))
      return { rows: state.relogio ? [{ ...state.relogio }] : [] };
    if (s.startsWith('UPDATE watches SET') && s.includes('RETURNING *')) {
      for (const [, col, n] of s.matchAll(/(\w+) = \$(\d+)/g)) state.relogio[col] = params[Number(n) - 1];
      state.relogio.updated_at = 'agora';
      return { rows: [{ ...state.relogio }] };
    }
    if (s.startsWith('INSERT INTO admin_audit_log')) return { rows: [], rowCount: 1 };
    return { rows: [], rowCount: 0 };
  };

  return { query, state, marca };
}

const base = {
  name: 'Ignorado', priceCents: 10000, caseSize: '40mm',
  imageUrl: 'https://exemplo.com/relogio.png', stock: 2, featured: false
};

const rejeita = (promise, status, trecho) => assert.rejects(promise, (e) => {
  assert.equal(e.statusCode, status);
  if (trecho) assert.match(e.message, trecho);
  return true;
});

test('schema admin aceita caseSize e size até 60 caracteres', () => {
  assert.equal(relogioCreateSchema.properties.caseSize.maxLength, 60);
  assert.equal(relogioCreateSchema.properties.size.maxLength, 60);
  assert.deepEqual(validarRelogio({ ...base, caseSize: '42  mm', size: 'x'.repeat(60) }), []);
  assert.match(validarRelogio({ ...base, size: 'x'.repeat(61) }).join('; '), /Tamanho inválido/);
});

test('createWatch normaliza caseSize e size (trim + espaços colapsados)', async () => {
  const db = fakeDb();
  const r = await createWatch({
    ...base, brandId: 'marca-1', model: 'Submariner',
    caseSize: '  42   mm ', size: ' 21  mm '
  }, {}, { db });

  assert.equal(r.caseSize, '42 mm');
  assert.equal(r.size, '21 mm');
  const insert = db.state.queries.find(q => q.sql.startsWith('INSERT INTO watches'));
  assert.equal(insert.params[5], '42 mm');
  assert.equal(insert.params[15], '21 mm');
});

test('createWatch aceita caseSize de 60 caracteres', async () => {
  const db = fakeDb();
  const r = await createWatch({ ...base, brandId: 'marca-1', model: 'Sub', caseSize: 'x'.repeat(60) }, {}, { db });
  assert.equal(r.caseSize, 'x'.repeat(60));
});

test('updateWatch normaliza caseSize e size', async () => {
  const db = fakeDb({ relogio: { id: 'w1', name: 'Rolex Sub', price_cents: 100, stock: 2, brand_id: 'marca-1', model: 'Sub', active: true } });
  const r = await updateWatch('w1', { caseSize: ' 40  mm ', size: ' 20  mm ' }, {}, { db });

  assert.equal(r.caseSize, '40 mm');
  assert.equal(r.size, '20 mm');
});

const ERROS_PG = [
  ['23505', 409, /Código interno já cadastrado/],
  ['23503', 400, /Marca inválida/],
  ['23514', 400, /Valor inválido/],
  ['22001', 400, /Campo muito longo/]
];

for (const [code, status, trecho] of ERROS_PG) {
  test(`createWatch mapeia ${code} para ${status}`, async () => {
    await rejeita(
      createWatch({ ...base, brandId: 'marca-1', model: 'Sub' }, {}, {
        db: fakeDb({ erroPg: { code, constraint: 'watches_internal_code_key' } })
      }),
      status, trecho
    );
  });
}

test('updateWatch também mapeia 23505 para 409', async () => {
  const db = fakeDb({
    relogio: { id: 'w1', name: 'Rolex Sub', price_cents: 100, stock: 2, brand_id: 'marca-1', model: 'Sub', active: true },
    erroPg: { code: '23505', constraint: 'watches_internal_code_key' }
  });
  await rejeita(updateWatch('w1', { internalCode: 'WM-1' }, {}, { db }), 409, /Código interno já cadastrado/);
});
