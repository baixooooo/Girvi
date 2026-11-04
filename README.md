# Girvii 2.0

> A premium, multi-tenant pawnshop management SaaS platform built with modern TypeScript, Turborepo, React, and Express.

---

## 1. Overview

Girvii 2.0 is a clean-slate rebuild engineered for resilience, speed, strict type safety, and clean multi-tenant isolation. It replaces previous legacy implementations with a unified, modern monorepo architecture.

## 2. Technology Stack

### Monorepo & Tooling

- **Orchestration:** [Turborepo](https://turbo.build/)
- **Package Manager:** [pnpm](https://pnpm.io/) workspaces (single root lockfile)
- **Language:** TypeScript 5.7+ (Strict Mode)
- **Linter & Formatter:** ESLint 9 (Flat Config), TypeScript ESLint, Prettier, Tailwind CSS plugin
- **Git Hooks:** Husky, lint-staged, Commitlint (Conventional Commits)

### Frontend (`apps/web`)

- **Runtime / Framework:** React 18, Vite 6, TypeScript
- **Styling:** Tailwind CSS 3.4, shadcn/ui design tokens, Lucide React icons
- **State & Data Fetching:** TanStack Query v5, Zustand (client-only global UI state)
- **Forms & Validation:** React Hook Form, Zod
- **Networking:** Centralized Axios client with request/response interceptors
- **Animation & Feedback:** Motion for React, Sonner toasts

### Backend (`apps/api`)

- **Runtime / Framework:** Node.js LTS (v22 / v24), Express.js, TypeScript
- **Database / ORM:** PostgreSQL 16 (with pgvector support), Drizzle ORM
- **Cache & Queues:** Redis 7 (Local Docker Compose, BullMQ-ready)
- **Observability & Security:** Pino structured JSON logging, Helmet, explicit CORS, Request IDs
- **Validation:** Zod environment and schema validation

### Testing

- **Backend Runner:** Vitest
- **HTTP Assertions:** Supertest
- **Coverage:** Vitest V8 Coverage reporter

---

## 3. Workspace Structure

```
girvii/
├── apps/
│   ├── web/                     # React + Vite frontend SPA
│   └── api/                     # Express.js REST API
├── packages/
│   ├── contracts/               # Shared Zod schemas & TypeScript types (browser-safe)
│   ├── database/                # Drizzle ORM schemas & database client
│   ├── eslint-config/           # Shared ESLint 9 flat configurations
│   └── typescript-config/       # Base, Node, and React tsconfig bases
├── docs/                        # Architectural documentation and specification index
├── .github/
│   └── workflows/ci.yml         # GitHub Actions CI workflow
├── .husky/                      # Git pre-commit and commit-msg hooks
├── .vscode/                     # Recommended extensions & format-on-save settings
├── package.json                 # Root monorepo manifest
├── pnpm-workspace.yaml          # pnpm workspace definition
├── turbo.json                   # Turborepo task pipeline configuration
├── docker-compose.yml           # PostgreSQL + pgvector and Redis infrastructure
├── .editorconfig                # Universal indentation and whitespace formatting
├── .prettierrc                  # Prettier formatting rules
├── .prettierignore              # Prettier ignore paths
├── .gitignore                   # Version control ignore lists
├── commitlint.config.mjs        # Conventional Commit rules
└── README.md                    # Project documentation
```

---

## 4. Local Prerequisites

- **Node.js:** `>= 20.18.0` (LTS v22 or v24 recommended)
- **pnpm:** `>= 9.0.0` (v11 recommended)
- **Docker & Docker Compose:** Optional for running local PostgreSQL & Redis services

---

## 5. Installation & Setup

1. **Clone the repository and switch to the development branch:**

   ```bash
   git checkout girvii-v2
   ```

2. **Install all workspace dependencies:**

   ```bash
   pnpm install
   ```

3. **Configure environment variables:**

   ```bash
   cp .env.example .env
   cp apps/api/.env.example apps/api/.env
   cp apps/web/.env.example apps/web/.env
   ```

4. **Start local infrastructure (PostgreSQL & Redis):**
   ```bash
   docker compose up -d
   ```

---

## 6. Development Commands

| Command              | Description                                                                 |
| -------------------- | --------------------------------------------------------------------------- |
| `pnpm dev`           | Start development servers for all apps (`web` on `:5173`, `api` on `:4000`) |
| `pnpm build`         | Compile shared packages and build production distributions                  |
| `pnpm lint`          | Execute ESLint across all apps and packages                                 |
| `pnpm lint:fix`      | Automatically fix ESLint errors and sort imports                            |
| `pnpm format`        | Format the entire codebase using Prettier                                   |
| `pnpm format:check`  | Verify formatting consistency without modifying files                       |
| `pnpm typecheck`     | Run TypeScript compiler type checking across all workspaces                 |
| `pnpm test`          | Run backend unit and integration test suites with Vitest                    |
| `pnpm test:coverage` | Run backend tests with V8 code coverage reports                             |
| `pnpm clean`         | Clean build outputs, caches, and node_modules                               |

---

## 7. Contribution & Commit Conventions

Commit messages must follow the [Conventional Commits](https://www.conventionalcommits.org/) specification:

- `feat(scope): add new feature`
- `fix(scope): resolve bug`
- `chore(scope): update dependencies or tooling`
- `refactor(scope): internal code restructuring`
- `docs(scope): documentation updates`
- `test(scope): test additions or modifications`

Husky runs `commitlint` on `commit-msg` and `lint-staged` on `pre-commit`.

---

## 8. Status & Business Specifications

Phase 01 delivers the production-ready monorepo foundation. Business domain entities (customers, pawn tickets, loans, inventory, valuations, financial calculation rules) are intentionally marked **TBD** and will be implemented in subsequent phases upon stakeholder specification approval.
