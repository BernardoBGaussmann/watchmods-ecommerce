// scripts/seed-brands.js
// Semeia marcas (marcas.json + logos/*.svg) de forma idempotente, por slug.
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { query, close } from '../db/pool.js';
import { svgToLogoUrl, slugify } from '../services/brands.js';

async function run() {
  const base = process.argv[2] || process.env.MARCAS_DIR || join(homedir(), 'Downloads', 'marcas-relogios');
  const itens = JSON.parse(readFileSync(join(base, 'marcas.json'), 'utf8'));
  const resumo = { criadas: 0, atualizadas: 0, semLogo: 0 };

  try {
    for (const { marca, arquivo } of itens) {
      // Arquivo inválido (ex.: PNG salvo como texto) não pula a marca: entra sem logo
      // e o COALESCE nunca apaga uma logo já cadastrada.
      let logoUrl = null;
      try {
        logoUrl = svgToLogoUrl(readFileSync(resolve(base, arquivo), 'utf8'));
      } catch (e) {
        console.warn(`[seed-brands] "${marca}" sem logo: ${e.message}`);
        resumo.semLogo++;
      }

      const slug = slugify(marca);
      const { rows } = await query('SELECT id FROM brands WHERE slug = $1', [slug]);
      await query(
        `INSERT INTO brands (id, name, slug, logo_url) VALUES ($1, $2, $3, $4)
         ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name,
           logo_url = COALESCE(EXCLUDED.logo_url, brands.logo_url)`,
        [randomUUID(), marca.trim(), slug, logoUrl]
      );
      if (rows[0]) resumo.atualizadas++; else resumo.criadas++;
    }
    console.log(`[seed-brands] OK: ${resumo.criadas} criada(s), ${resumo.atualizadas} atualizada(s), ${resumo.semLogo} sem logo`);
  } finally {
    await close();
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  run().catch((e) => {
    console.error('[seed-brands] Falhou:', e.message);
    process.exit(1);
  });
}
