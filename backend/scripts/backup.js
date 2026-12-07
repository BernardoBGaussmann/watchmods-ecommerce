import { buildBackup, sendBackupEmail } from '../services/backup.js';
import { pool } from '../db/pool.js';

const to = process.env.BACKUP_TO;
const backup = await buildBackup();
const result = await sendBackupEmail({ to, backup });
console.log('backup', { ...result, counts: backup.counts, generatedAt: backup.generatedAt });
await pool.end();
if (!result.sent) process.exit(1);
