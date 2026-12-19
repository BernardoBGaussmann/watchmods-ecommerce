// Vocabulário e faixas do catálogo: fonte única do frontend e do backend.
// Valores de preço em centavos; tamanho da caixa em milímetros.

/** Movimentos aceitos pelo admin e pelo filtro (enum fixo). */
export const MOVEMENT_OPTIONS = ['Automático', 'Quartzo', 'Corda Manual', 'Meca-Quartz'];

/** Opções do filtro: id estável na URL + rótulo + valor gravado no banco. */
export const MOVEMENT_FILTERS = [
  { id: 'automatico', label: 'Automático', value: 'Automático' },
  { id: 'quartzo', label: 'Quartzo', value: 'Quartzo' },
  { id: 'corda-manual', label: 'Corda Manual', value: 'Corda Manual' },
  { id: 'meca-quartz', label: 'Meca-Quartz', value: 'Meca-Quartz' }
];

/** Grafias legadas que ainda podem existir em importações antigas. */
const MOVEMENT_ALIASES = {
  'automático': 'Automático',
  'automatico': 'Automático',
  'automático (gmt)': 'Automático',
  'corda manual': 'Corda Manual',
  'meca-quartzo': 'Meca-Quartz',
  'meca-quartz': 'Meca-Quartz',
  'quartzo': 'Quartzo',
  'quartzo (cronógrafo)': 'Quartzo',
  'quartzo (cronografo)': 'Quartzo',
  'solar (cronógrafo)': 'Quartzo',
  'solar (cronografo)': 'Quartzo'
};

/** Normaliza um movimento livre para o enum; desconhecido vira null. */
export function normalizeMovement(value) {
  if (typeof value !== 'string') return null;
  const key = value.trim().toLowerCase();
  if (!key) return null;
  return MOVEMENT_ALIASES[key] ?? (MOVEMENT_OPTIONS.includes(value.trim()) ? value.trim() : null);
}

/**
 * Primeiro número da medida da caixa em mm ("39,5 mm" -> 39.5).
 * Medidas com mais de um tamanho ("39 mm ou 42 mm") usam o primeiro valor.
 */
export function parseCaseSizeMm(value) {
  return parseCaseSizeMmAll(value)[0] ?? null;
}

/**
 * Todos os tamanhos alternativos em mm ("39 mm ou 42 mm" -> [39, 42]).
 * Só separa por "ou": "32 mm x 50 mm" é largura x altura e usa só o primeiro.
 */
export function parseCaseSizeMmAll(value) {
  if (typeof value !== 'string') return [];
  const alternativas = value.split(/\s+ou\s+/i);
  const medidas = alternativas.map((parte) => {
    const match = parte.match(/\d+(?:[.,]\d+)?/);
    if (!match) return null;
    const mm = Number(match[0].replace(',', '.'));
    return Number.isFinite(mm) ? Math.round(mm * 10) / 10 : null;
  }).filter((mm) => mm !== null);
  return [...new Set(medidas)].sort((a, b) => a - b);
}

/** Opções de estilo (F2): ids estáveis usados na URL e no banco. */
export const STYLE_OPTIONS = [
  { id: 'esportivo', label: 'Esportivo' },
  { id: 'social', label: 'Social' },
  { id: 'mergulho', label: 'Mergulho' },
  { id: 'vintage', label: 'Vintage' },
  { id: 'campo', label: 'Campo' },
  { id: 'aviador', label: 'Aviador' },
  { id: 'casual', label: 'Casual' },
  { id: 'militar', label: 'Militar' },
  { id: 'racing', label: 'Racing' }
];

/** Opções de função (F2), revisadas por uma pessoa antes de gravar. */
export const FUNCTION_OPTIONS = [
  { id: 'cronografo', label: 'Cronógrafo' },
  { id: 'gmt', label: 'GMT' },
  { id: 'data', label: 'Data' },
  { id: 'dia-semana', label: 'Dia da semana' },
  { id: 'ponteiro-24h', label: 'Ponteiro 24h' },
  { id: 'reserva-marcha', label: 'Reserva de marcha' },
  { id: 'taquimetro', label: 'Taquímetro' },
  { id: 'fase-da-lua', label: 'Fase da lua' },
  { id: 'alarme', label: 'Alarme' }
];

/** Rótulo de uma opção controlada pelo id. */
export function optionLabel(options, id) {
  return options.find((o) => o.id === id)?.label ?? id;
}

/** Faixas fixas de preço (centavos), inclusive nos extremos. */
export const PRICE_RANGES = [
  { id: 'ate-5000', label: 'Até R$ 5.000', min: 0, max: 500000 },
  { id: '5001-10000', label: 'R$ 5.001 a R$ 10.000', min: 500001, max: 1000000 },
  { id: '10001-15000', label: 'R$ 10.001 a R$ 15.000', min: 1000001, max: 1500000 },
  { id: '15001-25000', label: 'R$ 15.001 a R$ 25.000', min: 1500001, max: 2500000 },
  { id: 'acima-25000', label: 'Acima de R$ 25.000', min: 2500001, max: null }
];

/** Faixas fixas de tamanho da caixa (mm). Máximos com 0,99 para acomodar medidas decimais. */
export const SIZE_RANGES = [
  { id: 'ate-36', label: 'Até 36 mm', min: 0, max: 36.99 },
  { id: '37-39', label: '37 a 39 mm', min: 37, max: 39.99 },
  { id: '40-42', label: '40 a 42 mm', min: 40, max: 42.99 },
  { id: '43-mais', label: '43 mm ou mais', min: 43, max: null }
];

/** Faixa que contém o valor, ou null quando fora de todas. */
export function rangeFor(ranges, value) {
  if (value === null || value === undefined) return null;
  return ranges.find((r) => value >= r.min && (r.max === null || value <= r.max)) ?? null;
}
