// lib/addresses.js
// Endereços salvos no navegador (localStorage). Não são enviados ao servidor.

const STORAGE_KEY = 'watchmodsbr_addresses';
const LAST_KEY = 'watchmodsbr_last_address';

const FIELDS = ['label', 'cep', 'street', 'number', 'complement', 'neighborhood', 'city', 'state'];

function makeId() {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `addr-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function writeAll(list) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Storage indisponível (modo privado cheio): a UI continua funcionando na sessão.
  }
}

/** Lê a lista salva; o endereço antigo do checkout serve só como fallback de leitura. */
function readAll() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(parsed) ? parsed.filter((item) => item?.id) : [];
  } catch {
    return [];
  }
}

/** Endereços salvos, com o principal primeiro. */
export function listAddresses() {
  return readAll();
}

/** Endereço usado para preencher o checkout: só o que foi salvo com opt-in. */
export function getDefaultAddress() {
  const list = readAll();
  return list.find((address) => address.principal) || list[0] || null;
}

/**
 * Cria ou atualiza um endereço.
 * @param {Object} address - Campos do endereço (pode incluir id para editar)
 * @param {boolean} makePrincipal - Torna este o endereço padrão do checkout
 */
export function saveAddress(address, makePrincipal = false) {
  const list = readAll();
  const id = address.id || makeId();
  const record = { id, ...Object.fromEntries(FIELDS.map((field) => [field, address[field] || ''])) };
  const index = list.findIndex((item) => item.id === id);

  if (index >= 0) list[index] = { ...list[index], ...record };
  else list.push(record);

  if (makePrincipal) {
    list.forEach((item) => { item.principal = item.id === id; });
  } else if (!list.some((item) => item.principal)) {
    list[0].principal = true;
  }

  writeAll(list);
  try {
    const last = { ...record };
    delete last.label;
    localStorage.setItem(LAST_KEY, JSON.stringify(last));
  } catch {
    // Ignora falha de storage; a lista principal já foi gravada.
  }
  return record;
}

/** Remove um endereço e garante que sempre exista um principal. */
export function removeAddress(id) {
  const list = readAll().filter((item) => item.id !== id);
  if (list.length > 0 && !list.some((item) => item.principal)) list[0].principal = true;
  writeAll(list);
  return list;
}

/** Define qual endereço preenche o checkout. */
export function setPrincipalAddress(id) {
  const list = readAll().map((item) => ({ ...item, principal: item.id === id }));
  writeAll(list);
  return list;
}

/** Apaga os dados locais do app neste navegador (endereços, último endereço e carrinho). */
export function forgetLocalData() {
  [STORAGE_KEY, LAST_KEY, 'watchmodsbr_cart'].forEach((key) => {
    try {
      localStorage.removeItem(key);
    } catch {
      // Storage indisponível: não há o que apagar.
    }
  });
}
