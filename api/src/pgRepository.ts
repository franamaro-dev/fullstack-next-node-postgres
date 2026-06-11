import type { Pool } from "pg";
import type {
  CreateTaskInput,
  Task,
  UpdateTaskInput,
  User,
  UserRole,
} from "./domain.js";
import {
  EmailTakenError,
  type TaskRepository,
  type UserRepository,
} from "./repository.js";

/* Parameterized queries only — SQL injection is not on the table. */

interface TaskRow {
  id: string;
  owner_id: string;
  title: string;
  status: Task["status"];
  created_at: Date;
  updated_at: Date;
}

interface UserRow {
  id: string;
  email: string;
  password_hash: string;
  role: UserRole;
  created_at: Date;
}

const toTask = (r: TaskRow): Task => ({
  id: r.id,
  ownerId: r.owner_id,
  title: r.title,
  status: r.status,
  createdAt: r.created_at.toISOString(),
  updatedAt: r.updated_at.toISOString(),
});

const toUser = (r: UserRow): User => ({
  id: r.id,
  email: r.email,
  passwordHash: r.password_hash,
  role: r.role,
  createdAt: r.created_at.toISOString(),
});

/** Idempotent schema bootstrap; safe to run on every boot. */
export async function initSchema(pool: Pool): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      email         TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role          TEXT NOT NULL DEFAULT 'member'
                    CHECK (role IN ('member','admin')),
      created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS tasks (
      id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      owner_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title       TEXT NOT NULL,
      status      TEXT NOT NULL DEFAULT 'todo'
                  CHECK (status IN ('todo','in_progress','done')),
      created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    CREATE INDEX IF NOT EXISTS idx_tasks_owner ON tasks(owner_id);
  `);
}

export class PgTaskRepository implements TaskRepository {
  constructor(private readonly pool: Pool) {}

  async list(ownerId: string, role: UserRole): Promise<Task[]> {
    const { rows } =
      role === "admin"
        ? await this.pool.query<TaskRow>(
            "SELECT * FROM tasks ORDER BY created_at DESC",
          )
        : await this.pool.query<TaskRow>(
            "SELECT * FROM tasks WHERE owner_id = $1 ORDER BY created_at DESC",
            [ownerId],
          );
    return rows.map(toTask);
  }

  async get(id: string, ownerId: string, role: UserRole): Promise<Task | null> {
    const { rows } =
      role === "admin"
        ? await this.pool.query<TaskRow>("SELECT * FROM tasks WHERE id = $1", [id])
        : await this.pool.query<TaskRow>(
            "SELECT * FROM tasks WHERE id = $1 AND owner_id = $2",
            [id, ownerId],
          );
    return rows[0] ? toTask(rows[0]) : null;
  }

  async create(ownerId: string, input: CreateTaskInput): Promise<Task> {
    const { rows } = await this.pool.query<TaskRow>(
      "INSERT INTO tasks (owner_id, title, status) VALUES ($1, $2, $3) RETURNING *",
      [ownerId, input.title, input.status],
    );
    return toTask(rows[0]!);
  }

  async update(
    id: string,
    ownerId: string,
    role: UserRole,
    input: UpdateTaskInput,
  ): Promise<Task | null> {
    const ownerClause = role === "admin" ? "" : "AND owner_id = $4";
    const params: unknown[] = [id, input.title ?? null, input.status ?? null];
    if (role !== "admin") params.push(ownerId);
    const { rows } = await this.pool.query<TaskRow>(
      `UPDATE tasks
         SET title = COALESCE($2, title),
             status = COALESCE($3, status),
             updated_at = now()
       WHERE id = $1 ${ownerClause}
       RETURNING *`,
      params,
    );
    return rows[0] ? toTask(rows[0]) : null;
  }

  async remove(id: string, ownerId: string, role: UserRole): Promise<boolean> {
    const res =
      role === "admin"
        ? await this.pool.query("DELETE FROM tasks WHERE id = $1", [id])
        : await this.pool.query(
            "DELETE FROM tasks WHERE id = $1 AND owner_id = $2",
            [id, ownerId],
          );
    return (res.rowCount ?? 0) > 0;
  }
}

export class PgUserRepository implements UserRepository {
  constructor(private readonly pool: Pool) {}

  async findByEmail(email: string): Promise<User | null> {
    const { rows } = await this.pool.query<UserRow>(
      "SELECT * FROM users WHERE email = $1",
      [email.toLowerCase()],
    );
    return rows[0] ? toUser(rows[0]) : null;
  }

  async findById(id: string): Promise<User | null> {
    const { rows } = await this.pool.query<UserRow>(
      "SELECT * FROM users WHERE id = $1",
      [id],
    );
    return rows[0] ? toUser(rows[0]) : null;
  }

  async create(
    email: string,
    passwordHash: string,
    role: UserRole = "member",
  ): Promise<User> {
    try {
      const { rows } = await this.pool.query<UserRow>(
        "INSERT INTO users (email, password_hash, role) VALUES ($1, $2, $3) RETURNING *",
        [email.toLowerCase(), passwordHash, role],
      );
      return toUser(rows[0]!);
    } catch (err: unknown) {
      // 23505 = unique_violation
      if (
        typeof err === "object" &&
        err !== null &&
        (err as { code?: string }).code === "23505"
      ) {
        throw new EmailTakenError(email);
      }
      throw err;
    }
  }
}
