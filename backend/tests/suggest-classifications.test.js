// Regras de sugestão de classificação (sem banco): importar não executa o script.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  sugerir, trechoQueCasou, amostrar, montarItem, gerarRelatorio,
  preservarRevisao, lerFila,
  AMOSTRA_PADRAO, AMOSTRA_POR_REGRA
} from '../scripts/suggest-classifications.js';

describe('sugerir', () => {
  it('GMT não duplica com ponteiro 24h', () => {
    const so24h = sugerir('Indicações: Ponteiro de 24 horas');
    assert.ok(so24h.funcoes.includes('ponteiro-24h'));
    assert.ok(!so24h.funcoes.includes('gmt'));

    assert.ok(sugerir('Indicações: GMT').funcoes.includes('gmt'));
    assert.ok(sugerir('Indicações: Segundo fuso').funcoes.includes('gmt'));
  });

  it('reconhece data, dia da semana, cronógrafo e alarme', () => {
    const r = sugerir('Indicações: Data, dia da semana, cronógrafo e alarme');
    assert.deepEqual(r.funcoes, ['cronografo', 'data', 'dia-semana', 'alarme']);
  });

  it('não sugere Data quando a ficha diz "sem data"', () => {
    assert.ok(!sugerir('Indicações: Horas, minutos e segundos (sem data)').funcoes.includes('data'));
    assert.ok(!sugerir('Indicações: Horas e minutos (sem  data)').funcoes.includes('data'));
    assert.ok(sugerir('Indicações: Horas e data').funcoes.includes('data'));
  });

  it('reconhece estilos sem acento e sem caixa', () => {
    const r = sugerir('Relógio de MERGULHO, estilo vintage');
    assert.ok(r.estilos.includes('mergulho'));
    assert.ok(r.estilos.includes('vintage'));
  });
});

describe('amostragem e relatório', () => {
  it('amostra de forma determinística, espalhada e inclui as pontas', () => {
    const lista = Array.from({ length: 216 }, (_, i) => i);
    const a = amostrar(lista, 20);
    assert.equal(a.length, 20);
    assert.equal(a[0], 0);
    assert.equal(a.at(-1), 215);
    assert.deepEqual(a, amostrar(lista, 20));
    assert.deepEqual(amostrar([1, 2], 20), [1, 2]);
  });

  it('usa 10 amostras por regra e 20 na regra Data', () => {
    const itens = Array.from({ length: 30 }, (_, i) => montarItem({
      id: `w${i}`, name: `Relógio ${i}`, styles: [], functions: [],
      texto: 'Indicações: Data'
    }));
    const relatorio = gerarRelatorio({ itens, geradoEm: '2026-01-01T00:00:00.000Z' });
    const blocoData = relatorio.split('## Função: Data')[1].split('## Função:')[0];
    const numeradas = blocoData.split('\n').filter((l) => /^\d+\./.test(l));
    assert.equal(numeradas.length, AMOSTRA_POR_REGRA.data);
    assert.equal(AMOSTRA_POR_REGRA.data, 20);
    assert.equal(AMOSTRA_PADRAO, 10);
    assert.match(relatorio, /Sem sugestão de função \(0\)/);
  });

  it('monta item não revisado com trecho da regra', () => {
    const item = montarItem({
      id: 'w1', name: 'X', styles: [], functions: [],
      texto: 'Indicações: Data e GMT'
    });
    assert.equal(item.reviewed, false);
    assert.deepEqual(item.functionsSugeridas, ['gmt', 'data']);
    assert.match(item.trechos.funcao.gmt, /GMT/);
  });

  it('trechoQueCasou devolve a linha que disparou a regra', () => {
    assert.equal(trechoQueCasou('Modelo: X\nIndicações: Data\nCaixa: 40 mm', /\bdata\b/i), 'Indicações: Data');
    assert.equal(trechoQueCasou('nada aqui', /\bgmt\b/i), '');
  });
});

describe('preservação da revisão', () => {
  it('regerar a fila não perde reviewed:true nem a decisão humana', () => {
    const anterior = {
      itens: [
        { id: 'w1', reviewed: true, reviewedAt: '2026-01-01', functionsAprovadas: ['gmt'] },
        { id: 'w2', reviewed: true, reviewedAt: '2026-01-01', functionsAprovadas: [] },
        { id: 'w3', reviewed: false, functionsAprovadas: ['data'] }
      ]
    };
    const novos = [
      { id: 'w1', name: 'A', reviewed: false, functionsSugeridas: ['gmt'] },
      { id: 'w2', name: 'B', reviewed: false, functionsSugeridas: [] },
      { id: 'w3', name: 'C', reviewed: false, functionsSugeridas: ['data'] },
      { id: 'w4', name: 'D', reviewed: false, functionsSugeridas: ['alarme'] }
    ];
    const fila = preservarRevisao(novos, anterior);
    assert.equal(fila[0].reviewed, true);
    assert.deepEqual(fila[0].functionsAprovadas, ['gmt']);
    assert.equal(fila[1].reviewed, true);
    assert.deepEqual(fila[1].functionsAprovadas, []);
    assert.equal(fila[2].reviewed, false);
    assert.equal(fila[2].functionsAprovadas, undefined);
    assert.equal(fila[3].reviewed, false);

    // Rodar de novo sobre a própria saída é idempotente.
    assert.deepEqual(preservarRevisao(fila, { itens: fila }), fila);
  });

  it('lerFila devolve null para arquivo ausente ou inválido', () => {
    assert.equal(lerFila('/caminho/que/nao/existe.json'), null);
  });
});
