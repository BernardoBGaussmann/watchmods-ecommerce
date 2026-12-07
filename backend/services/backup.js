// services/backup.js
// Exporta tabelas principais e envia por e-mail (backup manual/diário)

import { query } from '../db/pool.js';

const TABLES = ['watches', 'orders', 'order_items', 'stock_movements', 'admin_audit_log', 'admin_users'];

async function exportTables(run) {
  const data = {};
  for (const table of TABLES) {
    const { rows } = await run(`SELECT * FROM ${table}`);
    data[table] = table === 'admin_users'
      ? rows.map(({ password_hash, ...rest }) => rest)
      : rows;
  }
  return data;
}

export async function buildBackup({ db } = {}) {
  const run = db ? (sql, args) => db.query(sql, args) : query;
  const data = await exportTables(run);
  const generatedAt = new Date().toISOString();
  const payload = { generatedAt, tables: data };
  const json = JSON.stringify(payload, null, 2);
  return {
    generatedAt,
    filename: `watchmods-backup-${generatedAt.slice(0, 10)}.json`,
    json,
    counts: Object.fromEntries(TABLES.map((t) => [t, data[t].length]))
  };
}

export async function sendBackupEmail({ to, backup, apiKey = process.env.RESEND_API_KEY, from = process.env.EMAIL_FROM || 'WatchModsBR <contato@bernardogaussmann.com.br>' } = {}) {
  if (!apiKey) return { sent: false, reason: 'missing_key' };
  if (!to) return { sent: false, reason: 'missing_to' };
  const attachment = Buffer.from(backup.json, 'utf8').toString('base64');
  const subject = `Backup WatchModsBR ${backup.generatedAt.slice(0, 10)}`;
  const text = `Backup gerado em ${backup.generatedAt}.\n\nRegistros: ${Object.entries(backup.counts).map(([k, v]) => `${k}: ${v}`).join(', ')}\n\nArquivo em anexo (JSON). Contém dados pessoais — trate como sensível.`;
  const html = `<p>Backup gerado em <strong>${backup.generatedAt}</strong>.</p><p>Registros: ${Object.entries(backup.counts).map(([k, v]) => `${k}: ${v}`).join(', ')}</p><p>Arquivo em anexo (JSON). Contém dados pessoais — trate como sensível.</p>`;

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from,
      to: [to],
      subject,
      html,
      text,
      attachments: [{ filename: backup.filename, content: attachment }]
    })
  });
  if (!res.ok) throw new Error(`Resend ${res.status}`);
  return { sent: true };
}
