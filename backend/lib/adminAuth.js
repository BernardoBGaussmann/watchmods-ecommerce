// lib/adminAuth.js
// Guard de admin: JWT Supabase válido + linha ativa em admin_users

import { getAuthUserId } from './auth.js';
import { query } from '../db/pool.js';

export const httpError = (statusCode, message) =>
  Object.assign(new Error(message), { statusCode });

const findActiveAdmin = async (userId) => {
  const { rows } = await query(
    'SELECT role, active FROM admin_users WHERE user_id = $1 AND active = true',
    [userId]
  );
  return rows[0] ?? null;
};

/** 401 sem token/inválido; 403 logado mas não admin. */
export async function requireAdmin(request, { getUser = getAuthUserId, findAdmin = findActiveAdmin } = {}) {
  const userId = await getUser(request);
  if (!userId) throw httpError(401, 'Não autenticado');

  const admin = await findAdmin(userId);
  if (!admin?.active) throw httpError(403, 'Acesso restrito a administradores');

  return { userId, role: admin.role, active: true };
}
