# ADR-0002: JWT in an httpOnly cookie, brokered by a BFF

**Status**: accepted

## Context

The browser needs a session. Storing a JWT in localStorage exposes it
to any XSS; pointing the browser straight at the API forces CORS and
leaks the API origin and token handling into client code.

## Decision

The Next.js layer acts as a Backend-for-Frontend. Credentials POST to
Next route handlers, which call the API server-side and move the
returned JWT into an `httpOnly`, `SameSite=Lax`, `Secure` (in prod)
cookie. All subsequent browser calls are same-origin to Next, which
forwards them with `Authorization: Bearer` server-side.

Next middleware does a presence-only cookie check for routing UX; real
verification happens at the API on every request.

## Consequences

- Client JavaScript can never read the token; XSS cannot exfiltrate it.
- No CORS surface at all.
- The signing secret exists in exactly one service (the API).
- Cost: every browser request makes one extra server-side hop, and the
  edge cannot reject expired tokens without a round-trip — acceptable
  here; revisit with edge JWT verification if that round-trip matters.
