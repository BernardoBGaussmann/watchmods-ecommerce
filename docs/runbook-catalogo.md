# Runbook do catálogo (migrations e restore)

## Migrations aplicadas em produção

Projeto Supabase `spptqagiumbwchwvdquj`, em 2026-12-19:

- `013_catalog_normalization.sql`: movimento em enum fixo + `case_size_mm`.
- `014_case_size_variants.sql`: `case_size_mm_all` (multi-tamanho).
- `015_classification_fields.sql`: corrige o split de " ou " sem caixa (auditoria da 014), adiciona `styles`/`functions` e migra o Estilo existente.

Comando: `cd backend && node --env-file=.env scripts/migrate.js`

## Após qualquer restore de backup

Um backup anterior a 19/12/2026 traz movimentos em texto livre e não tem as colunas novas. Depois de restaurar:

1. Reaplique as migrations 013, 014 e 015 com o comando acima.
2. Confira: `select count(*) from watches where case_size_mm is null;` deve ser 0.
3. Confira: `select count(*) from (select id from watches where array_length(case_size_mm_all,1) > 1) x;` deve dar 40.
4. Confira: `select count(*) from watches where styles = '{}';` deve ser 0.
5. Não regrave `functions` a partir do texto: a classificação de função passa por revisão humana.

## Verificação de backup (19/12/2026)

- O que foi possível verificar pela conexão do banco: `archive_mode = on`, `wal_level = logical`, WAL sendo arquivado pelo wal-g (`pg_stat_archiver`: 412 segmentos, 0 falhas). Isso é compatível com PITR habilitado.
- O que NÃO foi possível verificar: retenção, janela de PITR e existência de um ponto de restore anterior a 19/12/2026. Isso é configuração do projeto Supabase e exige o painel ou a Management API (não temos token de gerenciamento).
- O usuário precisa conferir no painel do Supabase: projeto `spptqagiumbwchwvdquj` → Database → Backups / Point in Time Recovery, e ver se há um ponto anterior a 19/12/2026 (a 013 rodou por volta de 18:45 UTC desse dia). Não restaurar nada sem decisão do usuário.
- Também existe o workflow diário `.github/workflows/backup.yml` (JSON por e-mail), mas não é possível confirmar daqui uma execução específica anterior à 013.
