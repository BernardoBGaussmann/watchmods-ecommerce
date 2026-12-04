# WatchModsBR — Painel Admin MVP (contrato + tasks)

Repositório: `/Users/bernardogaussmann/Documents/siteWatchmods/watchmods-ecommerce` (branch `main`)
Status: **contrato congelado para implementação** (aprovado pelo usuário em 2026-12-04).

> Regras para os devs: ativar e seguir a habilidade **ponytail**. Código enxuto, modular, sem excessos. Respeitar isolamento de pastas. **Não commitar, não fazer push, não aplicar migration em produção** — apenas entregar código + evidência de testes. O Tech Lead faz commits atômicos e deploy.

---

## 1. Decisões aprovadas (escopo)

| Tema | Decisão |
|---|---|
| Escopo | Simples: catálogo, estoque, pedidos, auditoria. Sem gráficos, dashboard, cupons, rastreio, upload de imagem. |
| Admin | 1 superadmin. Tabela `admin_users` (permite desativar sem esperar token). Sem tela de gestão de admins no MVP. |
| MFA | Não agora (fase futura). Manter Supabase Auth; senha forte + sessão curta + rate limit + auditoria. |
| Imagem | URL externa (campo `image_url` existente, validar https/uri). Sem Storage. |
| Auditoria | Guardar **6 meses**, append-only. |
| Local | Mesmo app, rota `/admin` protegida. |
| PII | Admin vê dados completos. Logs continuam sem PII. |
| Status | `aguardando_pagamento`, `pago`, `cancelado`, `devolvido` + histórico. |

### Fluxo de cancelamento x devolução (aprovado)

| Ação | Onde aparece | Pergunta no modal | Efeito |
|---|---|---|---|
| **Cancelar pedido** | `aguardando_pagamento` ou `pago` | "O relógio ainda não foi enviado?" — padrão **Sim** | **Sim** → `cancelado` + devolve estoque. **Não** → bloqueia e orienta usar "Registrar devolução" |
| **Registrar devolução** | `pago` | "O relógio voltou em condições de venda?" — padrão **Não** | `devolvido`. **Sim** → estoque +1. **Não** → estoque inalterado (motivo descreve o estado) |
| **Marcar pago** | `aguardando_pagamento` | — | `pago` (idempotente) |

Regras: motivo obrigatório nas duas ações; estoque só volta **uma vez** por pedido (`stock_returned` no histórico); transição atômica; auditoria registra tudo.

---

## 2. Contrato de banco (migração `005_admin_mvp.sql`, idempotente)

Todas com `IF NOT EXISTS` / `ADD COLUMN IF NOT EXISTS`.

```sql
-- Admin: 1 superadmin (user_id do Supabase auth.users)
CREATE TABLE IF NOT EXISTS admin_users (
  user_id     uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role        text NOT NULL DEFAULT 'superadmin',
  active      boolean NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now()
);

-- Rodar manualmente no Supabase (substituir pelo UUID real do usuário):
-- INSERT INTO admin_users (user_id) VALUES ('<UUID_DO_SUPABASE_AUTH>') ON CONFLICT DO NOTHING;

-- Soft delete de produto
ALTER TABLE watches ADD COLUMN IF NOT EXISTS active boolean NOT NULL DEFAULT true;
ALTER TABLE watches ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

-- Campos de operação do pedido
ALTER TABLE orders ADD COLUMN IF NOT EXISTS pago_em timestamptz;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS cancelado_em timestamptz;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS devolvido_em timestamptz;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS nota_interna text;

-- Histórico de status + idempotência da devolução de estoque
CREATE TABLE IF NOT EXISTS order_status_history (
  id             bigserial PRIMARY KEY,
  order_id       text NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  de_status      text NOT NULL,
  para_status    text NOT NULL,
  motivo         text,
  estoque_devolvido boolean NOT NULL DEFAULT false,
  admin_user_id  uuid,
  created_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_status_history_order ON order_status_history(order_id);

-- Movimentação manual de estoque
CREATE TABLE IF NOT EXISTS stock_movements (
  id            bigserial PRIMARY KEY,
  watch_id      text NOT NULL REFERENCES watches(id),
  delta         integer NOT NULL,
  motivo        text NOT NULL,
  admin_user_id uuid,
  created_at    timestamptz NOT NULL DEFAULT now()
);

-- Auditoria append-only (insert only; nunca UPDATE/DELETE pela API)
CREATE TABLE IF NOT EXISTS admin_audit_log (
  id            bigserial PRIMARY KEY,
  admin_user_id uuid,
  action        text NOT NULL,
  entity_type   text NOT NULL,
  entity_id     text,
  before        jsonb,
  after         jsonb,
  ip            text,
  user_agent    text,
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_admin_audit_created ON admin_audit_log(created_at);

-- Performance das listagens
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders (status);
CREATE INDEX IF NOT EXISTS idx_orders_criado_em ON orders (criado_em DESC);
```

Enums de status: `aguardando_pagamento`, `pago`, `cancelado`, `devolvido` (manter `confirmado` apenas como legado em pedidos antigos, sem transição nova).

---

## 3. Contrato de API (todas as rotas under `/api/admin/*`)

Autenticação: `Authorization: [redacted] <JWT Supabase>` obrigatório em todas. Servidor verifica JWT (`lib/auth.js`) **e** `admin_users` ativa. Sem isso: `401` (sem token) / `403` (logado mas não admin). Resposta de erro padrão: `{ error, requestId }`.

### Pedidos
- `GET /api/admin/pedidos?status=&q=&page=1&limit=20` → `{ pedidos: [{ pedidoId, status, total, criadoEm, itens, clienteNome }], total, page, limit }`
- `GET /api/admin/pedidos/:publicId` → pedido completo (PII liberado) + `historico: [{ de, para, motivo, estoqueDevolvido, adminUserId, criadoEm }]`
- `GET /api/admin/me` → `{ role, active }`; 403 se não admin (usado pelo front para liberar a rota).
- `POST /api/admin/pedidos/:publicId/pagar` → `{ pedidoId, status: 'pago' }`. Idempotente: se já `pago`, retorna 200 sem novo histórico.
- `POST /api/admin/pedidos/:publicId/cancelar` body `{ motivo: string, devolverEstoque: boolean }` → `{ pedidoId, status: 'cancelado', estoqueDevolvido }`. 409 se status final; 409 se `devolverEstoque=true` e já houve devolução.
- `POST /api/admin/pedidos/:publicId/devolver` body `{ motivo: string, voltarAoEstoque: boolean }` → `{ pedidoId, status: 'devolvido', estoqueDevolvido }`. Só se status `pago`.

### Catálogo
- `GET /api/admin/relogios?includeInactive=true&page=1&limit=20` → `{ relogios: [...], total, page, limit }`
- `POST /api/admin/relogios` body `{ name, description?, priceCents, caseSize, imageUrl, stock, featured }` → 201 `{ relogio }`
- `PATCH /api/admin/relogios/:id` body parcial dos mesmos campos + `active?` → `{ relogio }`
- `POST /api/admin/relogios/:id/estoque` body `{ delta: integer != 0, motivo: string }` → `{ relogio, movimento }`

### Auditoria
- `GET /api/admin/audit?action=&entityType=&page=1&limit=20` → `{ eventos: [...], total, page, limit }`

### Regras transversais
- Toda mutation grava em `admin_audit_log` com `before`/`after`.
- Toda mutação de status grava em `order_status_history`.
- Devolução de estoque: `UPDATE watches SET stock = stock + n WHERE id = $1 AND active = true` dentro da transação, e insere `stock_movements` com motivo.
- Bloquear exclusão física de relógio referenciado em `order_items` (soft delete via `active=false`).
- Preço em centavos, inteiro > 0. `stock >= 0`. `featured` boolean.
- Logs: nunca logar PII; já existe redação no Pino — estender para `[Redacted]` em `req.body.motivo`? Não; motivo é texto livre do admin e pode conter PII → **redigir `req.body` inteiro nas rotas admin**.

---

## 4. Tasks por dev (isolamento de pasta)

### DEVbackend-Core — `backend/migrations/`, `backend/services/`, `backend/tests/pedidos.test.js`
- CORE-1: migration `005_admin_mvp.sql` com todo o DDL acima (idempotente).
- CORE-2: `backend/services/admin.js` (ou `services/adminOrders.js`): `transitionStatus`, `devolverEstoque`, `adjustStock`, `listAdminOrders`, `getAdminOrder`, `writeAudit`. Transações atômicas + idempotência.
- CORE-3: `backend/services/catalogAdmin.js`: CRUD de relógios com `active`, validação e escrita de `stock_movements`.
- CORE-4: testes de service: transição de status, dupla devolução bloqueada, cancelamento com/sem estoque, ajuste de estoque, auditoria escrita.

### DEVbackend-API — `backend/routes/`, `backend/schemas/`, `backend/lib/auth.js`, `backend/server.js`, `backend/tests/api.test.js`, `backend/tests/auth.test.js`
- API-1: `backend/lib/adminAuth.js`: `requireAdmin(request)` — JWT + `admin_users` ativa; erros 401/403.
- API-2: `backend/routes/admin.js`: todas as rotas do contrato, com `preHandler` de admin, paginação, validação e schemas.
- API-3: `backend/schemas/admin.js`: JSON Schemas de request/response (inclui enum de status e erros).
- API-4: registrar rotas admin no `server.js`, CORS/allowedHeaders inalterados, rate limit específico para admin (ex.: 60/min).
- API-5: testes de API: visitante 401, cliente 403, admin 200; 409 em transição inválida; PII visível só no detalhe admin.

### DEVfrontend — `src/pages/admin/`, `src/components/admin/`, `src/api.js`, `src/App.jsx`, `src/components/ProtectedRoute.jsx`, `src/context/AuthContext.jsx`
- FE-1: `AdminRoute` (variação do ProtectedRoute que checa `admin_users` via `GET /api/admin/me`: retorna `{ role, active }`; 403 se não admin).
- FE-2: `/admin` com navegação simples (Pedidos, Relógios, Auditoria). Sem gráficos.
- FE-3: `AdminOrders.jsx`: listagem com filtros/paginação, detalhe com PII e histórico; botões Pagar / Cancelar / Devolver com os modais e perguntas do contrato (defaults: Cancelar "Sim", Devolver "Não").
- FE-4: `AdminWatches.jsx`: listar/criar/editar/desativar + ajuste de estoque com motivo.
- FE-5: `AdminAudit.jsx`: listagem simples de eventos.
- FE-6: `src/api.js`: funções `adminFetch*` com header JWT (reusa `getAccessToken`). Nada de token admin em localStorage.
- FE-7: lint/test/build.

---

## 5. Política de commits (usuário aprovou)

- **Máximo de commits atômicos**: 1 commit por arquivo/responsabilidade quando fizer sentido.
- Exceção explícita: mudanças idênticas em `.env.example` do front e do back podem ir no mesmo commit.
- Não exagerar: agrupar arquivos que são a mesma mudança (ex.: rota + schema + teste da mesma feature podem ser 1 commit se forem indissociáveis — mas prefira separar).
- Conventional Commits: `feat(admin): ...`, `test(admin): ...`, `chore(env): ...`, `fix(admin): ...`.
- Os devs **não commitam**. O Tech Lead commita no `main` após revisão Ponytail.

Sequência prevista de commits (Tech Lead):
1. `feat(db): add admin mvp tables and indexes`
2. `feat(backend): add admin auth guard and routes` (ou dividir: auth / routes / schemas / server)
3. `feat(backend): add admin order status transitions and audit`
4. `feat(backend): add admin catalog CRUD and stock movements`
5. `test(backend): cover admin authorization and stock idempotency`
6. `feat(admin): add protected admin shell and api client`
7. `feat(admin): add order management screens`
8. `feat(admin): add catalog management screens`
9. `feat(admin): add audit log screen`
10. `test(admin): cover admin screens`

---

## 6. Fora de escopo (fase futura)
MFA, gráficos/dashboard, cupons, rastreio/envio, upload de imagem (Storage), gestão de múltiplos admins, export CSV, notificações, job automático de limpeza da auditoria (documentar SQL de poda > 6 meses).

## 7. Verificação final (Tech Lead)
- `cd backend && npm test`
- `npm run lint && npm test && npm run build`
- Revisão `ponytail-review` no código entregue.
- Aplicar migration manual no Supabase **antes** do deploy (não feita pelos devs).
- Inserir linha em `admin_users` com o UUID real do usuário.
- Validar em produção: login admin, criar/editar produto, ajustar estoque, pagar/cancelar/devolver pedido, auditoria.
