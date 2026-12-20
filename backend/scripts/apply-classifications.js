// scripts/apply-classifications.js
// Grava a decisão humana da fila revisada em watches.functions.
// Só usa functionsAprovadas (nunca functionsSugeridas) e só itens reviewed:true.
//
// Uso:
//   node --env-file=.env scripts/apply-classifications.js --fila ../fila-classificacao.json
//   node --env-file=.env scripts/apply-classifications.js --fila ../fila-classificacao.json --apply
//
// Sem --apply é dry-run: valida e mostra o que seria gravado, sem tocar no banco.

import { readFileSync } from 'node:fs';
import { getClient, close } from '../db/pool.js';
import { FUNCTION_OPTIONS } from '../../shared/catalog.js';

const arg = (nome) => {
  const idx = process.argv.indexOf(nome);
  return idx !== -1 ? process.argv[idx + 1] : undefined;
};

const caminho = arg('--fila');
const aplicar = process.argv.includes('--apply');
const forcado = process.argv.includes('--force');

if (!caminho) {
  console.error('Informe --fila caminho/para/fila-classificacao.json');
  process.exit(1);
}

const fila = JSON.parse(readFileSync(caminho, 'utf8'));
const itens = (fila.itens ?? []).filter((i) => i?.reviewed === true);

if (!itens.length) {
  console.error('Nenhum item reviewed:true na fila. Nada a fazer.');
  process.exit(1);
}

const semDecisao = itens.filter((i) => !Array.isArray(i.functionsAprovadas));
if (semDecisao.length) {
  console.error(`Itens revisados sem functionsAprovadas: ${semDecisao.map((i) => i.id).join(', ')}`);
  process.exit(1);
}

const validos = new Set(FUNCTION_OPTIONS.map((o) => o.id));
const foraDoVocabulario = itens.flatMap((i) => i.functionsAprovadas.filter((id) => !validos.has(id)).map((id) => `${i.id}:${id}`));
if (foraDoVocabulario.length) {
  console.error(`Valores fora do vocabulário: ${foraDoVocabulario.join(', ')}`);
  process.exit(1);
}

const comFuncao = itens.filter((i) => i.functionsAprovadas.length > 0);
const semFuncao = itens.length - comFuncao.length;
const mesmoConjunto = (a, b) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());

const client = await getClient();
try {
  const { rows } = await client.query('select id, functions from watches where id = any($1::text[])', [itens.map((i) => i.id)]);
  const atual = new Map(rows.map((r) => [r.id, r.functions ?? []]));
  const ausentes = itens.filter((i) => !atual.has(i.id));
  const divergentes = itens.filter((i) => atual.has(i.id) && !mesmoConjunto(atual.get(i.id), i.functionsAtuais ?? []));

  const desatualizada = ausentes.length > 0 || divergentes.length > 0;
  if (desatualizada) {
    console.error(`Fila desatualizada: ${ausentes.length} relógio(s) ausente(s) e ${divergentes.length} com functions diferente de functionsAtuais.`);
    for (const i of divergentes.slice(0, 10)) console.error(`- ${i.id} ${i.name}: banco=${JSON.stringify(atual.get(i.id))} fila=${JSON.stringify(i.functionsAtuais ?? [])}`);
    if (!forcado) console.error('Regere a fila ou use --force depois de conferir. Nada será gravado.');
    else console.error('--force: seguindo mesmo com divergência.');
  }

  console.log(`Revisados: ${itens.length} | com função: ${comFuncao.length} | revisados sem função: ${semFuncao}`);

  if (!aplicar) {
    console.log('Dry-run: nada foi gravado. Use --apply depois da aprovação.');
  } else if (desatualizada && !forcado) {
    console.log('Não gravado: a fila não bate com o banco.');
  } else {
    await client.query('begin');
    for (const item of itens) {
      await client.query('update watches set functions = $2::text[] where id = $1', [item.id, item.functionsAprovadas]);
    }
    await client.query('commit');
    console.log(`Gravado: ${itens.length} relógio(s), ${comFuncao.length} com função e ${semFuncao} sem função.`);
  }
} catch (e) {
  await client.query('rollback').catch(() => {});
  throw e;
} finally {
  client.release();
  await close();
}
