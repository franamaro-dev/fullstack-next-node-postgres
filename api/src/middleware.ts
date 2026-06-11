import { randomUUID } from "node:crypto";
import type { NextFunction, Request, RequestHandler, Response } from "express";
import { verifyToken, type TokenClaims } from "./auth.js";

declare module "express-serve-static-core" {
  interface Request {
    user?: TokenClaims;
    requestId?: string;
  }
}

/* --------------------------- Observability ---------------------------- */

export interface Metrics {
  startedAt: number;
  requestsTotal: number;
  byStatusClass: Record<string, number>;
}

export function createMetrics(): Metrics {
  return { startedAt: Date.now(), requestsTotal: 0, byStatusClass: {} };
}

/** One structured JSON line per request: who, what, status, latency. */
export function requestLogger(metrics: Metrics, silent: boolean): RequestHandler {
  return (req, res, next) => {
    req.requestId = randomUUID();
    const start = process.hrtime.bigint();

    res.on("finish", () => {
      metrics.requestsTotal += 1;
      const statusClass = `${Math.floor(res.statusCode / 100)}xx`;
      metrics.byStatusClass[statusClass] =
        (metrics.byStatusClass[statusClass] ?? 0) + 1;

      if (silent) return;
      const ms = Number(process.hrtime.bigint() - start) / 1e6;
      console.log(
        JSON.stringify({
          ts: new Date().toISOString(),
          reqId: req.requestId,
          method: req.method,
          path: req.path,
          status: res.statusCode,
          ms: Math.round(ms * 10) / 10,
        }),
      );
    });

    next();
  };
}

/* ---------------------------- Rate limiting ---------------------------
 * Fixed-window counter per client IP. Deliberately dependency-free: the
 * point is showing the mechanism, and for a single instance it is
 * exactly what express-rate-limit does underneath. For a fleet you would
 * back the counter with Redis — same interface, different store.
 * ---------------------------------------------------------------------- */

export interface RateLimitOptions {
  windowMs: number;
  max: number;
}

interface WindowEntry {
  count: number;
  resetAt: number;
}

export function rateLimit({ windowMs, max }: RateLimitOptions): RequestHandler {
  const windows = new Map<string, WindowEntry>();

  return (req, res, next) => {
    const key = req.ip ?? "unknown";
    const now = Date.now();
    const entry = windows.get(key);

    if (!entry || now >= entry.resetAt) {
      windows.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }

    entry.count += 1;
    if (entry.count > max) {
      const retryAfterS = Math.ceil((entry.resetAt - now) / 1000);
      res.setHeader("Retry-After", String(retryAfterS));
      return res
        .status(429)
        .json({ error: "rate_limited", retryAfterSeconds: retryAfterS });
    }
    next();
  };
}

/* ------------------------------- Auth ---------------------------------- */

export function requireAuth(jwtSecret: string): RequestHandler {
  return (req: Request, res: Response, next: NextFunction) => {
    const header = req.headers.authorization;
    if (!header?.startsWith("Bearer ")) {
      return res.status(401).json({ error: "missing bearer token" });
    }
    const claims = verifyToken(header.slice("Bearer ".length), jwtSecret);
    if (!claims) {
      return res.status(401).json({ error: "invalid or expired token" });
    }
    req.user = claims;
    next();
  };
}

/* --------------------------- Security headers -------------------------- */

export const securityHeaders: RequestHandler = (_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Cache-Control", "no-store");
  next();
};
