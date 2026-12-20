// tests/spec-items.test.js
// Ficha técnica: normalização de specItems, update só de specItems, catálogo público sem internalCode

import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizarSpecItems } from '../services/specItems.js';
import { createWatch, updateWatch } from '../services/catalogAdmin.js';
import { mapWatch } from '../services/catalog.js';

function fakeDb({ relogio = null, specs = [] } = {}) {
  const marca = { id: 'marca-1', name: 'Mido', slug: 'mido', logo_url: null };
  const state = { relogio, auditoria: [], queries: [], specs: [...specs], images: new Map() };

  const query = async (sql, params = []) => {
    const s = sql.replace(/\s+/g, ' ').trim();
    state.queries.push({ sql: s, params });

    if (s.startsWith('SELECT * FROM brands WHERE id = $1'))
      return { rows: params[0] === marca.id ? [marca] : [] };
    if (s.startsWith('INSERT INTO watches')) {
      state.relogio = {
        id: params[0], name: params[1], description: params[2], price_cents: params[3],
        image_url: params[4], case_size: params[5], case_size_mm: params[6], case_size_mm_all: params[7], stock: params[8],
        featured: params[9], movement: params[10] ?? null, brand_id: params[11] ?? null,
        model: params[12] ?? null, internal_code: params[13] ?? null,
        reference: params[14] ?? null, size: params[15] ?? null, line: params[16] ?? null,
        active: true, updated_at: 'agora'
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
    if (s.startsWith('INSERT INTO admin_audit_log')) {
      state.auditoria.push({ action: params[1], after: params[5] && JSON.parse(params[5]) });
      return { rows: [], rowCount: 1 };
    }
    if (s.startsWith('SELECT watch_id, url FROM watch_images')) {
      const ids = Array.isArray(params[0]) ? params[0] : [params[0]];
      const rows = [];
      for (const id of ids)
        for (const img of state.images.get(id) || []) rows.push({ watch_id: id, url: img.url });
      return { rows };
    }
    if (s.startsWith('SELECT watch_id, block, label, value, position FROM spec_items'))
      return { rows: state.specs.map(s2 => ({ watch_id: state.relogio.id, ...s2 })) };
    if (s.startsWith('DELETE FROM spec_items')) {
      state.specs = [];
      return { rows: [], rowCount: 1 };
    }
    if (s.startsWith('INSERT INTO spec_items')) {
      state.specs.push({ block: params[1], label: params[2], value: params[3], position: params[4] });
      return { rows: [], rowCount: 1 };
    }
    return { rows: [], rowCount: 0 };
  };
  return { query, state, marca };
}

const base = {
  name: 'Ignorado', priceCents: 10000, caseSize: '40mm', stock: 2, featured: false,
  imageUrl: 'https://exemplo.com/relogio.png'
};

test('normalizarSpecItems reatribui posições sequenciais ignorando duplicadas', () => {
  const itens = normalizarSpecItems([
    { block: 'caixa', label: ' Vidro ', value: ' Safira ', position: 9 },
    { block: 'GERAL', label: 'Estilo', value: 'Mergulho', position: 9 },
    { block: 'GERAL', label: '', value: 'sem rótulo', position: 0 },
    { block: 'GERAL', label: 'Estilo', value: 'Mergulho', position: 1 }
  ]);
  assert.deepEqual(itens, [
    { block: 'CAIXA', label: 'Vidro', value: 'Safira', position: 0 },
    { block: 'GERAL', label: 'Estilo', value: 'Mergulho', position: 1 }
  ]);
});

test('normalizarSpecItems rejeita bloco inválido e entrada não-array', () => {
  assert.throws(
    () => normalizarSpecItems([{ block: 'OUTRO', label: 'X', value: 'Y' }]),
    (e) => e.status === 400 && /Bloco inválido/.test(e.message)
  );
  assert.throws(() => normalizarSpecItems('não-array'), (e) => e.status === 400);
});

test('updateWatch só com specItems atualiza sem SET vazio e substitui o conjunto', async () => {
  const db = fakeDb({
    relogio: { id: 'w1', name: 'Mido Ocean Star', price_cents: 100, stock: 2, brand_id: 'marca-1', model: 'Ocean Star', active: true, image_url: 'https://old.com/capa.png' },
    specs: [{ block: 'CAIXA', label: 'Vidro', value: 'Mineral', position: 0 }]
  });

  const r = await updateWatch('w1', {
    specItems: [
      { block: 'CAIXA', label: 'Vidro', value: 'Safira', position: 5 },
      { block: 'GERAL', label: 'Estilo', value: 'Mergulho', position: 5 }
    ]
  }, {}, { db });

  assert.deepEqual(r.specItems, [
    { block: 'CAIXA', label: 'Vidro', value: 'Safira', position: 0 },
    { block: 'GERAL', label: 'Estilo', value: 'Mergulho', position: 1 }
  ]);
  assert.deepEqual(db.state.specs, r.specItems);
  const update = db.state.queries.find(q => q.sql.startsWith('UPDATE watches SET'));
  assert.ok(update, 'UPDATE emitido');
  assert.ok(!update.sql.includes('SET ,'), 'SET não pode ficar vazio');
  assert.match(update.sql, /updated_at = now\(\)/);
});

test('createWatch grava código interno em branco como null', async () => {
  const db = fakeDb();
  const r = await createWatch({
    ...base, brandId: 'marca-1', model: 'Ocean Star', internalCode: '   ', reference: ' M042 '
  }, {}, { db });
  assert.equal(r.internalCode, null);
  assert.equal(r.reference, 'M042');
});

test('mapWatch público não expõe internalCode', () => {
  const w = mapWatch(
    { id: 'w1', internal_code: 'WM-001', reference: 'M042', size: '42mm', line: 'Ocean Star', image_url: 'https://a.com/1.png', case_size: '42mm', price_cents: 100, stock: 1, featured: false },
    undefined,
    [{ block: 'GERAL', label: 'Estilo', value: 'Mergulho', position: 0 }]
  );
  assert.ok(!('internalCode' in w));
  assert.equal(w.reference, 'M042');
  assert.deepEqual(w.specItems, [{ block: 'GERAL', label: 'Estilo', value: 'Mergulho', position: 0 }]);
});
