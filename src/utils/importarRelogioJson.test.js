import { describe, it, expect } from 'vitest';
import { LIMITES_TEXTO, criarSpecItemsBase, importarListaRelogiosJson, importarRelogioJson, montarPayloadRelogio, precoParaMascara, precoParaNumero } from './importarRelogioJson.js';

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

const camposValidos = {
  brandId: 'b1',
  model: ' Mido X ',
  caseSize: '40mm',
  price: '8.490,00',
  stock: 2,
  fotos: ['https://a.jpg'],
  featured: true,
  movement: 'Automático',
  specItems: [{ block: 'GERAL', label: 'Estilo', value: 'Esportivo' }, { block: 'GERAL', label: 'Função', value: '' }],
};

describe('montarPayloadRelogio', () => {
  it('monta o payload de criação com specItems válidos e reindexados', () => {
    const { body, erro } = montarPayloadRelogio(camposValidos, { isCreate: true });
    expect(erro).toBeUndefined();
    expect(body).toMatchObject({
      brandId: 'b1',
      model: 'Mido X',
      name: 'Mido X',
      priceCents: 849000,
      images: ['https://a.jpg'],
      imageUrl: 'https://a.jpg',
      stock: 2,
      featured: true,
      movement: 'Automático',
    });
    expect(body.specItems).toEqual([{ block: 'GERAL', label: 'Estilo', value: 'Esportivo', position: 0 }]);
  });

  it('na edição envia active e não exige nem envia estoque', () => {
    const { body } = montarPayloadRelogio({ ...camposValidos, active: false, stock: '' }, { isCreate: false });
    expect(body.active).toBe(false);
    expect(body).not.toHaveProperty('stock');
  });

  it('envia estilos e funções controlados', () => {
    const { body } = montarPayloadRelogio({ ...camposValidos, styles: ['mergulho'], functions: ['gmt', 'data'] }, { isCreate: true });
    expect(body.styles).toEqual(['mergulho']);
    expect(body.functions).toEqual(['gmt', 'data']);
  });

  it.each([
    [{ brandId: '' }, 'marca'],
    [{ model: '  ' }, 'modelo'],
    [{ caseSize: '' }, 'caixa'],
    [{ price: '' }, 'preço'],
    [{ fotos: [] }, 'foto'],
    [{ fotos: ['http://x.jpg'] }, 'foto'],
    [{ stock: -1 }, 'estoque'],
  ])('valida %#', (override, trecho) => {
    const { erro } = montarPayloadRelogio({ ...camposValidos, ...override }, { isCreate: true });
    expect(erro.toLowerCase()).toContain(trecho);
  });
});

describe('importarListaRelogiosJson', () => {
  const valido = { marca: 'Mido', modelo: 'X', tamanho: '40mm', precoPix: 'R$ 1.000', disponibilidade: 1, fotos: ['https://a.jpg'] };

  it('mapeia a lista com válidos e inválidos sem abortar', () => {
    const itens = importarListaRelogiosJson([valido, { ...valido, precoPix: null }], BRANDS);
    expect(itens).toHaveLength(2);
    expect(itens[0]).toMatchObject({ index: 0, erro: null, payload: { brandId: 'b1', priceCents: 100000, stock: 1 } });
    expect(itens[1].payload).toBeNull();
    expect(itens[1].erro).toContain('preço');
  });

  it('aceita objeto único', () => {
    const itens = importarListaRelogiosJson(valido, BRANDS);
    expect(itens).toHaveLength(1);
    expect(itens[0].payload.name).toBe('X');
  });

  it('lista vazia não gera itens', () => {
    expect(importarListaRelogiosJson([], BRANDS)).toEqual([]);
  });

  it('marca desconhecida vira erro com aviso', () => {
    const [item] = importarListaRelogiosJson({ ...valido, marca: 'Oris' }, BRANDS);
    expect(item.payload).toBeNull();
    expect(item.aviso).toContain('Oris');
  });

  it('sinaliza código interno repetido dentro do próprio arquivo', () => {
    const itens = importarListaRelogiosJson([{ ...valido, codigoInterno: 'MW-1' }, { ...valido, codigoInterno: 'MW-1' }], BRANDS);
    expect(itens[0].duplicado).toBeNull();
    expect(itens[1].duplicado).toContain('repetido no arquivo');
    expect(itens[1].duplicado).toContain('item 1');
  });

  it('sinaliza código interno que já existe no admin', () => {
    const existentes = [{ id: 'w1', internalCode: ' MW-9 ', model: 'Outro', reference: 'R9' }];
    const [item] = importarListaRelogiosJson({ ...valido, codigoInterno: 'mw-9' }, BRANDS, existentes);
    expect(item.duplicado).toContain('código interno');
  });

  it('sem código interno compara marca, modelo e referência com os existentes', () => {
    const existentes = [{ id: 'w1', brandId: 'b1', model: ' X ', reference: 'R1' }];
    const [item] = importarListaRelogiosJson({ ...valido, referencia: 'R1' }, BRANDS, existentes);
    expect(item.duplicado).toContain('marca, modelo e referência');
  });

  it('não marca duplicado quando o código interno é diferente', () => {
    const existentes = [{ id: 'w1', internalCode: 'MW-1' }];
    const [item] = importarListaRelogiosJson({ ...valido, codigoInterno: 'MW-2' }, BRANDS, existentes);
    expect(item.duplicado).toBeNull();
  });
});

describe('limites e normalização do JSON', () => {
  it('normaliza espaços internos do tamanho', () => {
    const { fields } = importarRelogioJson({ modelo: 'X', tamanho: '  38,5   mm ' }, BRANDS);
    expect(fields.size).toBe('38,5 mm');
    expect(fields.caseSize).toBe('38,5 mm');
  });

  it('aceita textos no limite e rejeita acima do maxLength da API', () => {
    expect(montarPayloadRelogio({ ...camposValidos, caseSize: 'x'.repeat(LIMITES_TEXTO.caseSize) }, { isCreate: true }).erro).toBeUndefined();
    const { erro } = montarPayloadRelogio({ ...camposValidos, caseSize: 'x'.repeat(LIMITES_TEXTO.caseSize + 1) }, { isCreate: true });
    expect(erro).toContain('Caixa');
    expect(erro).toContain(`${LIMITES_TEXTO.caseSize + 1}/${LIMITES_TEXTO.caseSize}`);
  });

  it('valida também os valores da ficha técnica', () => {
    const specItems = [{ block: 'GERAL', label: 'Estilo', value: 'v'.repeat(LIMITES_TEXTO.specValue + 1) }];
    const { erro } = montarPayloadRelogio({ ...camposValidos, specItems }, { isCreate: true });
    expect(erro).toContain('Valor da ficha 1');
  });
});
