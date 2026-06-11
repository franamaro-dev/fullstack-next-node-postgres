<div align="center">

# TaskForge

**Full-stack reference application — Next.js 14 · Node/Express/TypeScript · PostgreSQL.**
Typed end to end, 30 tests through the real HTTP surface, hardened containers, designed UI.

[![CI](https://github.com/franamaro-dev/fullstack-next-node-postgres/actions/workflows/ci.yml/badge.svg)](https://github.com/franamaro-dev/fullstack-next-node-postgres/actions)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Next.js 14](https://img.shields.io/badge/Next.js-14_App_Router-black?logo=next.js)](https://nextjs.org/)
[![Node 20](https://img.shields.io/badge/Node-20%2B-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-336791?logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Tests](https://img.shields.io/badge/tests-30_passing-2EA043)]()
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

</div>

> One small product, built the way production systems should be. The
> point is not the task list — it is every decision around it:
> authentication that can't leak, queries that can't be injected,
> deploys that can't surprise you on a Friday at 15:00.

---

## What's inside

| Area | What it demonstrates |
|------|----------------------|
| **Frontend** | Next.js 14 App Router, Server-Components-first (landing ships **0 KB JS**), client islands only for interaction, hand-written design system (fluid type, dark theme, motion-safe, accessible focus states) |
| **Backend** | Express + TypeScript `strict` + `noUncheckedIndexedAccess`, zod validation at the edge, central error handler (400/401/404/409/429/500 — never a surprise 200) |
| **Auth** | bcrypt hashing, JWT (8h) in an `httpOnly` cookie via BFF — client JS never sees the token; no user-enumeration oracle; fail-closed `JWT_SECRET` boot check |
| **Authorization** | Ownership enforced in the query (`owner_id = $user`), foreign resources read as 404, explicit admin role |
| **Database** | PostgreSQL 16: FK with `ON DELETE CASCADE`, `CHECK` constraints mirroring domain enums, index on the access path, parameterized queries only |
| **Resilience** | Per-IP rate limiting (strict on auth), 100 kb body cap, graceful shutdown with drain timeout |
| **Observability** | Structured JSON request logs (request-id, latency), `/metrics` counters, `/health` for orchestration |
| **Testing** | 30 tests via supertest against the real HTTP stack — auth flow, ownership isolation, rate limiting, security headers, token tampering |
| **Containers** | Multi-stage builds, non-root UID, healthchecks, Next standalone output, loopback-only published ports |
| **CI** | Per-package pipelines: typecheck → test → build (Node 20/22 matrix) + Docker build with layer cache |
| **Docs** | [Architecture](docs/architecture.md) with sequence diagrams + [3 ADRs](docs/adr) recording the trade-offs |

---

## Architecture

```mermaid
flowchart LR
    B[Browser] -->|same-origin, cookie httpOnly| W[Next.js 14<br/>RSC + BFF]
    W -->|Bearer JWT server-side| A[Express API<br/>TS strict + zod]
    A -->|parameterized SQL| P[(PostgreSQL 16)]

    style W fill:#111827,stroke:#6366f1,color:#fff
    style A fill:#111827,stroke:#22d3ee,color:#fff
    style P fill:#0c111c,stroke:#336791,color:#fff
```

The browser never talks to the API directly and never holds the token.
Full detail, request lifecycle and trade-off table: [docs/architecture.md](docs/architecture.md).

---

## Run it

### Everything in containers

```bash
cp .env.example .env   # set POSTGRES_PASSWORD and JWT_SECRET
docker compose up --build
```

- Web: http://127.0.0.1:3000 — register, sign in, manage tasks
- API: http://127.0.0.1:4000/health · `/metrics`

### Dev mode (no Docker, no database needed)

```bash
# Terminal 1 — API falls back to an in-memory store without DATABASE_URL
cd api && npm install && npm run dev

# Terminal 2
cd web && npm install && npm run dev
```

### Tests & checks

```bash
cd api && npm test          # 30 tests, ~2s, no services required
cd api && npm run typecheck
cd web && npm run typecheck && npm run lint && npm run build
```

---

## API surface

| Method | Path | Auth | Notes |
|--------|------|------|-------|
| `POST` | `/api/auth/register` | — | 201 → `{user, token}`; 409 on duplicate; rate-limited |
| `POST` | `/api/auth/login` | — | identical 401 for bad password / unknown email |
| `GET` | `/api/auth/me` | Bearer | current user |
| `GET` | `/api/tasks` | Bearer | own tasks (admin: all) |
| `POST` | `/api/tasks` | Bearer | zod-validated |
| `PATCH` | `/api/tasks/:id` | Bearer | partial update, 404 on foreign |
| `DELETE` | `/api/tasks/:id` | Bearer | 204 / 404 |
| `GET` | `/health` · `/metrics` | — | liveness · counters |

---

## Repository layout

```
.
├── api/                  # Express + TS strict
│   ├── src/              # domain · repos (pg + in-memory) · auth · middleware · app
│   └── test/             # 30 supertest specs
├── web/                  # Next.js 14 App Router
│   ├── app/              # landing · auth pages · tasks board · BFF routes
│   ├── lib/              # server-side API client
│   └── middleware.ts     # route protection
├── docs/
│   ├── architecture.md
│   └── adr/              # 0001 monorepo · 0002 BFF cookie auth · 0003 repository pattern
├── docker-compose.yml    # db + api + web, healthchecked, loopback ports
└── .github/workflows/ci.yml
```

---

## Design decisions (ADRs)

1. [Two independent packages, no workspace tooling](docs/adr/0001-two-package-monorepo.md)
2. [JWT in an httpOnly cookie, brokered by a BFF](docs/adr/0002-jwt-in-httponly-cookie-via-bff.md)
3. [Repository interfaces with raw SQL, no ORM](docs/adr/0003-repository-pattern-over-orm.md)

---

## License

[MIT](LICENSE) © Francisco Amaro Prieto

---

<div align="center">

Built by [Francisco Amaro](https://github.com/franamaro-dev) — Backend Engineer & SOC L1 Analyst
[LinkedIn](https://linkedin.com/in/franamaro) · [Email](mailto:franamaroprieto@gmail.com)

More: [verifactu-core](https://github.com/franamaro-dev/verifactu-core) · [voice-ai-agent](https://github.com/franamaro-dev/voice-ai-agent) · [barista-case-study](https://github.com/franamaro-dev/barista-case-study)

</div>
