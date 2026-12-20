# Filtros do catálogo - F0 (auditoria e normalização)

Data: 2026-12-19 · Base: 373 relógios ativos (todos com ficha técnica)

## 1. Inventário do banco

| Grupo | Dado | Situação |
|---|---|---|
| Marca | `brand_id` | 373/373 preenchidos, 14 marcas distintas |
| Preço | `price_cents` | 373/373 preenchidos, de R$ 2.790 a R$ 34.900 |
| Movimento | `movement` | 7 grafias livres, normalizadas para 4 valores |
| Tamanho | `case_size` | 29 grafias livres; 40 relógios citam mais de um tamanho |
| Estilo | `spec_items` bloco GERAL, rótulo Estilo | 373/373 preenchidos (texto livre, 6 valores) |
| Função | `spec_items` bloco GERAL, rótulo Função | 85/373 preenchidos (texto livre, 4 valores) |
| Indicações | `spec_items` bloco MOVIMENTO | 359 linhas com descrição detalhada das funções |
| Ficha técnica | `spec_items` | 373/373 relógios |

### Movimento depois da normalização (migration 013)

| Valor final | Antes | Qtd |
|---|---|---|
| Automático | Automático; Automático (GMT) | 275 |
| Corda Manual | Corda manual | 49 |
| Quartzo | Quartzo; Quartzo (cronógrafo); Solar (cronógrafo) | 30 |
| Meca-Quartz | Meca-quartzo | 19 |

O detalhe (GMT, cronógrafo, solar) continua na ficha técnica; o campo do filtro usa o enum de 4 opções do admin.

### Tamanho

`case_size_mm` (numérico, 1 casa) preenchido para 373/373, de 32 a 44 mm. O texto original de `case_size` é preservado para exibição. Em medidas com mais de um tamanho ("39 mm ou 42 mm"), o filtro usa o primeiro valor listado; os 40 casos devem ser revisados se o time quiser que o relógio apareça em todas as faixas.

## 2. Vocabulário proposto (aguarda aprovação do PO)

### Estilo (9)

Esportivo, Social, Mergulho, Vintage, Campo, Aviador, Casual, Militar, Racing.

Já existem no banco: Esportivo (100), Social (81), Mergulho (79), Vintage (58), Campo (43), Aviador (12). Novos: Casual, Militar, Racing.

### Função (9)

Cronógrafo, GMT, Data, Dia da semana, Ponteiro 24h, Reserva de marcha, Taquímetro, Fase da lua, Alarme.

Já existem no banco: Cronógrafo (43), GMT (29), Data grande (11), Reserva de marcha (2). As indicações da ficha técnica citam ainda dia da semana, ponteiro 24h e escala taquimétrica. Fase da lua e alarme não aparecem no texto atual: precisam de revisão manual.

## 3. Faixas fixas

### Preço (centavos, 5 faixas)

| Faixa | Relógios |
|---|---|
| Até R$ 5.000 | 97 |
| R$ 5.001 a R$ 10.000 | 183 |
| R$ 10.001 a R$ 15.000 | 51 |
| R$ 15.001 a R$ 25.000 | 39 |
| Acima de R$ 25.000 | 3 |

### Tamanho da caixa (mm, 4 faixas)

| Faixa | Relógios |
|---|---|
| Até 36 mm | 61 |
| 37 a 39 mm | 176 |
| 40 a 42 mm | 134 |
| 43 mm ou mais | 2 |

## 4. O que falta classificar

- Função: 0/373 revisados. O script `backend/scripts/suggest-classifications.js` sugere 241 relógios a partir das Indicações (Cronógrafo 43, GMT 29, Data 198, Dia da semana 16, Ponteiro 24h 24, Reserva de marcha 5, Taquímetro 6, Fase da lua 1, Alarme 0). A regra GMT não conta "24 horas" (isso é Ponteiro 24h) e a regra Data ignora "sem data". A revisão humana no admin é obrigatória antes de gravar.
- Estilo: 373 convertidos para os 6 slugs que já existiam (Esportivo 100, Social 81, Mergulho 79, Vintage 58, Campo 43, Aviador 12). Casual, Militar e Racing ainda não têm relógios.
- Os 40 relógios com múltiplos tamanhos: resolvidos com `case_size_mm_all`; o filtro casa com qualquer tamanho, a exibição usa o primeiro.
- Fase da lua e Alarme: só aparecem no catálogo quando tiverem resultado.

Nota de contagem: como um relógio pode ter mais de um tamanho, a soma das contagens das faixas de tamanho pode passar do total de relógios filtrados. É esperado.

## 5. Decisões técnicas tomadas

- Fonte única de vocabulário/faixas: `shared/catalog.js` (front e back).
- Migration idempotente: `backend/migrations/013_catalog_normalization.sql`.
- `case_size_mm` é derivado de `case_size` no backend, nunca editado direto no admin.
- Multi-tamanho: `case_size_mm_all` guarda todos os valores ("39 mm ou 42 mm"); o filtro usa qualquer um, a exibição/ordenação usa o primeiro.

## 6. Base, backup e reaplicação

- A migration 013 foi aplicada em **produção**, no projeto Supabase `spptqagiumbwchwvdquj` (o único banco configurado em `backend/.env`), em 2026-12-19.
- Detalhe dos movimentos sobrescritos preservado: a ficha técnica (`spec_items`, rótulos Movimento/Calibre/Indicações) manteve o texto antigo nos **39** relógios afetados (27 Automático (GMT), 9 Quartzo (cronógrafo), 3 Solar (cronógrafo)). Nenhum ficou sem detalhe.
- Backup: existe o workflow diário `.github/workflows/backup.yml`, que exporta as tabelas em JSON e envia por e-mail. Daqui não foi possível confirmar uma execução específica anterior à 013 (sem acesso autenticado ao GitHub Actions), então a existência de um backup pré-013 é **não verificada**.
- **Importante:** restaurar um backup anterior à 013 reintroduz movimentos em texto livre e perde `case_size_mm`/`case_size_mm_all`. Depois de restaurar, reaplique as migrations 013, 014 e 015 (`cd backend && node --env-file=.env scripts/migrate.js`).
