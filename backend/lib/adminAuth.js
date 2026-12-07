// lib/adminAuth.js
// Guard de admin: JWT Supabase válido + linha ativa em admin_users + MFA verificado

import { getAuthUserId } from './auth.js';
import { query } from '../db/pool.js';
import { verifyMfaToken } from './mfa.js';

export const httpError = (statusCode, message) =>
  Object.assign(new Error(message), { statusCode });

const findActiveAdmin = async (userId) => {
  const { rows } = await query(
    'SELECT role, active, mfa_enabled_at FROM admin_users WHERE user_id = $1 AND active = true',
    [userId]
  );
  return rows[0] ?? null;
};

/** Autentica admin (Supabase + ativo), sem exigir MFA verificado. */
export async function requireAdminAuth(request, { getUser = getAuthUserId, findAdmin = findActiveAdmin } = {}) {
  const userId = await getUser(request);
  if (!userId) throw httpError(401, 'Não autenticado');

  const admin = await findAdmin(userId);
  if (!admin?.active) throw httpError(403, 'Acesso restrito a administradores');

  return { userId, role: admin.role, active: true, mfaEnabled: Boolean(admin.mfa_enabled_at) };
}

/** 401 sem token/inválido; 403 logado mas não admin. 403 quando MFA não verificado. */
export async function requireAdmin(request, deps = {}) {
  const admin = await requireAdminAuth(request, deps);
  const checkMfa = deps.verifyMfa || ((token, userId) => verifyMfaToken(token, userId));
  const token = request.headers['x-admin-mfa'];
  const ok = checkMfa(token, admin.userId);
  if (!ok) throw httpError(403, 'MFA_REQUIRED');
  return admin;
}
