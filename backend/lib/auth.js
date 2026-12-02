// lib/auth.js
// Verificação do access token do Supabase Auth (JWKS remoto; HS256 só se houver secret)

import { createRemoteJWKSet, decodeProtectedHeader, jwtVerify } from 'jose';
import { env } from '../config/env.js';

const ISSUER = `${env.supabaseUrl}/auth/v1`;
const OPTIONS = { issuer: ISSUER, audience: 'authenticated' };

let jwks; // criado uma vez; o jose evita refetch a cada requisição

/** Token ausente/inválido vira 401 */
export class AuthError extends Error {
  constructor(message = 'Sessão expirada. Entre novamente.') {
    super(message);
    this.statusCode = 401;
  }
}

/**
 * Retorna o user_id (sub) do token, ou null sem header Authorization.
 * Header presente e inválido/expirado lança AuthError (401).
 */
export async function getAuthUserId(request) {
  const header = request.headers.authorization;
  if (!header) return null;

  const token = header.replace(/^Bearer\s+/i, '');
  try {
    // HS256 só quando o projeto ainda usa o JWT secret legado
    const key = env.supabaseJwtSecret && decodeProtectedHeader(token).alg === 'HS256'
      ? new TextEncoder().encode(env.supabaseJwtSecret)
      : (jwks ??= createRemoteJWKSet(new URL(`${ISSUER}/.well-known/jwks.json`)));

    const { payload } = await jwtVerify(token, key, OPTIONS);
    if (!payload.sub) throw new Error('token sem sub');
    return payload.sub;
  } catch {
    throw new AuthError();
  }
}
