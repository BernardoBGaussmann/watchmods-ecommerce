// tests/mfa.test.js
// TOTP (vetores RFC 6238), token de sessão MFA e fluxo de setup/verify com banco fake.

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  base32Encode, base32Decode, generateTotpSecret, totpNow, verifyTotp,
  otpauthUrl, signMfaToken, verifyMfaToken, generateRecoveryCodes,
  hashRecoveryCode
} from '../lib/mfa.js';
import { getMfaStatus, startMfaSetup, confirmMfaSetup, verifyMfa } from '../services/adminMfa.js';

// Secret ASCII "12345678901234567890" usado nos vetores oficiais do RFC 6238.
const RFC_SECRET = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';

test('base32 codifica e decodifica de ida e volta', () => {
  const buf = Buffer.from('12345678901234567890');
  assert.equal(base32Encode(buf), RFC_SECRET);
  assert.deepEqual(base32Decode(RFC_SECRET), buf);
});

test('base32Decode ignora minúsculas, espaços e separadores', () => {
  assert.deepEqual(base32Decode('gezd gnbv-gy3t qojq'), base32Decode('GEZDGNBVGY3TQOJQ'));
});

test('TOTP bate com os vetores do RFC 6238', () => {
  assert.equal(totpNow(RFC_SECRET, 59_000), '287082');
  assert.equal(totpNow(RFC_SECRET, 1_111_111_109_000), '081804');
  assert.equal(totpNow(RFC_SECRET, 1_234_567_890_000), '005924');
});

test('verifyTotp aceita a janela de 30s antes e depois', () => {
  const agora = 1_700_000_000_000;
  const anterior = totpNow(RFC_SECRET, agora - 30_000);
  const proximo = totpNow(RFC_SECRET, agora + 30_000);
  assert.equal(verifyTotp(RFC_SECRET, totpNow(RFC_SECRET, agora), agora), true);
  assert.equal(verifyTotp(RFC_SECRET, anterior, agora), true);
  assert.equal(verifyTotp(RFC_SECRET, proximo, agora), true);
});

test('verifyTotp rejeita código errado, expirado e formato inválido', () => {
  const agora = 1_700_000_000_000;
  assert.equal(verifyTotp(RFC_SECRET, '000000', agora), false);
  assert.equal(verifyTotp(RFC_SECRET, totpNow(RFC_SECRET, agora - 120_000), agora), false);
  assert.equal(verifyTotp(RFC_SECRET, '12345', agora), false);
  assert.equal(verifyTotp(RFC_SECRET, 'abcdef', agora), false);
  assert.equal(verifyTotp(RFC_SECRET, '', agora), false);
});

test('verifyTotp aceita código com espaço (usuário digita 123 456)', () => {
  const agora = 1_700_000_000_000;
  const code = totpNow(RFC_SECRET, agora);
  assert.equal(verifyTotp(RFC_SECRET, `${code.slice(0, 3)} ${code.slice(3)}`, agora), true);
});

test('generateTotpSecret gera 32 caracteres base32 distintos', () => {
  const a = generateTotpSecret();
  const b = generateTotpSecret();
  assert.equal(a.length, 32);
  assert.match(a, /^[A-Z2-7]{32}$/);
  assert.notEqual(a, b);
});

test('otpauthUrl traz segredo, emissor e parâmetros do padrão', () => {
  const url = otpauthUrl({ secret: 'ABC234', email: 'admin@loja.com' });
  assert.match(url, /^otpauth:\/\/totp\/WatchModsBR%3Aadmin%40loja\.com\?/);
  assert.match(url, /secret=ABC234/);
  assert.match(url, /issuer=WatchModsBR/);
  assert.match(url, /digits=6/);
  assert.match(url, /period=30/);
});

test('token MFA vale só para o mesmo admin e expira', () => {
  const token = signMfaToken('user-1');
  assert.equal(verifyMfaToken(token, 'user-1'), true);
  assert.equal(verifyMfaToken(token, 'user-2'), false);
  assert.equal(verifyMfaToken(signMfaToken('user-1', -1000), 'user-1'), false);
});

test('token MFA rejeita assinatura alterada e formato inválido', () => {
  const token = signMfaToken('user-1');
  const [payload] = token.split('.');
  assert.equal(verifyMfaToken(`${payload}.assinatura-falsa`, 'user-1'), false);
  assert.equal(verifyMfaToken('sem-ponto', 'user-1'), false);
  assert.equal(verifyMfaToken(null, 'user-1'), false);
  assert.equal(verifyMfaToken(123, 'user-1'), false);
});

test('códigos de recuperação são 10, únicos e no formato XXXXX-XXXXX', () => {
  const codes = generateRecoveryCodes(10);
  assert.equal(codes.length, 10);
  assert.equal(new Set(codes).size, 10);
  for (const c of codes) assert.match(c, /^[0-9A-F]{5}-[0-9A-F]{5}$/);
});

test('hashRecoveryCode ignora caixa/espaços e não guarda o código', () => {
  const code = 'ABCDE-12345';
  const hash = hashRecoveryCode(code);
  assert.equal(hash, hashRecoveryCode(' abcde-12345 '));
  assert.match(hash, /^[0-9a-f]{64}$/);
  assert.notEqual(hash, hashRecoveryCode('ABCDE-12346'));
  assert.ok(!hash.includes('ABCDE'));
});

// --- Fluxo do serviço com banco em memória ---

function makeDb({ active = true, secret = null, enabledAt = null, codes = [] } = {}) {
  const state = {
    admin: { user_id: 'user-1', active, mfa_secret: secret, mfa_enabled_at: enabledAt },
    codes: codes.map((hash, i) => ({ id: i + 1, code_hash: hash, used_at: null }))
  };
  const query = async (sql, args = []) => {
    const s = sql.replace(/\s+/g, ' ').trim();
    if (s.startsWith('SELECT mfa_enabled_at, mfa_secret FROM admin_users')) {
      return { rows: state.admin.active ? [{ mfa_enabled_at: state.admin.mfa_enabled_at, mfa_secret: state.admin.mfa_secret }] : [] };
    }
    if (s.startsWith('SELECT mfa_enabled_at FROM admin_users')) {
      return { rows: state.admin.active ? [{ mfa_enabled_at: state.admin.mfa_enabled_at }] : [] };
    }
    if (s.startsWith('SELECT mfa_secret, mfa_enabled_at FROM admin_users')) {
      return { rows: state.admin.active ? [{ mfa_secret: state.admin.mfa_secret, mfa_enabled_at: state.admin.mfa_enabled_at }] : [] };
    }
    if (s.startsWith('UPDATE admin_users SET mfa_secret')) {
      state.admin.mfa_secret = args[1];
      return { rows: [] };
    }
    if (s.startsWith('UPDATE admin_users SET mfa_enabled_at')) {
      state.admin.mfa_enabled_at = new Date();
      return { rows: [] };
    }
    if (s.startsWith('DELETE FROM admin_recovery_codes')) {
      state.codes = [];
      return { rows: [] };
    }
    if (s.startsWith('INSERT INTO admin_recovery_codes')) {
      state.codes.push({ id: state.codes.length + 1, code_hash: args[1], used_at: null });
      return { rows: [] };
    }
    if (s.startsWith('UPDATE admin_recovery_codes SET used_at')) {
      const achado = state.codes.find((c) => c.code_hash === args[1] && !c.used_at);
      if (!achado) return { rows: [] };
      achado.used_at = new Date();
      return { rows: [{ id: achado.id }] };
    }
    throw new Error(`SQL não mapeado no fake: ${s}`);
  };
  return { query, state };
}

const codigoStatus = (promise) => promise.then(() => null, (e) => e.statusCode);

test('getMfaStatus: admin inativo não acessa', async () => {
  assert.equal(await codigoStatus(getMfaStatus('user-1', { db: makeDb({ active: false }) })), 403);
});

test('getMfaStatus: reflete ativado e pendente', async () => {
  assert.deepEqual(await getMfaStatus('user-1', { db: makeDb() }), { enabled: false, pendingSetup: true });
  assert.deepEqual(await getMfaStatus('user-1', { db: makeDb({ enabledAt: new Date() }) }), { enabled: true, pendingSetup: false });
});

test('startMfaSetup grava segredo e recusa admin que já tem MFA', async () => {
  const db = makeDb();
  const r = await startMfaSetup('user-1', 'admin@loja.com', { db });
  assert.match(r.otpauthUrl, /^otpauth:\/\/totp\//);
  assert.equal(db.state.admin.mfa_secret, r.secret);
  assert.equal(await codigoStatus(startMfaSetup('user-1', 'admin@loja.com', { db: makeDb({ enabledAt: new Date() }) })), 409);
});

test('confirmMfaSetup sem segredo e com código errado falha', async () => {
  assert.equal(await codigoStatus(confirmMfaSetup('user-1', '123456', { db: makeDb() })), 400);
  const db = makeDb({ secret: RFC_SECRET });
  assert.equal(await codigoStatus(confirmMfaSetup('user-1', '000000', { db })), 400);
  assert.equal(db.state.admin.mfa_enabled_at, null);
});

test('confirmMfaSetup ativa MFA, guarda hashes e devolve 10 códigos usáveis', async () => {
  const db = makeDb();
  const { secret } = await startMfaSetup('user-1', 'admin@loja.com', { db });
  const r = await confirmMfaSetup('user-1', totpNow(secret), { db });

  assert.equal(r.enabled, true);
  assert.equal(r.recoveryCodes.length, 10);
  assert.ok(db.state.admin.mfa_enabled_at);
  assert.equal(db.state.codes.length, 10);
  for (const c of db.state.codes) assert.ok(!r.recoveryCodes.includes(c.code_hash));
  assert.equal(verifyMfaToken(r.mfaToken, 'user-1'), true);
});

test('verifyMfa aceita TOTP válido e recusa código errado', async () => {
  const db = makeDb({ secret: RFC_SECRET, enabledAt: new Date() });
  const r = await verifyMfa('user-1', totpNow(RFC_SECRET), { db });
  assert.equal(r.ok, true);
  assert.equal(r.recoveryCodeUsed, undefined);
  assert.equal(await codigoStatus(verifyMfa('user-1', '000000', { db })), 400);
});

test('verifyMfa sem MFA configurado não deixa entrar', async () => {
  assert.equal(await codigoStatus(verifyMfa('user-1', '123456', { db: makeDb() })), 400);
});

test('código de recuperação vale uma vez só', async () => {
  const codes = generateRecoveryCodes(1);
  const db = makeDb({ secret: RFC_SECRET, enabledAt: new Date(), codes: [hashRecoveryCode(codes[0])] });

  const primeiro = await verifyMfa('user-1', codes[0].toLowerCase(), { db });
  assert.equal(primeiro.ok, true);
  assert.equal(primeiro.recoveryCodeUsed, true);

  assert.equal(await codigoStatus(verifyMfa('user-1', codes[0], { db })), 400);
});
