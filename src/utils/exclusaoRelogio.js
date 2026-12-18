/** Regras da exclusão definitiva de relógio, separadas da UI para testar sem DOM. */

/** Só habilita Excluir quando a API permite (inativo, sem pedidos nem movimentações). */
export function podeExcluirRelogio(watch) {
  return watch?.podeExcluir === true;
}

/** A confirmação digitada precisa ser o nome do relógio, ignorando espaços nas pontas. */
export function nomeConfirmaExclusao(digitado, nome) {
  return Boolean(nome) && String(digitado ?? '').trim() === String(nome).trim();
}

/** Mensagem do 200; avisa quando fotos ficaram no storage. */
export function mensagemExclusao(nome, resultado = {}) {
  const base = `"${nome}" excluído definitivamente.`;
  const falhas = Number(resultado.imagensComFalha) || 0;
  return falhas > 0
    ? `${base} ${falhas} foto(s) não puderam ser removidas do storage.`
    : base;
}

/** Mensagem objetiva da API (404/409) ou fallback para erro sem texto. */
export function mensagemErroExclusao(err) {
  return err?.message || 'Não foi possível excluir o relógio.';
}
