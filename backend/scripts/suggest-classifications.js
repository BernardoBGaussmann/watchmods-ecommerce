// scripts/suggest-classifications.js
// SUGERE Estilo/Função a partir do texto da ficha técnica. NUNCA grava no banco:
// a fila gerada é revisada por uma pessoa no admin antes de salvar.
//
// Uso: node --env-file=.env scripts/suggest-classifications.js [--out arquivo.json]

import { writeFileSync } from 'node:fs';
import { query, close } from '../db/pool.js';
import { FUNCTION_OPTIONS, STYLE_OPTIONS } from '../../shared/catalog.js';

const REGRAS_FUNCAO = [
  ['cronografo', /cron[oó]grafo|chronograph/i],
  ['gmt', /\bgmt\b|segundo fuso|ponteiro de 24|24 horas/i],
  ['data', /\bdata\b|\bdate\b|dia do mês/i],
  ['dia-semana', /dia da semana/i],
  ['ponteiro-24h', /24 horas|24h|ponteiro de 24/i],
  ['reserva-marcha', /reserva de marcha|power reserve/i],
  ['taquimetro', /taquim[eé]tr/i],
  ['fase-da-lua', /fase da lua|fases da lua|moon phase/i],
  ['alarme', /\balarme\b|\balarm\b/i]
];

const REGRAS_ESTILO = [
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

const rotulo = (opcoes, id) => opcoes.find((o) => o.id === id)?.label ?? id;

export function sugerir(texto) {
  const funcoes = REGRAS_FUNCAO.filter(([, re]) => re.test(texto)).map(([id]) => id);
  const estilos = REGRAS_ESTILO.filter(([, re]) => re.test(texto)).map(([id]) => id);
  return { funcoes, estilos };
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

  const itens = [...porRelogio.values()].map((w) => {
    const { funcoes, estilos } = sugerir(w.texto.join('\n'));
    return {
      id: w.id, name: w.name,
      stylesAtuais: w.styles, functionsAtuais: w.functions,
      stylesSugeridos: estilos.filter((id) => !w.styles.includes(id)),
      functionsSugeridas: funcoes.filter((id) => !w.functions.includes(id))
    };
  });

  const resumoFuncao = Object.fromEntries(FUNCTION_OPTIONS.map((o) => [o.id, itens.filter((i) => i.functionsSugeridas.includes(o.id)).length]));
  const resumoEstilo = Object.fromEntries(STYLE_OPTIONS.map((o) => [o.id, itens.filter((i) => i.stylesSugeridos.includes(o.id)).length]));
  const comSugestaoFuncao = itens.filter((i) => i.functionsSugeridas.length).length;
  const comAlgumaFuncao = itens.filter((i) => i.functionsAtuais.length > 0).length;

  console.log(`Relógios ativos: ${itens.length}`);
  console.log(`Com sugestão de função: ${comSugestaoFuncao}`);
  console.log(`Já classificados em função (revisados): ${comAlgumaFuncao}/${itens.length} | pendentes: ${itens.length - comAlgumaFuncao}`);
  console.log('Sugestões por função:', Object.fromEntries(Object.entries(resumoFuncao).map(([id, n]) => [rotulo(FUNCTION_OPTIONS, id), n])));
  console.log('Sugestões por estilo:', Object.fromEntries(Object.entries(resumoEstilo).map(([id, n]) => [rotulo(STYLE_OPTIONS, id), n])));

  const outIdx = process.argv.indexOf('--out');
  if (outIdx !== -1 && process.argv[outIdx + 1]) {
    const destino = process.argv[outIdx + 1];
    writeFileSync(destino, JSON.stringify({ geradoEm: new Date().toISOString(), resumoFuncao, resumoEstilo, itens }, null, 2));
    console.log(`Fila completa salva em ${destino}`);
  } else {
    console.log('Use --out arquivo.json para salvar a fila completa.');
  }
  await close();
}

run().catch(async (e) => {
  console.error('[suggest] Falhou:', e.message);
  await close().catch(() => {});
  process.exit(1);
});
