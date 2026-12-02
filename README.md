# WatchModsBR — E-commerce de Relógios

[![CI](https://github.com/BernardoBGaussmann/watchmods-ecommerce/actions/workflows/ci.yml/badge.svg)](https://github.com/BernardoBGaussmann/watchmods-ecommerce/actions/workflows/ci.yml)

Projeto educacional de e-commerce (catálogo → carrinho → checkout) com front em React/Vite e API em Fastify.

## Stack

| Camada | Tecnologia |
|--------|------------|
| Frontend | React 19 + React Router 7 + Vite 8 |
| Estilização | Tailwind CSS 4 (dark mode via classe) |
| Backend | Fastify 4 (@fastify/cors), ES Modules, Node >= 20 |
| Banco | PostgreSQL no Supabase (driver `pg`) |
| Estado | localStorage (só o carrinho) + Postgres (catálogo e pedidos) |
| API externa | ViaCEP (busca de endereço por CEP) |

## Estrutura

```
watchmods-ecommerce/
├── src/                  # Frontend
│   ├── components/       # Header, Footer, Hero, WatchCard, WatchGrid
│   ├── pages/            # Watches, WatchDetails, Cart, Checkout
│   ├── data/watches.js   # formatPrice, calculateInstallments
│   ├── api.js            # fetchWatches, createOrder
│   ├── App.jsx           # rotas e estado do carrinho
│   └── index.css
├── backend/              # API Fastify
│   ├── server.js
│   ├── config/env.js     # PORT, CORS_ORIGIN, NODE_ENV, SUPABASE_DB_URL
│   ├── db/pool.js        # pool PostgreSQL (pg)
│   ├── migrations/       # schema SQL + seed + runner
│   ├── routes/           # relogios.js, pedidos.js
│   ├── schemas/          # validação JSON Schema
│   ├── services/         # catalog.js, orders.js
│   └── utils/installments.js
├── .env.example          # VITE_API_URL
└── backend/.env.example  # PORT, CORS_ORIGIN, NODE_ENV, SUPABASE_DB_URL
```

## Variáveis de ambiente

| Variável | Onde | Padrão |
|----------|------|--------|
| `VITE_API_URL` | front (`.env`) | `http://localhost:3333` |
| `PORT` | backend | `3333` |
| `CORS_ORIGIN` | backend | `http://localhost:5173` |
| `NODE_ENV` | backend | `development` |
| `SUPABASE_DB_URL` | backend | obrigatória em produção |

Copie os `.env.example` para `.env` onde precisar (os `.env` são ignorados pelo git).

### Conectar no Supabase

1. Abra o projeto no Supabase Dashboard.
2. Clique em **Connect** no topo da página (a string não fica mais em Settings → Database).
3. Escolha **Session pooler** (porta `5432`) e copie a string. Use a **senha do banco**, não a chave `service_role`.
4. Cole em `backend/.env` como `SUPABASE_DB_URL`.
5. Rode `cd backend && npm run migrate` uma vez para criar as tabelas e o seed.

O backend é um servidor persistente, então use **Session pooler** (funciona em IPv4) ou **Direct connection** (se sua rede tiver IPv6). Evite o **Transaction pooler** (porta `6543`): ele não suporta prepared statements, que o driver `pg` usa.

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
| POST | `/pedidos` | Cria pedido; retorna `pedidoId`, `total`, `parcelamento` (201) ou `{ errors }` (400) |
| GET | `/pedidos/:id?email=` | Consulta pública do pedido (200) ou `{ error }` (404) |

O total é sempre recalculado no backend a partir de `itens[].id` + `quantity` e do parcelamento escolhido; o front envia só ids, dados do cliente, endereço e pagamento.

## Limitações

- Sem autenticação e sem painel admin.
- Pagamento é **simulado**: nenhum gateway é chamado e nenhum e-mail de confirmação é enviado.
- Carrinho persistido apenas no `localStorage` do navegador.
- Consulta de pedido exige o ID + e-mail usado na compra (sem login).
- Dados do cliente ficam no Supabase; para produção, configure backup e revise a política de privacidade.
