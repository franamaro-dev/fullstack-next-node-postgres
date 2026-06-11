import express, {
  type Express,
  type NextFunction,
  type Request,
  type Response,
} from "express";
import { ZodError } from "zod";
import {
  hashPassword,
  resolveJwtSecret,
  signToken,
  verifyPassword,
} from "./auth.js";
import {
  CreateTaskInput,
  CredentialsInput,
  UpdateTaskInput,
  toPublicUser,
} from "./domain.js";
import {
  createMetrics,
  rateLimit,
  requestLogger,
  requireAuth,
  securityHeaders,
  type RateLimitOptions,
} from "./middleware.js";
import { EmailTakenError, type TaskRepository, type UserRepository } from "./repository.js";

export interface AppDeps {
  tasks: TaskRepository;
  users: UserRepository;
  config?: {
    jwtSecret?: string;
    silentLogs?: boolean;
    globalRateLimit?: RateLimitOptions;
    authRateLimit?: RateLimitOptions;
  };
}

export function createApp({ tasks, users, config = {} }: AppDeps): Express {
  const jwtSecret = config.jwtSecret ?? resolveJwtSecret();
  const metrics = createMetrics();
  const app = express();

  app.set("trust proxy", true); // correct client IPs behind nginx
  app.use(express.json({ limit: "100kb" }));
  app.use(securityHeaders);
  app.use(requestLogger(metrics, config.silentLogs ?? process.env.NODE_ENV === "test"));
  app.use(
    rateLimit(config.globalRateLimit ?? { windowMs: 60_000, max: 300 }),
  );

  /* ------------------------------ Meta ------------------------------- */

  app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.get("/metrics", (_req, res) => {
    res.json({
      uptimeSeconds: Math.round((Date.now() - metrics.startedAt) / 1000),
      requestsTotal: metrics.requestsTotal,
      byStatusClass: metrics.byStatusClass,
    });
  });

  /* ------------------------------ Auth ------------------------------- */

  const authLimiter = rateLimit(
    config.authRateLimit ?? { windowMs: 60_000, max: 10 },
  );

  app.post("/api/auth/register", authLimiter, async (req, res, next) => {
    try {
      const creds = CredentialsInput.parse(req.body);
      const user = await users.create(creds.email, await hashPassword(creds.password));
      const pub = toPublicUser(user);
      res.status(201).json({ user: pub, token: signToken(pub, jwtSecret) });
    } catch (e) {
      next(e);
    }
  });

  app.post("/api/auth/login", authLimiter, async (req, res, next) => {
    try {
      const creds = CredentialsInput.parse(req.body);
      const user = await users.findByEmail(creds.email);
      // Same response for unknown email and wrong password — no oracle.
      if (!user || !(await verifyPassword(creds.password, user.passwordHash))) {
        return res.status(401).json({ error: "invalid credentials" });
      }
      const pub = toPublicUser(user);
      res.json({ user: pub, token: signToken(pub, jwtSecret) });
    } catch (e) {
      next(e);
    }
  });

  const auth = requireAuth(jwtSecret);

  app.get("/api/auth/me", auth, async (req, res, next) => {
    try {
      const user = await users.findById(req.user!.sub);
      if (!user) return res.status(401).json({ error: "user no longer exists" });
      res.json({ user: toPublicUser(user) });
    } catch (e) {
      next(e);
    }
  });

  /* ------------------------------ Tasks ------------------------------ */

  app.get("/api/tasks", auth, async (req, res, next) => {
    try {
      res.json(await tasks.list(req.user!.sub, req.user!.role));
    } catch (e) {
      next(e);
    }
  });

  // noUncheckedIndexedAccess types params as string | undefined; the
  // route shape guarantees :id, but an explicit guard keeps the types
  // honest without assertions.
  const requireId = (req: Request, res: Response): string | null => {
    const { id } = req.params;
    if (!id) {
      res.status(400).json({ error: "missing id" });
      return null;
    }
    return id;
  };

  app.get("/api/tasks/:id", auth, async (req, res, next) => {
    try {
      const id = requireId(req, res);
      if (id === null) return;
      const task = await tasks.get(id, req.user!.sub, req.user!.role);
      if (!task) return res.status(404).json({ error: "task not found" });
      res.json(task);
    } catch (e) {
      next(e);
    }
  });

  app.post("/api/tasks", auth, async (req, res, next) => {
    try {
      const input = CreateTaskInput.parse(req.body);
      res.status(201).json(await tasks.create(req.user!.sub, input));
    } catch (e) {
      next(e);
    }
  });

  app.patch("/api/tasks/:id", auth, async (req, res, next) => {
    try {
      const id = requireId(req, res);
      if (id === null) return;
      const input = UpdateTaskInput.parse(req.body);
      const task = await tasks.update(id, req.user!.sub, req.user!.role, input);
      if (!task) return res.status(404).json({ error: "task not found" });
      res.json(task);
    } catch (e) {
      next(e);
    }
  });

  app.delete("/api/tasks/:id", auth, async (req, res, next) => {
    try {
      const id = requireId(req, res);
      if (id === null) return;
      const ok = await tasks.remove(id, req.user!.sub, req.user!.role);
      if (!ok) return res.status(404).json({ error: "task not found" });
      res.status(204).end();
    } catch (e) {
      next(e);
    }
  });

  /* --------------------------- Error handling ------------------------ */
  // Central handler: validation -> 400, conflicts -> 409, the rest ->
  // 500 with no stack leak. Predictable failures, no surprise 200s.

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof ZodError) {
      return res.status(400).json({
        error: "validation_error",
        details: err.issues.map((i) => ({
          path: i.path.join("."),
          message: i.message,
        })),
      });
    }
    if (err instanceof EmailTakenError) {
      return res.status(409).json({ error: "email already registered" });
    }
    console.error("unhandled error:", err);
    res.status(500).json({ error: "internal_error" });
  });

  return app;
}
