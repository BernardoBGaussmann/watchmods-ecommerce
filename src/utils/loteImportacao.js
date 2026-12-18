/** Regras do cadastro em lote (filtros, retry, exportação e backoff), sem DOM. */

export const FILTROS_LOTE = [
  { id: 'todos', rotulo: 'Todos' },
  { id: 'validos', rotulo: 'Válidos' },
  { id: 'existentes', rotulo: 'Já existentes' },
  { id: 'falhas', rotulo: 'Falhas' },
  { id: 'cadastrados', rotulo: 'Cadastrados' },
];

/** Itens visíveis para cada filtro de status da tabela. */
export function filtrarItens(itens, filtro) {
  const lista = Array.isArray(itens) ? itens : [];
  switch (filtro) {
    case 'validos': return lista.filter((i) => !i.erro && !i.duplicado && !i.resultado);
    case 'existentes': return lista.filter((i) => Boolean(i.duplicado));
    case 'falhas': return lista.filter((i) => i.resultado === 'falha');
    case 'cadastrados': return lista.filter((i) => i.resultado === 'cadastrado');
    default: return lista;
  }
}

/** Checkbox: falhas continuam selecionáveis; erros, duplicatas e já cadastrados não. */
export function podeSelecionarItem(item, enviando = false) {
  if (enviando || !item) return false;
  return !item.erro && !item.duplicado && item.resultado !== 'cadastrado';
}

/** Falhas marcadas para reenviar (não repete os já cadastrados). */
export function itensParaRetry(itens) {
  return (Array.isArray(itens) ? itens : []).filter((i) => i.resultado === 'falha' && i.selecionado);
}

/** JSON reimportável só com os itens que falharam; null quando não há falhas. */
export function montarJsonFalhas(itens) {
  const falhas = (Array.isArray(itens) ? itens : [])
    .filter((i) => i.resultado === 'falha')
    .map((i) => i.original ?? i.payload)
    .filter((v) => v != null);
  return falhas.length ? JSON.stringify(falhas, null, 2) : null;
}

export const MAX_TENTATIVAS_429 = 4;

/**
 * Espera em ms antes de repetir um 429, ou null quando não deve repetir.
 * Usa Retry-After, a mensagem da API ("... em 7s") ou backoff exponencial.
 */
export function esperaRateLimit(err, tentativa = 0) {
  if (err?.status !== 429 || tentativa >= MAX_TENTATIVAS_429) return null;
  const retryAfter = Number(err.retryAfter);
  if (Number.isFinite(retryAfter) && retryAfter > 0) return Math.min(retryAfter, 60) * 1000;
  const daMensagem = Number(String(err.message ?? '').match(/(\d+)\s*s/)?.[1]);
  if (Number.isFinite(daMensagem) && daMensagem > 0) return Math.min(daMensagem, 60) * 1000;
  return Math.min(2 ** tentativa * 2000, 30000);
}

/** Mensagem da API com requestId quando o erro for de servidor (5xx). */
export function mensagemErro(err) {
  const base = err?.message || 'Falha na API';
  const doServidor = err?.status == null || err.status >= 500;
  return err?.requestId && doServidor ? `${base} (requestId: ${err.requestId})` : base;
}
