<div align="center">

# WatchModsBR

**Peças escolhidas para quem gosta.**

[![CI](https://github.com/BernardoBGaussmann/watchmods-ecommerce/actions/workflows/ci.yml/badge.svg)](https://github.com/BernardoBGaussmann/watchmods-ecommerce/actions/workflows/ci.yml)
![Node 22](https://img.shields.io/badge/node-22.x-339933?logo=node.js&logoColor=white)
![React 19](https://img.shields.io/badge/react-19-61DAFB?logo=react&logoColor=black)
![Fastify 4](https://img.shields.io/badge/fastify-4.x-000000?logo=fastify&logoColor=white)

**Da bancada para o código.** Catálogo de relógios originais, de marcas tradicionais e independentes, com estoque no Brasil — e todo o sistema de vitrine, pedidos e administração por trás dele.

</div>

---

## A história curta

A WatchMods começou fora do código: era uma marca real de relógios mecânicos modificados à mão, em que cada peça nascia da escolha de caixa, mostrador, ponteiros e pulseira.

Isso não existe mais. Hoje o catálogo reúne **373 relógios prontos**, de marcas estabelecidas, sem alterações — e a bancada deu lugar ao desenvolvimento. O que você encontra aqui é um projeto de software completo, feito com o mesmo cuidado que antes ia para cada detalhe de uma montagem:

> Sem mods, sem promessa de exclusividade: só informação clara para você encontrar a peça certa.

---

## Na prática

Capturas do site em produção. Tudo em modo claro, com a Hero também no escuro para mostrar os dois temas.

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/hero-light.webp" alt="Home em modo claro" /></td>
    <td width="50%"><img src="docs/screenshots/hero-dark.webp" alt="Home em modo escuro" /></td>
  </tr>
</table>

<p align="center"><em>Home — claro e escuro</em></p>

**Catálogo com filtros ativos** — contagens por opção (facets), URL compartilhável e ordenação:

![Catálogo com filtros de movimento e preço](docs/screenshots/catalog.webp)

**Marcas** — 14 marcas com descrição e quantidade de modelos:

![Página de marcas](docs/screenshots/marcas.webp)

**Checkout** — parcelamento de 1x a 12x com juros e total recalculados no backend:

![Checkout com parcelamento em 6x](docs/screenshots/checkout.webp)

---

## O que o sistema faz

### Vitrine e catálogo

- **Filtros que conversam entre si:** marca, movimento, tamanho da caixa, faixa de preço, estilo e função. AND entre grupos, OR dentro de cada grupo, com contagem de opções (facets) recalculada a partir do estado atual e busca sem acento.
- **Estado na URL:** filtros e ordenação são compartilháveis e sobrevivem a reload.
- **Cinco ordenações:** destaque, menor/maior preço, novidades e A–Z, com itens indisponíveis sempre no fim.
- **Carregamento progressivo:** a página de relógios renderiza em lotes de 36 com botão "Ver mais", mantendo filtros e contagens sobre o catálogo completo.
- **Claro e escuro de verdade:** tokens WCAG AA nos dois temas, imagens de hero específicas por tema e favicon SVG que troca de cores via `@media (prefers-color-scheme: dark)`.

### Compra (simulada, sem cobrança)

- Carrinho no `localStorage`, reconciliado com o catálogo do backend ao abrir carrinho ou checkout (preço, estoque, foto e itens que saíram do catálogo).
- Busca de endereço por CEP via ViaCEP.
- Parcelamento de **1x a 12x** com taxas compartilhadas entre front e backend (`shared/installments.js`); o total com juros é sempre recalculado no servidor.
- Pedido idempotente, token de acesso para consulta sem conta, histórico para clientes logados e e-mail transacional via Resend.
- Comprovante em URL própria, com acompanhamento de status.

### Painel administrativo

- CRUD de relógios e marcas, fichas técnicas, imagens no Supabase Storage, importação JSON/lote, backup e log de auditoria.
- Acesso protegido por **Supabase Auth + papel de admin + MFA TOTP** (RFC 6238, com códigos de recuperação implementados em `backend/lib/mfa.js`).

---

## Arquitetura

```
┌────────────────────────────┐      ┌──────────────────────────────────────┐
│  React 19 · Vite 8         │      │  Vercel Serverless Function (iad1)   │
│  Tailwind 4 · Router 7     │─────▶│  api/[...path].js → Fastify 4        │
│  tema · filtros · carrinho │ /api │  /api/* · AJV · rate limit · helmet  │
└────────────────────────────┘      └───────────────┬──────────────────────┘
                                                    │
                        ┌───────────────────────────┼──────────────────────┐
                        ▼                           ▼                      ▼
              PostgreSQL (Supabase)        Supabase Auth / Storage   ViaCEP · Resend
              Session pooler · 5432           JWT · fotos · MFA       CEP · e-mails
```

Algumas decisões que valem destacar:

| Decisão | Por quê |
|---|---|
| `shared/` como fonte única | Vocabulários de catálogo e tabela de parcelamento são importados pelo front **e** pelo back — não existe cálculo duplicado. |
| Backend recalcula tudo | O front envia só `id` + `quantity` + forma de pagamento; preço, estoque, juros e total vêm do servidor. |
| Fastify dentro de Serverless Function | Front e API são deployados juntos na Vercel, sem serviço separado. O pool `pg` (`max: 2`) vive em `globalThis` para reuso entre invocações quentes. |
| Migrações idempotentes `001`–`016` | Rodam via `npm run migrate` e podem ser reaplicadas sem duplicar dados. |
| CSP rígida em `vercel.json` | `script-src 'self'`, `frame-ancestors 'none'`, HSTS e headers de segurança em todas as respostas. |

### Estrutura

```
api/[...path].js        handler serverless do Fastify
shared/                 catalog.js · installments.js (front + back)
src/
  pages/                rotas da loja e /admin
  components/           ui/ · catalog/ · admin/ · home/ · Hero · Header · WatchCard
  data/  lib/  utils/   acesso a dados, auth, filtros, formatação, importação
  index.css             design system Tailwind 4 (tokens claro/escuro)
backend/
  routes/ schemas/      endpoints e validação JSON Schema
  services/ db/ lib/    regras de negócio, pool, auth, MFA, imagens, e-mail
  migrations/ scripts/  SQL idempotente, runner e seeds
docs/                   decisões e runbooks do catálogo e do admin
```

---

## Rodando localmente

Requisitos: **Node 22.x** e um banco PostgreSQL no Supabase via **Session pooler (porta 5432)**.

```bash
npm install
cp .env.example .env          # preencha VITE_* (Supabase Auth e contato)
cd backend && npm run migrate # aplica as migrações no banco
```

Com `backend/.env` configurado (`SUPABASE_DB_URL`, `SUPABASE_URL`, `SUPABASE_JWT_SECRET`, `RESEND_API_KEY`):

```bash
# terminal 1 — API (localhost:3333)
cd backend && npm run dev

# terminal 2 — front (localhost:5173, proxy /api → 3333)
npm run dev
```

| Comando | O que faz |
|---|---|
| `npm run dev` | Vite + proxy `/api` |
| `npm run build` | build de produção |
| `npm run lint` | `oxlint` |
| `npm run test` | `vitest` (front) |
| `node --test backend/tests/*.test.js` | testes do backend |
| `cd backend && npm run migrate` | aplica `001`–`016` |

### Variáveis de ambiente

| Variável | Onde | Observação |
|---|---|---|
| `SUPABASE_DB_URL` | `backend/.env` / Vercel | Session pooler, porta `5432` (o Transaction pooler `6543` não suporta prepared statements do `pg`) |
| `SUPABASE_JWT_SECRET` | `backend/.env` / Vercel | Validação do JWT legado HS256 |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY` | front + back | Projeto Supabase |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | `.env` | Auth de clientes; sem elas o site funciona como visitante |
| `VITE_API_URL` | apenas local | Em produção **não definir** — o front usa a mesma origem na Vercel |
| `RESEND_API_KEY`, `EMAIL_FROM` | back / Vercel | E-mails transacionais |
| `CORS_ORIGIN`, `APP_BASE_URL` | back / Vercel | Origem pública do site |
| `VITE_WHATSAPP`, `VITE_CONTACT_EMAIL` | `.env` | Contato |

> **Atenção em produção:** não rotacione `SUPABASE_DB_URL` nem `SUPABASE_JWT_SECRET` sem migrar os pedidos existentes — `ORDER_TOKEN_SECRET` usa esses valores como fallback, e alterá-los invalida os links de acesso aos pedidos já emitidos.

---

## API

Todas as rotas têm prefixo `/api/*`.

| Método | Rota | Descrição |
|---|---|---|
| `GET` | `/api/health` | Status da API |
| `GET` | `/api/relogios` · `/api/relogios/:id` | Catálogo ativo e detalhe |
| `GET` | `/api/marcas` | Marcas com descrição e contagem |
| `POST` | `/api/pedidos` | Cria pedido idempotente (Auth opcional) |
| `GET` | `/api/pedidos/:id` | Consulta via Bearer ou `X-Order-Access-Token` |
| `GET` | `/api/me/pedidos` | Pedidos do cliente logado |
| `GET/POST/PATCH/PUT/DELETE` | `/api/admin/*` | Catálogo, marcas, pedidos, auditoria, MFA e backup |

---

## Deploy e CI

- **Vercel:** front + backend no mesmo deploy, região `iad1`, `maxDuration: 300` na function, testes e build validados no CI do GitHub Actions (`.github/workflows/ci.yml`), deploy automatizado e job de backup.
- **Histórico de decisões:** `docs/admin-mvp.md`, `docs/filtros-catalogo-f0.md` e `docs/runbook-catalogo.md`.

## Como contribuir

- `main` vai para produção e **só recebe merges via Pull Request** com CI verde.
- Uma branch curta por tarefa, criada da `main` atualizada (`feat/…`, `fix/…`, `chore/…`, `docs/…`).
- Commits pequenos, atômicos, em **English Conventional Commit** (`feat(catalog): …`, `fix(cart): …`), sem trailers de coautoria.

## Limitações honestas

- **Sem gateway de pagamento:** o pedido é registrado no banco e a confirmação é manual; nada é cobrado.
- **Carrinho local:** persiste no `localStorage` do navegador, não em conta.
- **Login opcional:** visitante compra sem conta; com conta, o histórico fica vinculado ao `user_id` do Supabase Auth.
