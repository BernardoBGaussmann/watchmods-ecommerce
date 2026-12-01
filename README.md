# WatchModsBR — E-commerce de Relógios

[![CI](https://github.com/BernardoBGaussmann/watchmods-ecommerce/actions/workflows/ci.yml/badge.svg)](https://github.com/BernardoBGaussmann/watchmods-ecommerce/actions/workflows/ci.yml)

Projeto educacional de e-commerce (catálogo → carrinho → checkout) com front em React/Vite e API em Fastify.

## Stack

| Camada | Tecnologia |
|--------|------------|
| Frontend | React 19 + React Router 7 + Vite 8 |
| Estilização | Tailwind CSS 4 (dark mode via classe) |
| Backend | Fastify 4 (@fastify/cors), ES Modules, Node >= 20 |
| Estado | localStorage (só o carrinho) |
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
│   ├── config/env.js     # PORT, CORS_ORIGIN, NODE_ENV
│   ├── routes/           # relogios.js, pedidos.js
│   ├── schemas/          # validação JSON Schema
│   ├── services/         # catalog.js, orders.js
│   ├── data/watches.js   # catálogo em memória
│   └── utils/installments.js
├── .env.example          # VITE_API_URL
└── backend/.env.example  # PORT, CORS_ORIGIN, NODE_ENV
```

## Variáveis de ambiente

| Variável | Onde | Padrão |
|----------|------|--------|
| `VITE_API_URL` | front (`.env`) | `http://localhost:3333` |
| `PORT` | backend | `3333` |
| `CORS_ORIGIN` | backend | `http://localhost:5173` |
| `NODE_ENV` | backend | `development` |

Copie os `.env.example` para `.env` onde precisar (os `.env` são ignorados pelo git).

## Scripts

```bash
# Front (raiz)
npm run dev      # Vite dev server
npm run build    # build de produção
npm run preview  # serve o build
npm run lint     # oxlint

# Backend
cd backend && npm run dev   # node --watch server.js
cd backend && npm start     # node server.js
```

Front na porta 5173, API na 3333.

## Endpoints

| Método | Rota | Descrição |
|--------|------|-----------|
| GET | `/health` | Status da API |
| GET | `/relogios` | Catálogo (`{ relogios: [...] }`) |
| GET | `/relogios/:id` | Detalhe de um relógio |
| POST | `/pedidos` | Cria pedido; retorna `pedidoId`, `total`, `parcelamento` (201) ou `{ errors }` (400) |

O total é sempre recalculado no backend a partir de `itens[].id` + `quantity` e do parcelamento escolhido; o front envia só ids, dados do cliente, endereço e pagamento.

## Limitações

- Catálogo, estoque e pedidos ficam **em memória** — tudo é perdido ao reiniciar o backend.
- Sem autenticação, sem banco de dados, sem painel admin.
- Pagamento é **simulado**: nenhum gateway é chamado e nenhum e-mail de confirmação é enviado.
- Carrinho persistido apenas no `localStorage` do navegador.
