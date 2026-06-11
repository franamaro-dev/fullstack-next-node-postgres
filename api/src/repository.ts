import { randomUUID } from "node:crypto";
import type {
  CreateTaskInput,
  Task,
  UpdateTaskInput,
  User,
  UserRole,
} from "./domain.js";

/* --------------------------- Contracts --------------------------------
 * Business logic depends only on these interfaces, never on a concrete
 * driver. Tests run against the in-memory implementation; production
 * runs against Postgres. Swapping persistence is a config change.
 * ---------------------------------------------------------------------- */

export interface TaskRepository {
  /** Tasks visible to the given owner; admins see every task. */
  list(ownerId: string, role: UserRole): Promise<Task[]>;
  get(id: string, ownerId: string, role: UserRole): Promise<Task | null>;
  create(ownerId: string, input: CreateTaskInput): Promise<Task>;
  update(
    id: string,
    ownerId: string,
    role: UserRole,
    input: UpdateTaskInput,
  ): Promise<Task | null>;
  remove(id: string, ownerId: string, role: UserRole): Promise<boolean>;
}

export interface UserRepository {
  findByEmail(email: string): Promise<User | null>;
  findById(id: string): Promise<User | null>;
  create(email: string, passwordHash: string, role?: UserRole): Promise<User>;
}

/* ------------------------- In-memory tasks ---------------------------- */

export class InMemoryTaskRepository implements TaskRepository {
  private readonly store = new Map<string, Task>();

  private canSee(task: Task, ownerId: string, role: UserRole): boolean {
    return role === "admin" || task.ownerId === ownerId;
  }

  async list(ownerId: string, role: UserRole): Promise<Task[]> {
    return [...this.store.values()]
      .filter((t) => this.canSee(t, ownerId, role))
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  }

  async get(id: string, ownerId: string, role: UserRole): Promise<Task | null> {
    const task = this.store.get(id);
    // A foreign id reads as 404, not 403 — never confirm existence of
    // someone else's resource.
    if (!task || !this.canSee(task, ownerId, role)) return null;
    return task;
  }

  async create(ownerId: string, input: CreateTaskInput): Promise<Task> {
    const now = new Date().toISOString();
    const task: Task = {
      id: randomUUID(),
      ownerId,
      title: input.title,
      status: input.status,
      createdAt: now,
      updatedAt: now,
    };
    this.store.set(task.id, task);
    return task;
  }

  async update(
    id: string,
    ownerId: string,
    role: UserRole,
    input: UpdateTaskInput,
  ): Promise<Task | null> {
    const current = await this.get(id, ownerId, role);
    if (!current) return null;
    const next: Task = {
      ...current,
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
      updatedAt: new Date().toISOString(),
    };
    this.store.set(id, next);
    return next;
  }

  async remove(id: string, ownerId: string, role: UserRole): Promise<boolean> {
    const current = await this.get(id, ownerId, role);
    if (!current) return false;
    return this.store.delete(id);
  }
}

/* ------------------------- In-memory users ---------------------------- */

export class InMemoryUserRepository implements UserRepository {
  private readonly byId = new Map<string, User>();
  private readonly byEmail = new Map<string, string>();

  async findByEmail(email: string): Promise<User | null> {
    const id = this.byEmail.get(email.toLowerCase());
    return id ? (this.byId.get(id) ?? null) : null;
  }

  async findById(id: string): Promise<User | null> {
    return this.byId.get(id) ?? null;
  }

  async create(
    email: string,
    passwordHash: string,
    role: UserRole = "member",
  ): Promise<User> {
    const normalized = email.toLowerCase();
    if (this.byEmail.has(normalized)) {
      throw new EmailTakenError(normalized);
    }
    const user: User = {
      id: randomUUID(),
      email: normalized,
      passwordHash,
      role,
      createdAt: new Date().toISOString(),
    };
    this.byId.set(user.id, user);
    this.byEmail.set(normalized, user.id);
    return user;
  }
}

export class EmailTakenError extends Error {
  constructor(email: string) {
    super(`email already registered: ${email}`);
    this.name = "EmailTakenError";
  }
}
