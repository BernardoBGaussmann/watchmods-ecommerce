// src/api.js
// Cliente API para comunicação com o backend

import { getAccessToken } from './lib/supabase';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3333';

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
  const res = await fetch(`${API_BASE}/relogios`);
  if (!res.ok) throw new Error('Falha ao buscar catálogo');
  const data = await res.json();
  return data.relogios;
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
  const res = await fetch(`${API_BASE}/pedidos/${encodeURIComponent(pedidoId)}`, { headers });
  if (!res.ok) await throwApiError(res, 'Falha ao buscar pedido');
  return res.json();
}

/**
 * Busca o histórico de pedidos do cliente logado
 * @returns {Promise<Array>} Pedidos ordenados por data
 */
export async function fetchMyOrders() {
  const res = await fetch(`${API_BASE}/me/pedidos`, { headers: await authHeaders() });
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
  const res = await fetch(`${API_BASE}/pedidos`, {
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
