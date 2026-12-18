import { describe, expect, it } from 'vitest';
import {
  MAX_TENTATIVAS_429,
  esperaRateLimit,
  filtrarItens,
  itensParaRetry,
  mensagemErro,
  montarJsonFalhas,
  podeSelecionarItem,
} from './loteImportacao.js';

const itens = [
  { index: 0, original: { modelo: 'A' }, resultado: null, erro: null, duplicado: null, selecionado: true },
  { index: 1, original: { modelo: 'B' }, resultado: null, erro: null, duplicado: 'Já existe no admin.', selecionado: false },
  { index: 2, original: { modelo: 'C' }, resultado: 'falha', erro: null, duplicado: null, selecionado: true, mensagem: 'Erro 500' },
  { index: 3, original: { modelo: 'D' }, resultado: 'cadastrado', erro: null, duplicado: null, selecionado: false },
  { index: 4, original: { modelo: 'E' }, resultado: null, erro: 'Preço inválido', duplicado: null, selecionado: false },
];

describe('filtrarItens', () => {
  it.each([
    ['todos', 5],
    ['validos', 1],
    ['existentes', 1],
    ['falhas', 1],
    ['cadastrados', 1],
  ])('%s -> %i item(ns)', (filtro, total) => {
    expect(filtrarItens(itens, filtro)).toHaveLength(total);
  });

  it('filtro desconhecido devolve tudo', () => {
    expect(filtrarItens(itens, 'outro')).toHaveLength(itens.length);
  });
});

describe('seleção e retry', () => {
  it('mantém falhas selecionáveis e bloqueia erros, duplicatas e cadastrados', () => {
    expect(podeSelecionarItem(itens[2])).toBe(true);
    expect(podeSelecionarItem(itens[1])).toBe(false);
    expect(podeSelecionarItem(itens[3])).toBe(false);
    expect(podeSelecionarItem(itens[4])).toBe(false);
    expect(podeSelecionarItem(itens[2], true)).toBe(false);
  });

  it('reenvia só falhas que continuam marcadas', () => {
    expect(itensParaRetry(itens).map((i) => i.index)).toEqual([2]);
    expect(itensParaRetry(itens.map((i) => (i.index === 2 ? { ...i, selecionado: false } : i)))).toEqual([]);
  });
});

describe('montarJsonFalhas', () => {
  it('exporta os itens originais que falharam, prontos para reimportar', () => {
    expect(JSON.parse(montarJsonFalhas(itens))).toEqual([{ modelo: 'C' }]);
  });

  it('devolve null sem falhas', () => {
    expect(montarJsonFalhas([itens[0]])).toBeNull();
  });
});

describe('esperaRateLimit', () => {
  it('usa Retry-After quando presente', () => {
    expect(esperaRateLimit({ status: 429, retryAfter: 5, message: '...' }, 0)).toBe(5000);
  });

  it('lê os segundos da mensagem da API', () => {
    expect(esperaRateLimit(Object.assign(new Error('Muitas requisições. Tente novamente em 7s.'), { status: 429 }), 0)).toBe(7000);
  });

  it('usa backoff exponencial sem tempo informado e desiste após o máximo', () => {
    expect(esperaRateLimit({ status: 429 }, 0)).toBe(2000);
    expect(esperaRateLimit({ status: 429 }, 1)).toBe(4000);
    expect(esperaRateLimit({ status: 429 }, MAX_TENTATIVAS_429)).toBeNull();
  });

  it('não repete outros erros', () => {
    expect(esperaRateLimit({ status: 500 }, 0)).toBeNull();
    expect(esperaRateLimit({ status: 400 }, 0)).toBeNull();
  });
});

describe('mensagemErro', () => {
  it('anexa o requestId do 500 quando vier', () => {
    expect(mensagemErro({ message: 'Erro interno do servidor', requestId: 'req-1' }))
      .toBe('Erro interno do servidor (requestId: req-1)');
  });

  it('sem requestId mantém só a mensagem', () => {
    expect(mensagemErro({ message: 'Campo muito longo: caseSize' })).toBe('Campo muito longo: caseSize');
    expect(mensagemErro(null)).toBe('Falha na API');
  });

  it('não polui erros de validação (4xx) com requestId', () => {
    expect(mensagemErro({ message: 'Já existe', status: 409, requestId: 'req-2' })).toBe('Já existe');
  });
});
