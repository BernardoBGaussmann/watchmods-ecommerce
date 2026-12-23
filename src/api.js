// src/api.js
// Cliente API para comunicação com o backend

import { getAccessToken } from './lib/supabase';

// Mesma origem no produção (Vercel); localhost:3333 no dev via proxy do Vite
const API_BASE = import.meta.env.VITE_API_URL || '';

/** Cabeçalho Authorization quando existe sessão; vazio para visitante. */
async function authHeaders() {
  const token = await getAccessToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

/** Erro do backend no formato { error } ou { errors: [] }. */
async function throwApiError(res, fallback) {
  const data = await res.json().catch(() => ({}));
  const error = new Error(data.error || data.errors?.join(', ') || fallback);
  error.status = res.status;
  throw error;
}

/**
 * Busca catálogo de relógios do backend
 * @returns {Promise<Array>} Lista de relógios
 */
export async function fetchWatches() {
  const res = await fetch(`${API_BASE}/api/relogios`);
  if (!res.ok) throw new Error('Falha ao buscar catálogo');
  const data = await res.json();
  return data.relogios;
}

/**
 * Busca as marcas do catálogo (público), com descrição e contagem de relógios.
 * @returns {Promise<Array>} Lista de marcas
 */
export async function fetchMarcas() {
  const res = await fetch(`${API_BASE}/api/marcas`);
  if (!res.ok) throw new Error('Falha ao buscar marcas');
  const data = await res.json();
  return data.marcas;
}

/**
 * Busca um pedido pelo id, com token de acesso ou JWT da sessão.
 * @param {string} pedidoId
 * @param {{ token?: string }} [options]
 * @returns {Promise<Object>} Pedido
 */
export async function fetchOrder(pedidoId, { token } = {}) {
  // Manda token e JWT juntos: se o token rotacionou, o dono logado ainda vê o pedido
  const headers = { ...(token ? { 'X-Order-Access-Token': token } : {}), ...(await authHeaders()) };
  const res = await fetch(`${API_BASE}/api/pedidos/${encodeURIComponent(pedidoId)}`, { headers });
  if (!res.ok) await throwApiError(res, 'Falha ao buscar pedido');
  return res.json();
}

/**
 * Busca o histórico de pedidos do cliente logado
 * @returns {Promise<Array>} Pedidos ordenados por data
 */
export async function fetchMyOrders() {
  const res = await fetch(`${API_BASE}/api/me/pedidos`, { headers: await authHeaders() });
  if (!res.ok) await throwApiError(res, 'Falha ao buscar pedidos');
  return (await res.json()).pedidos;
}

/**
 * Envia pedido para o backend com chave de idempotência da tentativa.
 * @param {Object} payload - Dados do pedido
 * @param {string} idempotencyKey - UUID reutilizado no retry da mesma tentativa
 * @returns {Promise<Object>} Pedido criado ou reaproveitado
 */
export async function createOrder(payload, idempotencyKey) {
  const res = await fetch(`${API_BASE}/api/pedidos`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Idempotency-Key': idempotencyKey,
      ...(await authHeaders()),
    },
    body: JSON.stringify(payload)
  });
  if (!res.ok) await throwApiError(res, 'Falha ao criar pedido');
  return res.json();
}

/** Monta a query string ignorando valores vazios. */
function query(params) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== '' && value !== undefined && value !== null) search.set(key, value);
  }
  return search.toString();
}

const MFA_TOKEN_KEY = 'admin_mfa_token';
/** localStorage só existe no navegador; em teste/SSR não há sessão. */
function mfaStore() { return typeof localStorage === 'undefined' ? null : localStorage; }
export function getMfaToken() { return mfaStore()?.getItem(MFA_TOKEN_KEY) || ''; }
export function setMfaToken(token) {
  const store = mfaStore();
  if (!store) return;
  if (token) store.setItem(MFA_TOKEN_KEY, token); else store.removeItem(MFA_TOKEN_KEY);
}

/** Requisição às rotas /api/admin/* com o Bearer do Supabase (nunca em localStorage). */
async function adminFetch(path, { method = 'GET', body, skipMfa = false } = {}) {
  const mfa = skipMfa ? '' : getMfaToken();
  const res = await fetch(`${API_BASE}/api/admin${path}`, {
    method,
    headers: {
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(await authHeaders()),
      ...(mfa ? { 'X-Admin-MFA': mfa } : {})
    },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    if (res.status === 403 && data.error === 'MFA_REQUIRED') setMfaToken('');
    const error = new Error(data.error || data.errors?.join(', ') || 'Falha na operação administrativa');
    error.status = res.status;
    if (data.requestId) error.requestId = data.requestId;
    const retryAfter = Number(res.headers.get('Retry-After'));
    if (Number.isFinite(retryAfter) && retryAfter > 0) error.retryAfter = retryAfter;
    throw error;
  }
  return res.status === 204 ? null : res.json();
}

/** GET /api/admin/me — libera a rota /admin quando role + active. */
export function adminMe() {
  return adminFetch('/me', { skipMfa: true });
}

export function adminMfaStatus() {
  return adminFetch('/mfa/status', { skipMfa: true });
}
export function adminMfaSetupStart() {
  return adminFetch('/mfa/setup/start', { method: 'POST', skipMfa: true });
}
export function adminMfaSetupConfirm(code) {
  return adminFetch('/mfa/setup/confirm', { method: 'POST', body: { code }, skipMfa: true });
}
export function adminMfaVerify(code) {
  return adminFetch('/mfa/verify', { method: 'POST', body: { code }, skipMfa: true });
}

/** GET /api/admin/dashboard — cards e listas "precisa de ação". */
export function getAdminDashboard() {
  return adminFetch('/dashboard');
}

export function adminRunBackup() {
  return adminFetch('/backup', { method: 'POST' });
}

export function adminListOrders({ status = '', q = '', page = 1, limit = 20 } = {}) {
  return adminFetch(`/pedidos?${query({ status, q, page, limit })}`);
}

export function adminGetOrder(publicId) {
  return adminFetch(`/pedidos/${encodeURIComponent(publicId)}`);
}

export function adminPayOrder(publicId) {
  return adminFetch(`/pedidos/${encodeURIComponent(publicId)}/pagar`, { method: 'POST' });
}

export function adminCancelOrder(publicId, { motivo, devolverEstoque }) {
  return adminFetch(`/pedidos/${encodeURIComponent(publicId)}/cancelar`, {
    method: 'POST',
    body: { motivo, devolverEstoque }
  });
}

export function adminReturnOrder(publicId, { motivo, voltarAoEstoque }) {
  return adminFetch(`/pedidos/${encodeURIComponent(publicId)}/devolver`, {
    method: 'POST',
    body: { motivo, voltarAoEstoque }
  });
}

export function adminShipOrder(publicId, { previsaoEntrega, observacao }) {
  return adminFetch(`/pedidos/${encodeURIComponent(publicId)}/enviar`, {
    method: 'POST',
    body: { previsaoEntrega, ...(observacao ? { observacao } : {}) }
  });
}

export function adminDeliverOrder(publicId) {
  return adminFetch(`/pedidos/${encodeURIComponent(publicId)}/entregar`, { method: 'POST' });
}

export function adminListWatches({ includeInactive = true, page = 1, limit = 20 } = {}) {
  return adminFetch(`/relogios?${query({ includeInactive, page, limit })}`);
}

export function adminCreateWatch(body) {
  return adminFetch('/relogios', { method: 'POST', body });
}

export function adminUpdateWatch(id, body) {
  return adminFetch(`/relogios/${encodeURIComponent(id)}`, { method: 'PATCH', body });
}

/** Exclusão definitiva; a API responde 409 quando ainda há pedidos ou movimentações. */
export function adminDeleteWatch(id) {
  return adminFetch(`/relogios/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export function adminAdjustStock(id, { delta, motivo }) {
  return adminFetch(`/relogios/${encodeURIComponent(id)}/estoque`, {
    method: 'POST',
    body: { delta, motivo }
  });
}

export function adminListAudit({ action = '', entityType = '', page = 1, limit = 20 } = {}) {
  return adminFetch(`/audit?${query({ action, entityType, page, limit })}`);
}

/** GET /api/admin/marcas — lista de marcas com contagem de relógios. */
export function listMarcas() {
  return adminFetch('/marcas');
}

export function createMarca({ name, logoSvg, description }) {
  const body = { name };
  if (logoSvg) body.logoSvg = logoSvg;
  if (description) body.description = description;
  return adminFetch('/marcas', { method: 'POST', body });
}

export function updateMarca(id, { name, logoSvg, description } = {}) {
  const body = {};
  if (name !== undefined) body.name = name;
  if (logoSvg !== undefined) body.logoSvg = logoSvg; // null remove a logo
  if (description !== undefined) body.description = description; // '' limpa o texto
  return adminFetch(`/marcas/${encodeURIComponent(id)}`, { method: 'PUT', body });
}

export function deleteMarca(id) {
  return adminFetch(`/marcas/${encodeURIComponent(id)}`, { method: 'DELETE' });
}