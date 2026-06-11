# Architecture

## System overview

```mermaid
flowchart LR
    B[Browser] -->|same-origin HTTPS| W[Next.js 14<br/>RSC + BFF routes]
    W -->|Bearer JWT, server-side| A[Express API<br/>TypeScript strict]
    A -->|parameterized SQL| P[(PostgreSQL 16)]

    subgraph Client islands
        B
    end
    style W fill:#111827,stroke:#6366f1,color:#fff
    style A fill:#111827,stroke:#22d3ee,color:#fff
    style P fill:#0c111c,stroke:#336791,color:#fff
```

Three processes, one responsibility each:

| Piece | Owns | Never does |
|-------|------|-----------|
| **web** (Next.js) | Rendering, session cookie, BFF proxying | Talk to Postgres, hold business rules |
| **api** (Express) | Auth, validation, business rules, persistence | Render HTML, trust any input |
| **db** (Postgres) | Durability, relational integrity (FK, CHECK) | — |

## Request lifecycle (authenticated)

```mermaid
sequenceDiagram
    participant B as Browser
    participant W as Next BFF
    participant A as API
    participant P as Postgres

    B->>W: POST /api/tasks {title} (cookie tf_token)
    W->>A: POST /api/tasks + Authorization: Bearer <jwt>
    A->>A: zod parse · rate-limit · verify JWT
    A->>P: INSERT ... WHERE owner_id = $user (parameterized)
    P-->>A: row
    A-->>W: 201 JSON
    W-->>B: 201 JSON
    B->>W: router.refresh() → RSC re-render with fresh list
```

## Security model

- **Token transport**: JWT lives in an `httpOnly` cookie scoped to the
  web origin. Client JavaScript can never read it; XSS cannot exfiltrate
  the session. The API origin is reachable only server-side.
- **Fail-closed boot**: in production the API refuses to start without a
  ≥32-char `JWT_SECRET`. No guessable defaults.
- **No enumeration oracle**: wrong password and unknown email return the
  exact same 401 body. Registration conflicts return 409 only after a
  validated, rate-limited request.
- **Ownership at the query layer**: every task query carries
  `owner_id = $user` (admins excepted, explicitly). A missing row and a
  forbidden row are both 404 — existence is never confirmed.
- **Throttling**: fixed-window limiter, stricter on `/api/auth/*`
  (10/min) than globally (300/min). `Retry-After` is honest.
- **Headers**: `nosniff`, `DENY` framing, no referrer, `no-store`.
- **Containers**: non-root UID 10001, multi-stage builds, healthchecks,
  loopback-only published ports.

## Persistence strategy

`TaskRepository` / `UserRepository` interfaces with two implementations:

- **Postgres** (production): parameterized queries, FK with
  `ON DELETE CASCADE`, `CHECK` constraints mirroring the zod enums,
  index on `tasks(owner_id)`.
- **In-memory** (tests + keyless dev): identical contract, zero setup.

The 30-test suite runs against the in-memory implementation through the
real HTTP stack (supertest) — fast, deterministic, no test containers —
while the SQL implementation stays a thin, reviewable mapping layer.

## Observability

- One structured JSON log line per request: `reqId`, method, path,
  status, latency ms.
- `/metrics`: uptime, total requests, counters by status class.
- `/health`: liveness for container orchestration.

## Deliberate trade-offs

| Decision | Why | When to revisit |
|----------|-----|-----------------|
| Fixed-window rate limit in memory | Honest for a single instance; zero deps | Multi-instance → Redis-backed store, same middleware contract |
| `CREATE TABLE IF NOT EXISTS` bootstrap | Reviewable, idempotent, fits the scope | Real migrations (e.g. node-pg-migrate) once schema evolves |
| Presence-only token check in Next middleware | Keeps the secret in one place (API) | Shared secret/JWKS at the edge if redirect-on-401 UX isn't enough |
| No ORM | Shows SQL fluency; queries are 1:1 with intent | Drizzle/Prisma when entity count grows |
