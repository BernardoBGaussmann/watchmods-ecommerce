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

function readLastAddress() {
  try {
    const value = JSON.parse(localStorage.getItem(LAST_KEY) || 'null');
    return value?.cep ? value : null;
  } catch {
    return null;
  }
}

function writeAll(list) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Storage indisponível (modo privado cheio): a UI continua funcionando na sessão.
  }
}

/** Lê a lista e migra o endereço antigo salvo pelo checkout, se ainda não houver lista. */
function readAll() {
  let list = [];
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    if (Array.isArray(parsed)) list = parsed.filter((item) => item?.id);
  } catch {
    list = [];
  }

  if (list.length === 0) {
    const last = readLastAddress();
    if (last) {
      list = [{ ...last, id: makeId(), principal: true, label: 'Endereço salvo' }];
      writeAll(list);
    }
  }

  return list;
}

/** Endereços salvos, com o principal primeiro. */
export function listAddresses() {
  return readAll();
}

/** Endereço usado para preencher o checkout: o principal ou o primeiro da lista. */
export function getDefaultAddress() {
  const list = readAll();
  return list.find((address) => address.principal) || list[0] || readLastAddress();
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
