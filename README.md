# WatchModsBR — E-commerce de Relógios

[![CI](https://github.com/BernardoBGaussmann/watchmods-ecommerce/actions/workflows/ci.yml/badge.svg)](https://github.com/BernardoBGaussmann/watchmods-ecommerce/actions/workflows/ci.yml)

Projeto educacional de e-commerce (catálogo → carrinho → checkout) com front em React/Vite e API em Fastify.

**🚀 Deploy: Frontend + Backend juntos na Vercel (Serverless Functions, região `iad1`).**

## Stack

| Camada | Tecnologia |
|--------|------------|
| Frontend | React 19 + React Router 7 + Vite 8 |
| Estilização | Tailwind CSS 4 (dark mode via classe) |
| Backend | Fastify 4 (@fastify/cors), ES Modules, Node 22 |
| Banco | PostgreSQL no Supabase (driver `pg`) — **Session pooler (porta 5432)** |
| Estado | localStorage (carrinho e último endereço) + Postgres (catálogo e pedidos) |
| Autenticação | Supabase Auth (opcional; visitante continua comprando) |
| API externa | ViaCEP (busca de endereço por CEP), Resend (e-mails transacionais) |

## Estrutura

```
watchmods-ecommerce/
├── api/[...path].js      # Vercel Serverless Function handler (Fastify)
├── src/                  # Frontend
│   ├── components/       # Header, Footer, Hero, WatchCard, WatchGrid, ProtectedRoute
│   ├── pages/            # Watches, WatchDetails, Cart, Checkout, Auth, Account, Admin
│   ├── context/          # AuthProvider (sessão do Supabase)
│   ├── lib/              # cliente Supabase e contexto de auth
│   ├── data/watches.js   # formatPrice, calculateInstallments
│   ├── api.js            # fetchWatches, createOrder, fetchOrder, fetchMyOrders, adminFetch
│   ├── App.jsx           # rotas e estado do carrinho
│   └── index.css
├── backend/              # Código do Fastify (importado pelo handler serverless)
│   ├── server.js         # exporta buildApp() — prefixo /api/*
│   ├── config/env.js     # PORT, CORS_ORIGIN, SUPABASE_*, RESEND_*, etc.
│   ├── lib/auth.js       # verificação do JWT do Supabase (+ JWKS cache)
│   ├── lib/adminAuth.js  # role admin + MFA TOTP
│   ├── db/pool.js        # pool PostgreSQL (pg) — max: 2, globalThis reuse
│   ├── migrations/       # schema SQL + seed + runner (001–007)
│   ├── routes/           # relogios.js, pedidos.js, admin.js
│   ├── schemas/          # validação JSON Schema
│   ├── services/         # catalog.js, orders.js, admin.js, catalogAdmin.js, email.js, backup.js, tx.js
│   └── utils/installments.js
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

> **Não crie** `VITE_API_URL` nem `ORDER_TOKEN_SECRET`.

## Scripts

```bash
# Front (raiz)
npm run dev          # Vite dev server (proxy /api → localhost:3333)
npm run build        # build de produção (vite build)
npm run preview      # serve o build
npm run lint         # oxlint
npm run vercel-build # build + install backend deps (usado pela Vercel)

# Backend (local dev)
cd backend && npm run dev     # node --watch server.js
cd backend && npm start       # node server.js (porta 3333)
cd backend && npm run migrate # cria tabelas + seed no Supabase
cd backend && npm test        # roda testes (node --test)
```

## Endpoints (todos sob `/api/*`)

| Método | Rota | Descrição |
|--------|------|-----------|
| GET | `/api/health` | Status da API |
| GET | `/api/relogios` | Catálogo (`{ relogios: [...] }`) |
| GET | `/api/relogios/:id` | Detalhe de um relógio |
| POST | `/api/pedidos` | Cria pedido idempotente; aceita `Authorization` opcional; retorna `pedidoId`, `total`, `parcelamento` |
| GET | `/api/pedidos/:id` | Consulta do pedido: dono logado via Bearer ou `X-Order-Access-Token` |
| GET | `/api/me/pedidos` | Histórico do cliente logado via Bearer |
| POST/GET/PATCH | `/api/admin/*` | Dashboard, pedidos, relógios, auditoria, MFA, backup (admin + MFA) |

---

## 📦 Migração Fly.io → Vercel (2026-12-10)

- Backend movido de Fly.io (Docker, região `gru`) para **Vercel Serverless Functions (Node 22, região `iad1`)**
- Fastify adaptado via `api/[...path].js` (handler `buildApp()` + `emit('request')`)
- Pool Postgres otimizado p/ serverless: `max: 2`, instância em `globalThis` para reuso entre invocações quentes
- Rotas prefixadas com `/api/*` p/ evitar colisão com rotas da SPA
- E-mails transacionais aguardados (`await`) p/ não serem cortados pelo freeze da function
- Imports dinâmicos no admin substituídos por estáticos (traceável pelo bundler da Vercel)
- Fly.io desativado: `fly apps destroy watchmodsbr-api` — removidos `fly.toml`, `Dockerfile`, job `deploy-backend` do CD

## Variáveis de ambiente

| Variável | Onde | Padrão |
|----------|------|--------|
| `VITE_API_URL` | front (`.env`) | `http://localhost:3333` |
| `VITE_SUPABASE_URL` | front (`.env`) | opcional (sem ela, login fica desabilitado) |
| `VITE_SUPABASE_ANON_KEY` | front (`.env`) | opcional (chave pública `anon`) |
| `PORT` | backend | `3333` |
| `CORS_ORIGIN` | backend | `http://localhost:5173` |
| `NODE_ENV` | backend | `development` |
| `SUPABASE_DB_URL` | backend | obrigatória em produção |
| `SUPABASE_URL` | backend | obrigatória para login (URL do projeto Supabase) |
| `SUPABASE_JWT_SECRET` | backend | opcional: só se o projeto usa JWT secret legado (HS256); sem ela a verificação é via JWKS |

Copie os `.env.example` para `.env` onde precisar (os `.env` são ignorados pelo git).

Login é opcional: visitante compra sem conta. Com conta, o front autentica no Supabase Auth e manda `Authorization: Bearer <access_token>`; o backend só valida o JWT e vincula o pedido ao `user_id` — nenhuma senha passa pela API.

### Conectar no Supabase

1. Abra o projeto no Supabase Dashboard.
2. Clique em **Connect** no topo da página (a string não fica mais em Settings → Database).
3. Escolha **Session pooler** (porta `5432`) e copie a string. Use a **senha do banco**, não a chave `service_role`.
4. Cole em `backend/.env` como `SUPABASE_DB_URL`.
5. Rode `cd backend && npm run migrate` uma vez para aplicar as migrações (tabelas, seed e `orders.user_id`).

O backend é um servidor persistente, então use **Session pooler** (funciona em IPv4) ou **Direct connection** (se sua rede tiver IPv6). Evite o **Transaction pooler** (porta `6543`): ele não suporta prepared statements, que o driver `pg` usa.

### Login de clientes (Supabase Auth)

1. No Supabase, abra **Authentication → Providers** e habilite **Email** e **Google** (informe Client ID/Secret do Google Cloud).
2. Em **Authentication → URL Configuration**, use `http://localhost:5173` como Site URL e inclua `http://localhost:5173/**` nas Redirect URLs.
3. Copie a Project URL e a chave pública `anon` (ou publishable) para `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` no `.env` da raiz.
4. No backend, configure `SUPABASE_URL` e, se o projeto usar o secret legado HS256, `SUPABASE_JWT_SECRET` em `backend/.env`. Rode a migration `002_auth.sql`.

Sem as variáveis do front, o site continua funcionando como visitante e as páginas de login mostram um aviso. O e-mail do pedido nunca é salvo no navegador; apenas o último endereço fica em `watchmodsbr_last_address` para pré-preencher o checkout.

## Scripts

```bash
# Front (raiz)
npm run dev      # Vite dev server
npm run build    # build de produção
npm run preview  # serve o build
npm run lint     # oxlint

# Backend
cd backend && npm run dev     # node --watch server.js
cd backend && npm start       # node server.js
cd backend && npm run migrate # cria tabelas + seed no Supabase
```

Front na porta 5173, API na 3333.

## Endpoints

| Método | Rota | Descrição |
|--------|------|-----------|
| GET | `/health` | Status da API |
| GET | `/relogios` | Catálogo (`{ relogios: [...] }`) |
| GET | `/relogios/:id` | Detalhe de um relógio |
| POST | `/pedidos` | Cria pedido; aceita `Authorization` opcional; retorna `pedidoId`, `total`, `parcelamento` (201) ou `{ errors }` (400) |
| GET | `/pedidos/:id?email=` | Consulta do pedido: dono logado via Bearer ou e-mail do visitante (200/404) |
| GET | `/me/pedidos` | Histórico do cliente logado via Bearer (200/401) |

O total é sempre recalculado no backend a partir de `itens[].id` + `quantity` e do parcelamento escolhido; o front envia só ids, dados do cliente, endereço e pagamento.

## Limitações

- Login de cliente é opcional (e-mail/senha e Google); não há painel admin.
- Pagamento é **simulado**: nenhum gateway é chamado e nenhum e-mail de confirmação é enviado.
- Carrinho persistido apenas no `localStorage` do navegador.
- Cliente logado vê os pedidos pelo token; visitante precisa do ID + e-mail usado na compra.
- Dados do cliente ficam no Supabase; para produção, configure backup e revise a política de privacidade.
