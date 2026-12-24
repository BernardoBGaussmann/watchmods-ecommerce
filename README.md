# WatchModsBR — E-commerce de Relógios

[![CI](https://github.com/BernardoBGaussmann/watchmods-ecommerce/actions/workflows/ci.yml/badge.svg)](https://github.com/BernardoBGaussmann/watchmods-ecommerce/actions/workflows/ci.yml)

Projeto educacional de e-commerce (catálogo → carrinho → checkout) com front em React/Vite e API em Fastify.

**🚀 Deploy: Frontend + Backend juntos na Vercel (Serverless Functions, região `iad1`).**

## Stack

| Camada | Tecnologia |
|--------|------------|
| Frontend | React 19 + React Router 7 + Vite 8 |
| Estilização | Tailwind CSS 4 (dark mode via classe) |
| Backend | Fastify 4 (`@fastify/cors`, `@fastify/helmet`, `@fastify/rate-limit`), ES Modules, Node 22 |
| Banco | PostgreSQL no Supabase (driver `pg`) — **Session pooler (porta 5432)** |
| Estado | localStorage (carrinho, último endereço e token MFA) + Postgres (catálogo, marcas, fichas técnicas e pedidos) |
| Autenticação | Supabase Auth (opcional; visitante continua comprando) + MFA TOTP para admin |
| API externa | ViaCEP (busca de endereço por CEP), Resend (e-mails transacionais), Supabase Storage (limpeza best-effort de fotos) |

## Estrutura

```
watchmods-ecommerce/
├── api/[...path].js      # Vercel Serverless Function handler (Fastify)
├── shared/               # Fonte única front/back (catalog.js, installments.js)
├── src/                  # Frontend
│   ├── components/       # Header, Footer, Hero, WatchCard, WatchGrid, ProtectedRoute, admin/, catalog/, ui/
│   ├── pages/            # Watches, WatchDetails, Cart, Checkout, OrderConfirmation, Auth, Account, About, Marcas, MarcaDetalhe, Contact, Legal, admin/
│   ├── context/          # AuthProvider (sessão do Supabase)
│   ├── lib/              # supabase.js, auth.js, addresses.js, catalogFilters.js, pressGlow.js
│   ├── data/             # watches.js, brands.js
│   ├── utils/            # preço, fotos, exclusão, importação JSON/lote, shippingEstimate.js
│   ├── api.js            # Cliente HTTP para /api/* e /api/admin/*
│   ├── App.jsx           # rotas e estado do carrinho
│   └── index.css
├── backend/              # Código do Fastify (importado pelo handler serverless)
│   ├── server.js         # exporta buildApp() — prefixo /api/*
│   ├── config/env.js     # PORT, CORS_ORIGIN, SUPABASE_*, ORDER_TOKEN_SECRET (fallback)
│   ├── lib/auth.js       # verificação do JWT do Supabase (+ JWKS cache)
│   ├── lib/adminAuth.js  # role admin + MFA TOTP
│   ├── lib/mfa.js        # TOTP (RFC 6238), recovery codes e token HMAC
│   ├── db/pool.js        # pool PostgreSQL (pg) — max: 2, globalThis reuse
│   ├── migrations/       # schema SQL idempotente + runner (001–016)
│   ├── routes/           # relogios.js, marcas.js, pedidos.js, admin.js
│   ├── schemas/          # validação JSON Schema
│   ├── services/         # catalog, catalogAdmin, orders, admin, adminMfa, brands, watchImages, specItems, imageStorage, email, backup, tx
│   └── utils/installments.js
├── docs/                 # admin-mvp.md, filtros-catalogo-f0.md, runbook-catalogo.md
├── .env.example          # variáveis do front (VITE_*)
├── vercel.json           # rewrites /api/* → function, CSP, região iad1
└── package.json          # engines.node: 22.x, script vercel-build
```

## Variáveis de ambiente (Vercel Dashboard → Settings → Environment Variables)

| Variável | Tipo | Descrição |
|----------|------|-----------|
| `SUPABASE_DB_URL` | **Secret** | Session pooler URI (porta 5432) — **não alterar** (invalida tokens de pedidos) |
| `SUPABASE_JWT_SECRET` | **Secret** | HS256 legacy secret — **não alterar** (mesmo motivo) |
| `RESEND_API_KEY` | **Secret** | Chave `re_...` do Resend |
| `SUPABASE_URL` | Config | `https://<ref>.supabase.co` |
| `SUPABASE_ANON_KEY` | Config | Publishable key (antigo "anon public") |
| `CORS_ORIGIN` | Config | Produção: `https://www.bernardogaussmann.com.br` |
| `EMAIL_FROM` | Config | `WatchModsBR <no-reply@bernardogaussmann.com.br>` |
| `APP_BASE_URL` | Config | Mesmo valor do `CORS_ORIGIN` |
| `BACKUP_TO` | Config | E-mail destino do backup diário |
| `VITE_SUPABASE_URL` | Config | = `SUPABASE_URL` |
| `VITE_SUPABASE_ANON_KEY` | Config | = `SUPABASE_ANON_KEY` |
| `VITE_WHATSAPP` | Config | WhatsApp com DDI/DDD |
| `VITE_CONTACT_EMAIL` | Config | E-mail de contato do site |

> **Não crie** `VITE_API_URL` em produção (o front usa a mesma origem na Vercel). Em `backend/config/env.js`, `ORDER_TOKEN_SECRET` é opcional — se ausente, há fallback para `SUPABASE_JWT_SECRET` e depois `SUPABASE_DB_URL` (por isso não altere essas variáveis em produção, sob risco de invalidar tokens de pedidos).

## Scripts

```bash
# Front (raiz)
npm run dev          # Vite dev server (proxy /api → localhost:3333)
npm run build        # build de produção (vite build)
npm run preview      # serve o build
npm run lint         # oxlint
npm run test         # vitest run src
npm run vercel-build # alias para npm run build (usado pela Vercel)

# Backend (local dev)
cd backend && npm run dev          # node --watch server.js
cd backend && npm start            # node server.js (porta 3333)
cd backend && npm run migrate      # aplica migrations SQL no Supabase
node --test backend/tests/*.test.js # roda testes do backend usando deps da raiz (mesmo comando do CI)
```

## Endpoints (todos sob `/api/*`)

| Método | Rota | Descrição |
|--------|------|-----------|
| GET | `/api/health` | Status da API |
| GET | `/api/relogios` | Catálogo ativo (`{ relogios: [...] }`) |
| GET | `/api/relogios/:id` | Detalhe de um relógio ativo |
| GET | `/api/marcas` | Marcas públicas com descrição e contagem de relógios |
| POST | `/api/pedidos` | Cria pedido idempotente; aceita `Authorization` opcional; retorna `pedidoId`, `total`, `parcelamento` |
| GET | `/api/pedidos/:id` | Consulta do pedido: dono logado via Bearer ou `X-Order-Access-Token` |
| GET | `/api/me/pedidos` | Histórico do cliente logado via Bearer |
| GET/POST/PATCH/PUT/DELETE | `/api/admin/*` | Dashboard, pedidos, relógios, marcas, auditoria, MFA e backup (admin + MFA) |

O total é sempre recalculado no backend a partir de `itens[].id` + `quantity` e do parcelamento escolhido; o front envia só ids, dados do cliente, endereço e pagamento.

## Como trabalhamos: branches e PRs

- **Só a `main` é fixa.** Ela é o que está em produção; nada entra nela direto, tudo entra por Pull Request com CI verde.
- **Uma branch curta por tarefa**, criada da `main` atualizada, com nome por tipo e escopo: `feat/preco-admin`, `fix/descricao-produto`, `chore/limpeza-readme`.
- **Mudança de front e back juntos vai na mesma branch.** Os commits são separados por escopo (`feat(front): ...`, `feat(backend): ...`) para o histórico continuar legível.
- **Ao finalizar a tarefa, a branch não é apagada no merge.** Ela fica visível como histórico. Só é apagada quando uma nova tarefa começar, depois de confirmar que o trabalho dela já entrou na `main`. Assim nunca acumulam dezenas de branches e o histórico de trabalho continua visível.
- **Commits** seguem Conventional Commits, pequenos e por assunto, sem coautoria automática.

## Conectar no Supabase

1. Abra o projeto no Supabase Dashboard.
2. Clique em **Connect** no topo da página.
3. Escolha **Session pooler** (porta `5432`) e copie a string. Use a **senha do banco**, não a chave `service_role`.
4. Cole em `backend/.env` como `SUPABASE_DB_URL`.
5. Rode `cd backend && npm run migrate` uma vez para aplicar as migrações.

Evite o **Transaction pooler** (porta `6543`): ele não suporta prepared statements, que o driver `pg` usa.

### Login de clientes (Supabase Auth)

1. No Supabase, abra **Authentication → Providers** e habilite **Email** e **Google** (informe Client ID/Secret do Google Cloud).
2. Em **Authentication → URL Configuration**, use `http://localhost:5173` como Site URL e inclua `http://localhost:5173/**` nas Redirect URLs.
3. Copie a Project URL e a chave pública `anon` (ou publishable) para `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` no `.env` da raiz.
4. No backend, configure `SUPABASE_URL` e, se o projeto usa JWT secret legado (HS256), `SUPABASE_JWT_SECRET` em `backend/.env`. Rode a migration `002_auth.sql`.

Sem as variáveis do front, o site continua funcionando como visitante e as páginas de login mostram um aviso. O e-mail do pedido nunca é salvo no navegador; apenas o último endereço fica em `watchmodsbr_last_address` para pré-preencher o checkout.

Login é opcional: visitante compra sem conta. Com conta, o front autentica no Supabase Auth e manda `Authorization: Bearer <access_token>`; o backend só valida o JWT e vincula o pedido ao `user_id`. Nenhuma senha passa pela API.

## 📦 Migração Fly.io → Vercel (2026-12-10)

- Backend movido de Fly.io (Docker, região `gru`) para **Vercel Serverless Functions (Node 22, região `iad1`)**
- Fastify adaptado via `api/[...path].js` (handler `buildApp()` + `emit('request')`)
- Pool Postgres otimizado p/ serverless: `max: 2`, instância em `globalThis` para reuso entre invocações quentes
- Rotas prefixadas com `/api/*` p/ evitar colisão com rotas da SPA
- E-mails transacionais aguardados (`await`) p/ não serem cortados pelo freeze da function
- Imports dinâmicos no admin substituídos por estáticos (traceável pelo bundler da Vercel)
- Fly.io desativado: removidos `fly.toml`, `Dockerfile` e o job `deploy-backend` do CD

## Limitações atuais

- Pagamento sem gateway ativo: o pedido é registrado no banco e a confirmação é manual.
- Carrinho persistido apenas no `localStorage` do navegador.
- Login de cliente é opcional; visitante compra sem conta.
- Cliente logado vê os pedidos pelo token; visitante consulta o pedido pelo ID com o token de acesso.
