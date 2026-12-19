import { aplicarMascaraPreco, precoReaisToCents } from './precoReais.js';
import { normalizarUrlsFotos, urlFotoValida } from './fotos.js';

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
/** Texto de exibição: trim e espaços internos colapsados ("38,5  mm" -> "38,5 mm"). */
const textoEspacos = (valor) => texto(valor).replace(/\s+/g, ' ');

/** Limites de texto do contrato da API, checados antes de enviar o lote. */
export const LIMITES_TEXTO = {
  model: 120,
  description: 5000,
  caseSize: 60,
  size: 60,
  movement: 60,
  internalCode: 60,
  reference: 60,
  line: 60,
  specLabel: 80,
  specValue: 200,
};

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
  const tamanho = textoEspacos(item.tamanho);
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

/** Campos do formulário -> payload de POST/PUT /relogios, com a mesma validação do modal. */
export function montarPayloadRelogio(fields, { isCreate } = {}) {
  const priceCents = precoReaisToCents(fields.price);
  const stock = Number(fields.stock);
  const images = normalizarUrlsFotos(fields.fotos);
  if (!fields.brandId || !texto(fields.model) || !texto(fields.caseSize)) return { erro: 'Selecione a marca e preencha modelo e caixa.' };
  if (!images.length) return { erro: 'Adicione ao menos uma foto.' };
  if (images.some((u) => !urlFotoValida(u) || u.length > 4096)) return { erro: 'Cada foto deve ser URL https:// ou data:image/ de até 4096 caracteres.' };
  if (priceCents === null) return { erro: 'Informe um preço válido em reais (ex.: 7.000,00).' };
  if (isCreate && (!Number.isInteger(stock) || stock < 0)) return { erro: 'Estoque deve ser inteiro ≥ 0.' };

  // Mesmos maxLength do schema da API: falha na prévia, não no meio do lote
  const longos = [];
  const checar = (rotulo, valor, max) => {
    const v = texto(valor);
    if (v.length > max) longos.push(`${rotulo} (${v.length}/${max})`);
  };
  checar('Modelo', fields.model, LIMITES_TEXTO.model);
  checar('Descrição', fields.description, LIMITES_TEXTO.description);
  checar('Caixa', fields.caseSize, LIMITES_TEXTO.caseSize);
  checar('Tamanho', fields.size, LIMITES_TEXTO.size);
  checar('Movimento', fields.movement, LIMITES_TEXTO.movement);
  checar('Código interno', fields.internalCode, LIMITES_TEXTO.internalCode);
  checar('Referência', fields.reference, LIMITES_TEXTO.reference);
  checar('Linha', fields.line, LIMITES_TEXTO.line);
  (fields.specItems ?? []).forEach((s, i) => {
    checar(`Rótulo da ficha ${i + 1}`, s.label, LIMITES_TEXTO.specLabel);
    checar(`Valor da ficha ${i + 1}`, s.value, LIMITES_TEXTO.specValue);
  });
  if (longos.length) return { erro: `Campo muito longo: ${longos.join(', ')}.` };

  const body = {
    brandId: fields.brandId,
    model: texto(fields.model),
    name: texto(fields.model),
    description: texto(fields.description),
    priceCents,
    caseSize: texto(fields.caseSize),
    reference: texto(fields.reference) || null,
    internalCode: texto(fields.internalCode) || null,
    size: texto(fields.size) || null,
    line: texto(fields.line) || null,
    images,
    imageUrl: images[0],
    featured: Boolean(fields.featured),
    movement: fields.movement || null,
    styles: Array.isArray(fields.styles) ? fields.styles : undefined,
    functions: Array.isArray(fields.functions) ? fields.functions : undefined,
    specItems: (fields.specItems ?? [])
      .filter((s) => texto(s.label) && texto(s.value))
      .map((s, idx) => ({ ...s, position: idx })),
  };
  if (isCreate) body.stock = stock;
  else body.active = Boolean(fields.active);
  return { body };
}

const chaveComparacao = (valor) => String(valor ?? '').trim().toLowerCase();

/**
 * JSON (lista ou objeto único) -> itens do lote com fields, payload, erro, aviso e duplicata.
 * `existentes` é a lista atual do admin: compara internalCode ou marca+modelo+referência.
 */
export function importarListaRelogiosJson(dados, brands, existentes = []) {
  const lista = Array.isArray(dados) ? dados : [dados];
  const marcaNome = (brandId) => (Array.isArray(brands) ? brands : []).find((b) => String(b.id) === String(brandId))?.name ?? '';

  const porCodigo = new Map();
  const porMarcaModeloRef = new Map();
  (Array.isArray(existentes) ? existentes : []).forEach((w) => {
    if (w?.internalCode) porCodigo.set(chaveComparacao(w.internalCode), w);
    const marca = w?.brand?.name ?? marcaNome(w?.brandId);
    if (marca && w?.model) porMarcaModeloRef.set(`${chaveComparacao(marca)}|${chaveComparacao(w.model)}|${chaveComparacao(w.reference)}`, w);
  });

  const vistosNoArquivo = new Map();
  return lista.map((item, index) => {
    const { fields, aviso, erro } = importarRelogioJson(item, brands);
    if (erro) return { index, original: item, fields: null, payload: null, erro, aviso: null, duplicado: null };
    const campos = { featured: false, active: true, ...fields };
    const { body, erro: erroPayload } = montarPayloadRelogio(campos, { isCreate: true });

    let duplicado = null;
    if (campos.internalCode) {
      const codigo = chaveComparacao(campos.internalCode);
      if (vistosNoArquivo.has(codigo)) duplicado = `Código interno repetido no arquivo (igual ao item ${vistosNoArquivo.get(codigo) + 1}).`;
      else vistosNoArquivo.set(codigo, index);
      if (!duplicado && porCodigo.has(codigo)) duplicado = 'Já existe um relógio com este código interno no admin.';
    } else if (campos.model) {
      const chave = `${chaveComparacao(marcaNome(campos.brandId))}|${chaveComparacao(campos.model)}|${chaveComparacao(campos.reference)}`;
      if (porMarcaModeloRef.has(chave)) duplicado = 'Já existe um relógio com esta marca, modelo e referência no admin.';
    }

    return { index, original: item, fields: campos, payload: erroPayload ? null : body, erro: erroPayload ?? null, aviso, duplicado };
  });
}
