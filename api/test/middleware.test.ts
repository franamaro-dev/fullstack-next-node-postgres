import { describe, expect, it } from "vitest";
import { makeApi, registerAndLogin } from "./helpers.js";

describe("rate limiting", () => {
  it("returns 429 with Retry-After once the auth window is exhausted", async () => {
    const { api } = makeApi({
      authRateLimit: { windowMs: 60_000, max: 3 },
    });

    const attempt = () =>
      api
        .post("/api/auth/login")
        .send({ email: "x@example.com", password: "password-123" });

    for (let i = 0; i < 3; i++) {
      expect((await attempt()).status).toBe(401); // wrong creds, inside limit
    }
    const blocked = await attempt();
    expect(blocked.status).toBe(429);
    expect(blocked.body.error).toBe("rate_limited");
    expect(Number(blocked.headers["retry-after"])).toBeGreaterThan(0);
  });

  it("does not throttle within the limit", async () => {
    const { api } = makeApi({ authRateLimit: { windowMs: 60_000, max: 50 } });
    for (let i = 0; i < 10; i++) {
      const r = await api
        .post("/api/auth/login")
        .send({ email: "x@example.com", password: "password-123" });
      expect(r.status).toBe(401);
    }
  });
});

describe("observability", () => {
  it("exposes request counters on /metrics", async () => {
    const { api } = makeApi();
    await api.get("/health");
    await api.get("/health");
    const res = await api.get("/metrics");
    expect(res.status).toBe(200);
    expect(res.body.requestsTotal).toBeGreaterThanOrEqual(2);
    expect(res.body.byStatusClass["2xx"]).toBeGreaterThanOrEqual(2);
    expect(res.body.uptimeSeconds).toBeGreaterThanOrEqual(0);
  });
});

describe("security headers", () => {
  it("sets hardening headers on every response", async () => {
    const { api } = makeApi();
    const res = await api.get("/health");
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
    expect(res.headers["x-frame-options"]).toBe("DENY");
    expect(res.headers["referrer-policy"]).toBe("no-referrer");
  });

  it("rejects oversized JSON bodies", async () => {
    const { api } = makeApi();
    const { token } = await registerAndLogin(api);
    const huge = "x".repeat(200_000); // > 100kb limit
    const res = await api
      .post("/api/tasks")
      .set({ Authorization: `Bearer ${token}` })
      .send({ title: huge });
    // 400 (zod max) or 413 (body limit) both acceptable rejections;
    // the invariant is: never 2xx.
    expect(res.status).toBeGreaterThanOrEqual(400);
  });
});
