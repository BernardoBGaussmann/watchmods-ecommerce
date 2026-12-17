import { aplicarMascaraPreco } from './precoReais.js';
import { normalizarUrlsFotos } from './fotos.js';

export const SPEC_BLOCOS = ['GERAL', 'CAIXA', 'PROCEDENCIA', 'MOVIMENTO', 'MOSTRADOR_E_PULSEIRA'];

// Labels pré-definidos por bloco da ficha técnica
export const SPEC_LABELS_POR_BLOCO = {
  // Marca, Linha, Referência e Tamanho vêm dos campos do topo do formulário
  GERAL: ['Estilo', 'Função'],
  CAIXA: ['Material da caixa', 'Espessura', 'Lug-to-lug', 'Largura entre alças', 'Luneta', 'Coroa', 'Fundo', 'Vidro', 'Resistência à água', 'Peso'],
  PROCEDENCIA: ['Origem', 'Lançamento'],
  MOVIMENTO: ['Movimento', 'Calibre', 'Reserva de marcha', 'Frequência', 'Rubis', 'Indicações'],
  MOSTRADOR_E_PULSEIRA: ['Mostrador', 'Luminescência', 'Pulseira', 'Fecho'],
};

/** Esqueleto dos campos padrão da ficha técnica, na ordem dos blocos. */
export function criarSpecItemsBase() {
  return SPEC_BLOCOS.flatMap((block, blockIdx) =>
    SPEC_LABELS_POR_BLOCO[block].map((label, labelIdx) => ({ block, label, value: '', position: blockIdx * 100 + labelIdx }))
  );
}

const texto = (valor) => (valor == null ? '' : String(valor).trim());

/** "R$ 8.490", "R$ 8.490,50" ou número -> valor em reais (8490, 8490.5). */
export function precoParaNumero(valor) {
  if (typeof valor === 'number') return Number.isFinite(valor) ? valor : null;
  const s = String(valor ?? '').replace(/[^\d.,-]/g, '');
  if (!s) return null;
  // Com vírgula, o ponto é milhar; sem vírgula, só remove ponto antes de 3 dígitos
  const normalizado = s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s.replace(/\.(?=\d{3}(?:\D|$))/g, '');
  const numero = Number(normalizado);
  return Number.isFinite(numero) ? numero : null;
}

/** Preço do JSON -> máscara do formulário ("8.490,00"). */
export function precoParaMascara(valor) {
  const numero = precoParaNumero(valor);
  return numero == null ? '' : aplicarMascaraPreco(numero.toFixed(2).replace('.', ','));
}

// Campos já preenchidos no topo do formulário: não viram linhas extras da ficha
const CAMPOS_DO_TOPO = ['Marca', 'Linha', 'Referência', 'Tamanho'];
const normalizarChave = (s) => String(s ?? '').trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');

/** Preenche os specItems pelos labels (sem caixa/acento) e anexa chaves extras ao fim de GERAL. */
export function mesclarEspecificacoes(especificacoes, base) {
  const items = (base ?? []).map((s) => ({ ...s }));
  const extras = [];
  Object.entries(especificacoes ?? {}).forEach(([chave, valor]) => {
    const v = texto(valor);
    if (!v) return;
    const k = normalizarChave(chave);
    const alvo = items.find((s) => normalizarChave(s.label) === k);
    if (alvo) alvo.value = v;
    else if (!CAMPOS_DO_TOPO.some((c) => normalizarChave(c) === k)) extras.push({ block: 'GERAL', label: chave.trim(), value: v });
  });
  return [...items, ...extras.map((s, i) => ({ ...s, position: items.length + i }))];
}

/**
 * JSON de um relógio (objeto ou lista) -> campos do formulário.
 * Marca é buscada pelo nome; lote importa só o primeiro item.
 */
export function importarRelogioJson(dados, brands, specItemsBase = criarSpecItemsBase()) {
  const lista = Array.isArray(dados) ? dados : [dados];
  const item = lista[0];
  if (!item || typeof item !== 'object') return { erro: 'JSON vazio ou inválido.' };

  const nomeMarca = texto(item.marca);
  const marca = (Array.isArray(brands) ? brands : []).find((b) => texto(b.name).toLowerCase() === nomeMarca.toLowerCase());
  const avisos = [];
  if (nomeMarca && !marca) avisos.push(`Marca "${nomeMarca}" não encontrada; selecione manualmente.`);
  if (Array.isArray(dados) && lista.length > 1) avisos.push(`O arquivo tem ${lista.length} relógios; importei só o primeiro (lote virá depois).`);

  const esp = item.especificacoes && typeof item.especificacoes === 'object' ? item.especificacoes : {};
  const pegar = (chave) => {
    const k = Object.keys(esp).find((key) => key.trim().toLowerCase() === chave.toLowerCase());
    return k ? texto(esp[k]) : '';
  };
  const tamanho = texto(item.tamanho);
  const stock = Number(item.disponibilidade);
  const fotos = normalizarUrlsFotos(item.fotos);

  return {
    aviso: avisos.join(' ') || null,
    fields: {
      brandId: marca ? String(marca.id) : '',
      model: texto(item.modelo),
      description: texto(item.descricao),
      reference: texto(item.referencia),
      internalCode: texto(item.codigoInterno),
      size: tamanho,
      caseSize: tamanho,
      line: pegar('Linha'),
      movement: pegar('Movimento'),
      price: precoParaMascara(item.precoPix),
      stock: Number.isInteger(stock) && stock >= 0 ? stock : 0,
      fotos: fotos.length ? fotos : [''],
      specItems: mesclarEspecificacoes(esp, specItemsBase),
    },
  };
}
