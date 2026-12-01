// src/api.js
// Cliente API para comunicação com o backend

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3333';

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
  const res = await fetch(
    `${API_BASE}/pedidos/${encodeURIComponent(pedidoId)}?email=${encodeURIComponent(email)}`
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(data.error || 'Falha ao buscar pedido');
    error.status = res.status;
    throw error;
  }
  return data;
}

/**
 * Envia pedido para o backend
 * @param {Object} payload - Dados do pedido
 * @returns {Promise<Object>} Pedido confirmado
 */
export async function createOrder(payload) {
  const res = await fetch(`${API_BASE}/pedidos`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.errors?.join(', ') || 'Falha ao criar pedido');
  return data;
}