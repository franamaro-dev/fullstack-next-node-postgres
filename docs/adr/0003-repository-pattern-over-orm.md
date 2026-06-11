# ADR-0003: Repository interfaces with raw SQL, no ORM

**Status**: accepted

## Context

Persistence needs: two entities, ownership scoping, a handful of
queries. The test suite must run fast anywhere, including CI without
services.

## Decision

Define `TaskRepository` / `UserRepository` interfaces. Provide a
Postgres implementation (parameterized `pg` queries, FK + CHECK
constraints) and an in-memory implementation with identical semantics
(including admin visibility and 404-on-foreign-resource).

Tests exercise the full HTTP stack against the in-memory
implementation; the SQL layer stays a thin mapping that is reviewable
line-by-line.

## Consequences

- The business layer is persistence-agnostic; swapping stores is a
  constructor change (`server.ts` already does it based on env).
- Tests are millisecond-fast and deterministic — no test containers.
- Risk accepted: in-memory and SQL behaviour can drift. Mitigated by
  keeping repository methods tiny and the SQL declarative; a
  Postgres-backed integration smoke (compose) covers the seam.
- An ORM (Drizzle/Prisma) earns its place when the entity count or
  migration churn grows; the interfaces make that adoption local.
