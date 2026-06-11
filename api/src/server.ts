import pg from "pg";
import { createApp } from "./app.js";
import {
  initSchema,
  PgTaskRepository,
  PgUserRepository,
} from "./pgRepository.js";
import {
  InMemoryTaskRepository,
  InMemoryUserRepository,
  type TaskRepository,
  type UserRepository,
} from "./repository.js";

const PORT = Number(process.env.PORT ?? 4000);
const DATABASE_URL = process.env.DATABASE_URL;

interface Repos {
  tasks: TaskRepository;
  users: UserRepository;
}

async function buildRepos(): Promise<Repos> {
  if (!DATABASE_URL) {
    console.warn(
      "DATABASE_URL unset — using in-memory repositories (non-persistent, dev only)",
    );
    return {
      tasks: new InMemoryTaskRepository(),
      users: new InMemoryUserRepository(),
    };
  }
  const pool = new pg.Pool({ connectionString: DATABASE_URL, max: 10 });
  await initSchema(pool);
  console.log("connected to PostgreSQL, schema ready");
  return { tasks: new PgTaskRepository(pool), users: new PgUserRepository(pool) };
}

async function main(): Promise<void> {
  const repos = await buildRepos();
  const app = createApp(repos);
  const server = app.listen(PORT, () => {
    console.log(`API listening on :${PORT}`);
  });

  // Graceful shutdown so a deploy/rollback never severs in-flight
  // requests mid-write.
  const shutdown = (sig: string) => {
    console.log(`${sig} received, draining...`);
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(1), 10_000).unref(); // hard stop fallback
  };
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}

main().catch((e) => {
  console.error("fatal startup error:", e);
  process.exit(1);
});
