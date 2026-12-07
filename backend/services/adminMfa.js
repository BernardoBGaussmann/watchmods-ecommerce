// services/adminMfa.js
// Setup/verificação MFA para admins

import { query } from '../db/pool.js';
import { erro } from './admin.js';
import { generateTotpSecret, otpauthUrl, verifyTotp, signMfaToken, generateRecoveryCodes, hashRecoveryCode } from '../lib/mfa.js';

export async function getMfaStatus(userId, { db } = {}) {
  const run = db ? (sql, args) => db.query(sql, args) : query;
  const { rows } = await run(
    'SELECT mfa_enabled_at, mfa_secret FROM admin_users WHERE user_id = $1 AND active = true',
    [userId]
  );
  const admin = rows[0];
  if (!admin) throw erro(403, 'Acesso restrito a administradores');
  return { enabled: Boolean(admin.mfa_enabled_at), pendingSetup: !admin.mfa_enabled_at };
}

export async function startMfaSetup(userId, email, { db } = {}) {
  const run = db ? (sql, args) => db.query(sql, args) : query;
  const { rows } = await run(
    'SELECT mfa_enabled_at FROM admin_users WHERE user_id = $1 AND active = true',
    [userId]
  );
  if (!rows[0]) throw erro(403, 'Acesso restrito a administradores');
  if (rows[0].mfa_enabled_at) throw erro(409, 'MFA já está ativado');

  const secret = generateTotpSecret();
  await run('UPDATE admin_users SET mfa_secret = $2 WHERE user_id = $1', [userId, secret]);
  return { otpauthUrl: otpauthUrl({ secret, email: email || userId }), secretMasked: `****${secret.slice(-4)}` };
}

export async function confirmMfaSetup(userId, code, { db } = {}) {
  const run = db ? (sql, args) => db.query(sql, args) : query;
  const { rows } = await run(
    'SELECT mfa_secret, mfa_enabled_at FROM admin_users WHERE user_id = $1 AND active = true',
    [userId]
  );
  const admin = rows[0];
  if (!admin) throw erro(403, 'Acesso restrito a administradores');
  if (admin.mfa_enabled_at) throw erro(409, 'MFA já está ativado');
  if (!admin.mfa_secret) throw erro(400, 'Inicie a configuração do MFA primeiro');
  if (!verifyTotp(admin.mfa_secret, code)) throw erro(400, 'Código inválido');

  const codes = generateRecoveryCodes(10);
  // replace recovery codes
  await run('DELETE FROM admin_recovery_codes WHERE user_id = $1', [userId]);
  for (const c of codes) {
    await run('INSERT INTO admin_recovery_codes (user_id, code_hash) VALUES ($1,$2)', [userId, hashRecoveryCode(c)]);
  }
  await run('UPDATE admin_users SET mfa_enabled_at = now() WHERE user_id = $1', [userId]);
  return { enabled: true, recoveryCodes: codes, mfaToken: signMfaToken(userId) };
}

export async function verifyMfa(userId, code, { db } = {}) {
  const run = db ? (sql, args) => db.query(sql, args) : query;
  const { rows } = await run(
    'SELECT mfa_secret, mfa_enabled_at FROM admin_users WHERE user_id = $1 AND active = true',
    [userId]
  );
  const admin = rows[0];
  if (!admin) throw erro(403, 'Acesso restrito a administradores');
  if (!admin.mfa_enabled_at || !admin.mfa_secret) throw erro(400, 'MFA não configurado');

  const normalized = String(code || '').trim().toUpperCase();
  if (verifyTotp(admin.mfa_secret, normalized)) {
    return { ok: true, mfaToken: signMfaToken(userId) };
  }

  const codeHash = hashRecoveryCode(normalized);
  const { rows: codes } = await run(
    `UPDATE admin_recovery_codes SET used_at = now()
     WHERE id = (SELECT id FROM admin_recovery_codes WHERE user_id = $1 AND code_hash = $2 AND used_at IS NULL LIMIT 1)
     RETURNING id`,
    [userId, codeHash]
  );
  if (codes[0]) return { ok: true, mfaToken: signMfaToken(userId), recoveryCodeUsed: true };

  throw erro(400, 'Código inválido');
}
