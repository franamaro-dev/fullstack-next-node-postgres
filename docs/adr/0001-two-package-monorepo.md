# ADR-0001: Two independent packages in one repository

**Status**: accepted

## Context

The project ships a web frontend and an HTTP API. Options considered:
one Next.js app with API routes doing everything; npm workspaces with
shared packages; or two self-contained packages in one repo.

## Decision

Two independent packages (`api/`, `web/`), each with its own
`package.json`, lockfile, tsconfig, Dockerfile and CI job. No workspace
tooling, no shared code package.

## Consequences

- Each deployable builds, tests and ships alone — CI is two clean
  pipelines, images stay minimal.
- The API is consumable by other clients (mobile, CLI, partners)
  because it never assumed Next.js existed.
- Type duplication at the boundary (Task, User) is the accepted cost;
  the shapes are small and validated at runtime by zod on the API side
  anyway. A shared types package becomes worth it only when a third
  consumer appears.
