import { describe, it, expect } from 'vitest';
import {
  MOVEMENT_OPTIONS, normalizeMovement, parseCaseSizeMm, parseCaseSizeMmAll,
  PRICE_RANGES, SIZE_RANGES, rangeFor
} from '../../shared/catalog.js';

describe('normalizeMovement', () => {
  it('mantém os valores do enum', () => {
    for (const value of MOVEMENT_OPTIONS) expect(normalizeMovement(value)).toBe(value);
  });

  it('converte grafias legadas', () => {
    expect(normalizeMovement('  Automático  ')).toBe('Automático');
    expect(normalizeMovement('Automático (GMT)')).toBe('Automático');
    expect(normalizeMovement('Corda manual')).toBe('Corda Manual');
    expect(normalizeMovement('Meca-quartzo')).toBe('Meca-Quartz');
    expect(normalizeMovement('Quartzo (cronógrafo)')).toBe('Quartzo');
    expect(normalizeMovement('Solar (cronógrafo)')).toBe('Quartzo');
  });

  it('vazio ou desconhecido vira null', () => {
    expect(normalizeMovement('   ')).toBeNull();
    expect(normalizeMovement(null)).toBeNull();
    expect(normalizeMovement('Máquina a vapor')).toBeNull();
  });
});

describe('parseCaseSizeMm', () => {
  it('lê a primeira medida com vírgula ou ponto', () => {
    expect(parseCaseSizeMm('40 mm')).toBe(40);
    expect(parseCaseSizeMm('39,5 mm')).toBe(39.5);
    expect(parseCaseSizeMm('41.7mm')).toBe(41.7);
  });

  it('usa o primeiro tamanho quando há vários', () => {
    expect(parseCaseSizeMm('39 mm ou 42 mm')).toBe(39);
    expect(parseCaseSizeMm('32 mm x 50 mm')).toBe(32);
  });

  it('sem número vira null', () => {
    expect(parseCaseSizeMm('')).toBeNull();
    expect(parseCaseSizeMm(null)).toBeNull();
    expect(parseCaseSizeMm('médio')).toBeNull();
  });

  it('separa alternativas sem diferenciar caixa e ignora largura x altura', () => {
    expect(parseCaseSizeMmAll('39 mm OU 42 mm')).toEqual([39, 42]);
    expect(parseCaseSizeMmAll('37 mm ou 39,5 mm')).toEqual([37, 39.5]);
    expect(parseCaseSizeMmAll('32 mm x 50 mm')).toEqual([32]);
    expect(parseCaseSizeMmAll('40mm')).toEqual([40]);
  });
});

describe('faixas fixas', () => {
  it('não têm buracos nem sobreposição e cobrem os extremos', () => {
    for (const ranges of [PRICE_RANGES, SIZE_RANGES]) {
      for (let i = 1; i < ranges.length; i += 1) {
        expect(ranges[i].min).toBeGreaterThan(ranges[i - 1].max);
        expect(ranges[i - 1].max).not.toBeNull();
      }
      expect(ranges.at(-1).max).toBeNull();
    }
  });

  it('encontra a faixa do valor', () => {
    expect(rangeFor(SIZE_RANGES, 39.5).id).toBe('37-39');
    expect(rangeFor(SIZE_RANGES, 43).id).toBe('43-mais');
    expect(rangeFor(PRICE_RANGES, 279000).id).toBe('ate-5000');
    expect(rangeFor(PRICE_RANGES, 3490000).id).toBe('acima-25000');
    expect(rangeFor(SIZE_RANGES, null)).toBeNull();
  });
});
