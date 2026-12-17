import { describe, it, expect } from 'vitest';
import { criarSpecItemsBase, importarRelogioJson, precoParaMascara, precoParaNumero } from './importarRelogioJson.js';

const BRANDS = [{ id: 'b1', name: 'Mido' }, { id: 'b2', name: 'Seiko' }];

const exemplo = {
  marca: '  mido ',
  modelo: 'Two Crowns Azul',
  referencia: 'M047.507.17.041.00',
  tamanho: '38,5 mm',
  codigoInterno: 'MW-123',
  precoPix: 'R$ 8.490',
  parcelamento: '12x de R$ 792,37 no cartão',
  disponibilidade: 10,
  especificacoes: { Linha: 'Two Crowns', Estilo: 'Esportivo', Função: null, Movimento: 'Automático', Calibre: 'Caliber 72' },
  descricao: null,
  fotos: ['https://a.jpg', '', 'https://b.jpg', 'https://a.jpg'],
};

describe('precoParaNumero / precoParaMascara', () => {
  it.each([
    ['R$ 8.490', 8490],
    ['R$ 8.490,50', 8490.5],
    ['R$ 1.234.567,89', 1234567.89],
    [8490, 8490],
  ])('%j -> %d', (entrada, esperado) => {
    expect(precoParaNumero(entrada)).toBe(esperado);
  });

  it('formata para a máscara do formulário', () => {
    expect(precoParaMascara('R$ 8.490')).toBe('8.490,00');
    expect(precoParaMascara('R$ 8.490,50')).toBe('8.490,50');
    expect(precoParaMascara(null)).toBe('');
  });
});

describe('importarRelogioJson', () => {
  it('mapeia o exemplo real para os campos do formulário', () => {
    const { fields, aviso, erro } = importarRelogioJson(exemplo, BRANDS);
    expect(erro).toBeUndefined();
    expect(aviso).toBeNull();
    expect(fields).toMatchObject({
      brandId: 'b1',
      model: 'Two Crowns Azul',
      description: '',
      reference: 'M047.507.17.041.00',
      internalCode: 'MW-123',
      size: '38,5 mm',
      caseSize: '38,5 mm',
      line: 'Two Crowns',
      movement: 'Automático',
      price: '8.490,00',
      stock: 10,
      fotos: ['https://a.jpg', 'https://b.jpg'],
    });
    const porLabel = Object.fromEntries(fields.specItems.map((s) => [s.label, s.value]));
    expect(porLabel.Calibre).toBe('Caliber 72');
    expect(porLabel['Função']).toBe('');
    expect(fields.specItems.some((s) => ['Marca', 'Linha', 'Referência', 'Tamanho'].includes(s.label))).toBe(false);
  });

  it('não duplica em GERAL os campos preenchidos no topo, mesmo sem acento', () => {
    const { fields } = importarRelogioJson({ marca: 'Mido', especificacoes: { Linha: 'X', Marca: 'Mido', Referencia: 'R1', Tamanho: '40mm' } }, BRANDS);
    expect(fields.line).toBe('X');
    expect(fields.specItems.some((s) => ['Marca', 'Linha', 'Referência', 'Tamanho'].includes(s.label))).toBe(false);
  });

  it('prefere a base recebida e anexa chaves extras ao fim de GERAL', () => {
    const base = criarSpecItemsBase();
    const { fields } = importarRelogioJson({ especificacoes: { 'Resistência à água': '100m', 'Novo Campo': 'x' } }, [], base);
    expect(fields.specItems.find((s) => s.label === 'Resistência à água').value).toBe('100m');
    const extra = fields.specItems.at(-1);
    expect(extra).toMatchObject({ block: 'GERAL', label: 'Novo Campo', value: 'x' });
  });

  it('avisa quando a marca não existe e mantém brandId vazio', () => {
    const { fields, aviso } = importarRelogioJson({ marca: 'Oris', modelo: 'X' }, BRANDS);
    expect(fields.brandId).toBe('');
    expect(aviso).toContain('Oris');
  });

  it('importa só o primeiro relógio de uma lista e avisa', () => {
    const { fields, aviso } = importarRelogioJson([{ modelo: 'A' }, { modelo: 'B' }], BRANDS);
    expect(fields.model).toBe('A');
    expect(aviso).toContain('2 relógios');
  });

  it('rejeita JSON vazio ou inválido', () => {
    expect(importarRelogioJson([], BRANDS).erro).toBeTruthy();
    expect(importarRelogioJson(null, BRANDS).erro).toBeTruthy();
    expect(importarRelogioJson('texto', BRANDS).erro).toBeTruthy();
  });

  it('usa [""] quando não há fotos e estoque 0 quando disponibilidade é inválida', () => {
    const { fields } = importarRelogioJson({ modelo: 'X', disponibilidade: -2 }, BRANDS);
    expect(fields.fotos).toEqual(['']);
    expect(fields.stock).toBe(0);
  });
});
