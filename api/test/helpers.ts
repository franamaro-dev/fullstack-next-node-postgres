import supertest from "supertest";
import type TestAgent from "supertest/lib/agent.js";
import { createApp, type AppDeps } from "../src/app.js";
import {
  InMemoryTaskRepository,
  InMemoryUserRepository,
} from "../src/repository.js";

export const TEST_SECRET = "test-secret-string-of-at-least-32-chars!";

export function makeApi(
  config: AppDeps["config"] = {},
): { api: TestAgent; users: InMemoryUserRepository } {
  const users = new InMemoryUserRepository();
  const app = createApp({
    tasks: new InMemoryTaskRepository(),
    users,
    config: {
      jwtSecret: TEST_SECRET,
      silentLogs: true,
      // Generous defaults so unrelated tests never trip the limiter.
      globalRateLimit: { windowMs: 60_000, max: 10_000 },
      authRateLimit: { windowMs: 60_000, max: 10_000 },
      ...config,
    },
  });
  return { api: supertest(app), users };
}

export async function registerAndLogin(
  api: TestAgent,
  email = "user@example.com",
  password = "password-123",
): Promise<{ token: string; userId: string }> {
  const res = await api.post("/api/auth/register").send({ email, password });
  if (res.status !== 201) {
    throw new Error(`register failed in helper: ${res.status} ${res.text}`);
  }
  return { token: res.body.token, userId: res.body.user.id };
}
