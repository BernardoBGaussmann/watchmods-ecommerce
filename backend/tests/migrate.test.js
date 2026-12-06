import test from 'node:test';
import assert from 'node:assert/strict';
import { pending } from '../scripts/migrate.js';

test('migrate: só arquivos ainda não registrados, em ordem', () => {
  assert.deepEqual(pending(['001.sql', '002.sql', '003.sql'], new Set(['001.sql', '002.sql'])), ['003.sql']);
  assert.deepEqual(pending(['001.sql'], new Set()), ['001.sql']);
  assert.deepEqual(pending(['001.sql'], new Set(['001.sql'])), []);
});
