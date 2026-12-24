# Project Rules & AI Guardrails — WatchModsBR

## 1. Strict Scope Control (CRITICAL)
- **DO ONLY WHAT IS EXPLICITLY REQUESTED.** Never anticipate future features, never scaffold unrequested pages, forms, mock data, or extra components.
- If the user asks to install a package, ONLY install the package. Do NOT modify `src/` files unless explicitly instructed.
- If the user asks to create a single component (e.g., `Header.jsx`), create ONLY that component. Do NOT create `Login.jsx`, `Cart.jsx`, `Footer.jsx`, or extra routes on your own.
- When requirements are ambiguous or have multiple visual/architectural choices, **STOP and ask** before writing code.

## 2. Tech Stack & Architecture
- **Stack:** React 19 + React Router 7 + Vite 8 + JavaScript (`.js` / `.jsx` only — no TypeScript) + Tailwind CSS 4.
- **Backend:** Fastify 4 (ES Modules, Node 22) adaptado para Vercel Serverless Functions (`api/[...path].js`), com prefixo `/api/*`.
- **Banco e Auth:** PostgreSQL no Supabase via `pg` (Session pooler, porta 5432) + Supabase Auth (clientes opcionais; admin com tabela `admin_users` + MFA TOTP em `backend/lib/mfa.js`).
- **Serviços externos:** ViaCEP (busca de CEP), Resend (e-mails transacionais), Supabase Storage (limpeza best-effort ao excluir relógio).
- **Directory Structure:**
  - `api/[...path].js` — Handler serverless da Vercel que expõe o app Fastify.
  - `shared/` — Regras e vocabulários compartilhados entre front e back (`catalog.js`, `installments.js`).
  - `backend/` — Rotas (`routes/`), schemas AJV (`schemas/`), serviços (`services/`), libs de auth/MFA (`lib/`), migrations SQL idempotentes `001`–`016` (`migrations/`), scripts (`scripts/`) e testes (`tests/`).
  - `src/components/` — Componentes reutilizáveis (incluindo `admin/`, `catalog/` e `ui/`).
  - `src/pages/` — Páginas de rota (incluindo `admin/`).
  - `src/data/` — Camada de dados e helpers de catálogo/carrinho.
  - `src/lib/` — Cliente Supabase, contexto de auth, endereços e filtros de catálogo.
  - `src/utils/` — Utilitários de preço, fotos, importação JSON/lote, exclusão e estimativa de frete.
- **Obs.:** Não adicionar novos bancos, serviços externos ou pacotes sem solicitação explícita no turno atual.

## 3. Language Conventions
- **Code & Filenames:** Always in English (`Header.jsx`, `watchList`, `handleAddToCart`).
- **UI Visible Text:** Always in Brazilian Portuguese (`pt-BR`) (e.g., "Início", "Relógios", "Entrar", "Carrinho").

## 4. Git & Commit Rules
- **NEVER run `git commit` or `git push` automatically** unless the user explicitly asks to commit in that prompt.
- When asked to commit, create small, atomic commits separated by concern.
- Use **English Conventional Commits** (`chore:`, `feat:`, `fix:`, `docs:`, `style:`, `refactor:`).
- **NEVER** include AI co-author trailers (`Co-authored-by:`) or mention AI tools in commit messages.

## 5. Code Quality & Maintainability (CRITICAL)
- **Readable Code with Portuguese Comments:** All functions, components, and complex logic must have clear comments in Portuguese explaining what the code does, its purpose, and any important details.
- **Modular Architecture:** Code must be organized into small, focused, reusable modules/components. Each file should have a single responsibility.
- **Easy Maintainability:** 
  - Use descriptive variable and function names in English
  - Keep functions small and focused (single responsibility)
  - Avoid code duplication (DRY principle)
  - Use consistent code style and formatting
  - Separate concerns: UI components, business logic, data, and utilities in separate files/folders
  - Export only what's necessary (named exports preferred)
  - Document complex algorithms or business rules with inline comments in Portuguese

## 6. Commit Rules (CRITICAL)
- **Generate commit prompt for EVERY change**, no matter how small (font change, color change, logic change, typo fix, etc.)
- Follow **English Conventional Commits** format: `type(scope): description`
- Types: `feat`, `fix`, `chore`, `docs`, `style`, `refactor`, `perf`, `test`
- **Atomic commits** - each commit should contain only one logical change
- Provide the exact `git commit` command for the user to run
- **NEVER run `git commit` automatically** - only provide the prompt/command

## 7. Dev Server & Terminal Rules
- **NEVER start, stop, restart, or inspect the dev server.** Do NOT run `npm run dev`, `lsof`, `ps`, `pkill`, `curl`, or web fetch tools against `localhost`.
- The user manages and verifies the running app manually in their own browser.