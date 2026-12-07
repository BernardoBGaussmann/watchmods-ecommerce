const PRAZOS = [
  { ufs: ['SC'], min: 1, max: 3 },
  { ufs: ['PR', 'RS', 'SP'], min: 2, max: 5 },
  { ufs: ['RJ', 'MG', 'ES'], min: 3, max: 6 },
  { ufs: ['DF', 'GO', 'MS', 'MT'], min: 5, max: 8 },
  { ufs: ['BA', 'SE', 'AL', 'PE', 'PB', 'RN', 'CE', 'PI', 'MA'], min: 7, max: 12 },
  { ufs: ['AC', 'AP', 'AM', 'PA', 'RO', 'RR', 'TO'], min: 8, max: 14 }
];

/** Prazo estimado (dias úteis) por UF. Origem: Florianópolis/SC. */
export function shippingEstimate(uf) {
  const code = String(uf || '').trim().toUpperCase();
  const faixa = PRAZOS.find((p) => p.ufs.includes(code));
  return faixa ? { min: faixa.min, max: faixa.max, uf: code } : null;
}
