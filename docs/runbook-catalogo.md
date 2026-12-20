# Runbook do catálogo (migrations e restore)

## Migrations aplicadas em produção

Projeto Supabase `spptqagiumbwchwvdquj`, em 2026-12-19:

- `013_catalog_normalization.sql`: movimento em enum fixo + `case_size_mm`.
- `014_case_size_variants.sql`: `case_size_mm_all` (multi-tamanho).
- `015_classification_fields.sql`: corrige o split de " ou " sem caixa (auditoria da 014), adiciona `styles`/`functions` e migra o Estilo existente.

Comando: `cd backend && node --env-file=.env scripts/migrate.js`

## Fila de revisão de Estilo/Função (auditoria)

A fila revisada em `/Users/bernardogaussmann/OpenBot/Shared/watchmods-revisao/fila-classificacao.json` é a auditoria do processo de revisão. Cada relógio revisado tem `reviewed: true` e `functionsAprovadas` (decisão final; `[]` = revisado **sem** função, não é "não revisado").

- Não sobrescreva nem regenere a auditoria por cima. Para gerar uma fila nova, use outro caminho de saída.
- O script `suggest-classifications.js --out` preserva por id `reviewed`, `reviewedAt`, `reviewedBy`, `functionsAprovadas` e `nota` do arquivo de destino. Ainda assim, uma fila não revisada não deve substituir a revisada.
- A gravação no banco é feita por `backend/scripts/apply-classifications.js` (dry-run por padrão; `--apply` grava) e lê `functionsAprovadas`, nunca `functionsSugeridas`.
- Preserve a fila revisada junto do backup. Depois de um restore, reaplique as migrations e restaure a fila.

## Grupo FUNÇÃO público (rollback)

O grupo FUNÇÃO está ligado por `FUNCTION_FILTER_PUBLIC = true` em `src/lib/catalogFilters.js`.

- Rollback: voltar a flag para `false` e fazer o deploy do front. O grupo sai da barra lateral e da gaveta, e `funcao` deixa de ser lida da URL. O banco não muda.
- O estado "revisado" (inclusive "revisado sem função") vive só no JSON de auditoria `fila-classificacao.json`, em `Shared/watchmods-revisao/`, não no banco. `watches.functions` guarda apenas a classificação final.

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
