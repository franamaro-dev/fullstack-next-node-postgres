// Server-side client for the TaskForge API. Runs only in Server
// Components and Route Handlers — the browser never sees the API origin
// or the bearer token.

import { cookies } from "next/headers";

export const API_BASE = process.env.API_BASE_URL ?? "http://localhost:4000";
export const TOKEN_COOKIE = "tf_token";

export type TaskStatus = "todo" | "in_progress" | "done";

export interface Task {
  id: string;
  ownerId: string;
  title: string;
  status: TaskStatus;
  createdAt: string;
  updatedAt: string;
}

export interface PublicUser {
  id: string;
  email: string;
  role: "member" | "admin";
  createdAt: string;
}

export function readToken(): string | null {
  return cookies().get(TOKEN_COOKIE)?.value ?? null;
}

async function apiFetch<T>(path: string, token: string): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store", // mutable data — never serve stale
  });
  if (!res.ok) {
    throw new ApiError(res.status, await res.text());
  }
  return res.json() as Promise<T>;
}

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    body: string,
  ) {
    super(`API ${status}: ${body.slice(0, 200)}`);
    this.name = "ApiError";
  }
}

export async function getTasks(token: string): Promise<Task[]> {
  return apiFetch<Task[]>("/api/tasks", token);
}

export async function getMe(token: string): Promise<PublicUser> {
  const { user } = await apiFetch<{ user: PublicUser }>("/api/auth/me", token);
  return user;
}
