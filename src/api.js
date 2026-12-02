// src/api.js
// Cliente API para comunicação com o backend

import { getAccessToken } from './lib/supabase';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3333';

/** Cabeçalho Authorization quando existe sessão; vazio para visitante. */
async function authHeaders() {
  const token = await getAccessToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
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
 * Busca um pedido pelo id + e-mail (o e-mail funciona como chave de acesso)
 * @param {string} pedidoId
 * @param {string} email
 * @returns {Promise<Object>} Pedido confirmado
 */
export async function fetchOrder(pedidoId, email) {
  const headers = await authHeaders();
  // Logado: o backend usa o dono do token. Visitante: e-mail como chave.
  const query = !headers.Authorization && email ? `?email=${encodeURIComponent(email)}` : '';
  const res = await fetch(`${API_BASE}/pedidos/${encodeURIComponent(pedidoId)}${query}`, { headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(data.error || 'Falha ao buscar pedido');
    error.status = res.status;
    throw error;
  }
  return data;
}

/**
 * Busca o histórico de pedidos do cliente logado
 * @returns {Promise<Array>} Pedidos ordenados por data
 */
export async function fetchMyOrders() {
  const res = await fetch(`${API_BASE}/me/pedidos`, { headers: await authHeaders() });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(data.error || 'Falha ao buscar pedidos');
    error.status = res.status;
    throw error;
  }
  return data.pedidos;
}

/**
 * Envia pedido para o backend
 * @param {Object} payload - Dados do pedido
 * @returns {Promise<Object>} Pedido confirmado
 */
export async function createOrder(payload) {
  const res = await fetch(`${API_BASE}/pedidos`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(await authHeaders()) },
    body: JSON.stringify(payload)
  });
  const data = await res.json();
  if (!res.ok) {
    const error = new Error(data.error || data.errors?.join(', ') || 'Falha ao criar pedido');
    error.status = res.status;
    throw error;
  }
  return data;
}