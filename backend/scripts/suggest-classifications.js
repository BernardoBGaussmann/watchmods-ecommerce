// scripts/suggest-classifications.js
// SUGERE Estilo/Função a partir do texto da ficha técnica. NUNCA grava no banco:
// a fila gerada é revisada por uma pessoa no admin antes de salvar.
//
// Uso: node --env-file=.env scripts/suggest-classifications.js [--out fila.json] [--report revisao.md]

import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { query, close } from '../db/pool.js';
import { FUNCTION_OPTIONS, STYLE_OPTIONS } from '../../shared/catalog.js';

export const REGRAS_FUNCAO = [
  ['cronografo', /cron[oó]grafo|chronograph/i],
  // GMT é só o fuso extra: "24 horas" é o ponteiro de 24h, não um GMT.
  ['gmt', /\bgmt\b|segundo fuso/i],
  ['data', /\bdata\b|\bdate\b|dia do mês/i, /sem\s+data/i],
  ['dia-semana', /dia da semana/i],
  ['ponteiro-24h', /24 horas|24h|ponteiro de 24/i],
  ['reserva-marcha', /reserva de marcha|power reserve/i],
  ['taquimetro', /taquim[eé]tr/i],
  ['fase-da-lua', /fase da lua|fases da lua|moon phase/i],
  ['alarme', /\balarme\b|\balarm\b/i]
];

export const REGRAS_ESTILO = [
  ['mergulho', /mergulho|\bdive\b/i],
  ['esportivo', /esportivo|cron[oó]grafo|taquim[eé]tr/i],
  ['aviador', /aviador|piloto|\bflieger\b/i],
  ['campo', /\bcampo\b|\bfield\b/i],
  ['militar', /militar|military/i],
  ['racing', /racing|automobilismo/i],
  ['social', /\bsocial\b|\bdress\b|traje/i],
  ['vintage', /vintage|retr[oô]/i],
  ['casual', /casual/i]
];

// Revisão por regra: 10 fichas por padrão e 20 na regra Data (a mais ampla).
export const AMOSTRA_PADRAO = 10;
export const AMOSTRA_POR_REGRA = { data: 20 };

const rotulo = (opcoes, id) => opcoes.find((o) => o.id === id)?.label ?? id;

export function sugerir(texto) {
  const funcoes = REGRAS_FUNCAO.filter(([, re, negar]) => !!linhaQueCasou(texto, re, negar)).map(([id]) => id);
  const estilos = REGRAS_ESTILO.filter(([, re]) => re.test(texto)).map(([id]) => id);
  return { funcoes, estilos };
}

/** Primeira linha que casa a regra e não é uma negação (ex.: "sem data"). */
function linhaQueCasou(texto, re, negar = null) {
  return String(texto ?? '').split('\n')
    .find((l) => re.test(l) && !(negar && negar.test(l))) ?? '';
}

/** Linha da ficha que disparou a regra, para a pessoa conferir o contexto. */
export function trechoQueCasou(texto, re, limite = 180, negar = null) {
  const linha = linhaQueCasou(texto, re, negar);
  if (!linha) return '';
  return linha.length > limite ? `${linha.slice(0, limite - 3)}...` : linha;
}

/** Amostra determinística e espalhada pela lista (primeiro e último incluídos). */
export function amostrar(lista, n) {
  if (n <= 0) return [];
  if (lista.length <= n) return [...lista];
  const passo = (lista.length - 1) / (n - 1);
  return Array.from({ length: n }, (_, i) => lista[Math.round(i * passo)]);
}

export function montarItem(w) {
  const { funcoes, estilos } = sugerir(w.texto);
  const trechosFuncao = {};
  for (const [id, re, negar] of REGRAS_FUNCAO) {
    if (funcoes.includes(id)) trechosFuncao[id] = trechoQueCasou(w.texto, re, 180, negar);
  }
  const trechosEstilo = {};
  for (const [id, re] of REGRAS_ESTILO) {
    if (estilos.includes(id)) trechosEstilo[id] = trechoQueCasou(w.texto, re);
  }
  return {
    id: w.id,
    name: w.name,
    stylesAtuais: w.styles,
    functionsAtuais: w.functions,
    stylesSugeridos: estilos.filter((id) => !w.styles.includes(id)),
    functionsSugeridas: funcoes.filter((id) => !w.functions.includes(id)),
    trechos: { funcao: trechosFuncao, estilo: trechosEstilo },
    textoBase: w.texto,
    reviewed: false
  };
}

const lista = (ids, opcoes) => (ids.length ? ids.map((id) => rotulo(opcoes, id)).join(', ') : 'sem sugestão');

export function gerarRelatorio({ itens, geradoEm = new Date().toISOString() }) {
  const porRegra = (regras, campo) => regras.map(([id]) => ({
    id,
    total: itens.filter((i) => i[campo].includes(id)).length,
    amostra: amostrar(itens.filter((i) => i[campo].includes(id)), AMOSTRA_POR_REGRA[id] ?? AMOSTRA_PADRAO)
  }));

  const linhas = [
    '# Revisão das sugestões de classificação',
    '',
    `Gerado em ${geradoEm}. Nada foi gravado: esta fila é só para revisão humana.`,
    '',
    `- Relógios ativos: ${itens.length}`,
    `- Com sugestão de função: ${itens.filter((i) => i.functionsSugeridas.length).length}`,
    `- Sem sugestão de função (segunda passada): ${itens.filter((i) => !i.functionsSugeridas.length).length}`,
    `- Já classificados em função: ${itens.filter((i) => i.functionsAtuais.length > 0).length}/${itens.length}`,
    ''
  ];

  for (const regra of porRegra(REGRAS_FUNCAO, 'functionsSugeridas')) {
    linhas.push(`## Função: ${rotulo(FUNCTION_OPTIONS, regra.id)} (${regra.total} sugestões)`);
    linhas.push('');
    if (!regra.total) {
      linhas.push('Nenhum relógio casou com esta regra.');
      linhas.push('');
      continue;
    }
    linhas.push(`Amostra de ${regra.amostra.length} fichas para conferência:`);
    linhas.push('');
    regra.amostra.forEach((item, idx) => {
      linhas.push(`${idx + 1}. **${item.name}** (\`${item.id}\`)`);
      linhas.push(`   - trecho: ${item.trechos.funcao[regra.id] || '(sem trecho)'}`);
      linhas.push(`   - sugere: ${lista(item.functionsSugeridas, FUNCTION_OPTIONS)}`);
      linhas.push(`   - já tem: ${lista(item.functionsAtuais, FUNCTION_OPTIONS)}`);
    });
    linhas.push('');
  }

  linhas.push('## Estilo (resumo)');
  linhas.push('');
  linhas.push('O Estilo já foi migrado dos valores antigos; as regras abaixo são só apoio.');
  linhas.push('');
  for (const regra of porRegra(REGRAS_ESTILO, 'stylesSugeridos')) {
    linhas.push(`- ${rotulo(STYLE_OPTIONS, regra.id)}: ${regra.total} sugestões`);
  }
  linhas.push('');

  const semSugestao = itens.filter((i) => !i.functionsSugeridas.length);
  linhas.push(`## Sem sugestão de função (${semSugestao.length})`);
  linhas.push('');
  linhas.push('Segunda passada: ler o texto e classificar à mão.');
  linhas.push('');
  for (const item of semSugestao) {
    const texto = item.textoBase.replace(/\s+/g, ' ').trim();
    linhas.push(`- **${item.name}** (\`${item.id}\`)${texto ? `: ${texto.slice(0, 160)}${texto.length > 160 ? '...' : ''}` : ''}`);
  }
  linhas.push('');

  return linhas.join('\n');
}

async function run() {
  const { rows } = await query(`
    SELECT w.id, w.name, w.styles, w.functions, s.block, s.label, s.value
    FROM watches w
    LEFT JOIN spec_items s ON s.watch_id = w.id
      AND ((s.block = 'MOVIMENTO' AND s.label = 'Indicações')
        OR (s.block = 'GERAL' AND s.label IN ('Função', 'Estilo')))
    WHERE w.active = true
    ORDER BY w.id, s.position
  `);

  const porRelogio = new Map();
  for (const row of rows) {
    if (!porRelogio.has(row.id)) {
      porRelogio.set(row.id, {
        id: row.id, name: row.name,
        styles: row.styles ?? [], functions: row.functions ?? [],
        texto: []
      });
    }
    if (row.value) porRelogio.get(row.id).texto.push(`${row.label}: ${row.value}`);
  }

  const itens = [...porRelogio.values()].map((w) => montarItem({ ...w, texto: w.texto.join('\n') }));

  const resumoFuncao = Object.fromEntries(FUNCTION_OPTIONS.map((o) => [o.id, itens.filter((i) => i.functionsSugeridas.includes(o.id)).length]));
  const resumoEstilo = Object.fromEntries(STYLE_OPTIONS.map((o) => [o.id, itens.filter((i) => i.stylesSugeridos.includes(o.id)).length]));
  const comSugestaoFuncao = itens.filter((i) => i.functionsSugeridas.length).length;
  const comAlgumaFuncao = itens.filter((i) => i.functionsAtuais.length > 0).length;
  const geradoEm = new Date().toISOString();

  console.log(`Relógios ativos: ${itens.length}`);
  console.log(`Com sugestão de função: ${comSugestaoFuncao}`);
  console.log(`Já classificados em função (revisados): ${comAlgumaFuncao}/${itens.length} | pendentes: ${itens.length - comAlgumaFuncao}`);
  console.log('Sugestões por função:', Object.fromEntries(Object.entries(resumoFuncao).map(([id, n]) => [rotulo(FUNCTION_OPTIONS, id), n])));
  console.log('Sugestões por estilo:', Object.fromEntries(Object.entries(resumoEstilo).map(([id, n]) => [rotulo(STYLE_OPTIONS, id), n])));

  const arg = (nome) => {
    const idx = process.argv.indexOf(nome);
    return idx !== -1 ? process.argv[idx + 1] : undefined;
  };

  const destino = arg('--out');
  if (destino) {
    writeFileSync(destino, JSON.stringify({
      geradoEm,
      reviewed: false,
      regras: {
        funcao: REGRAS_FUNCAO.map(([id]) => id),
        estilo: REGRAS_ESTILO.map(([id]) => id)
      },
      resumoFuncao,
      resumoEstilo,
      itens
    }, null, 2));
    console.log(`Fila completa salva em ${destino}`);
  }

  const relatorio = arg('--report');
  if (relatorio) {
    writeFileSync(relatorio, gerarRelatorio({ itens, geradoEm }));
    console.log(`Relatório por regra salvo em ${relatorio}`);
  }

  if (!destino && !relatorio) console.log('Use --out fila.json e/ou --report revisao.md para salvar a revisão.');

  await close();
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  run().catch(async (e) => {
    console.error('[suggest] Falhou:', e.message);
    await close().catch(() => {});
    process.exit(1);
  });
}
