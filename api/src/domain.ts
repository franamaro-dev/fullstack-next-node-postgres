import { z } from "zod";

/* ------------------------------- Tasks -------------------------------- */

export const TaskStatus = z.enum(["todo", "in_progress", "done"]);
export type TaskStatus = z.infer<typeof TaskStatus>;

export interface Task {
  id: string;
  ownerId: string;
  title: string;
  status: TaskStatus;
  createdAt: string; // ISO-8601 UTC
  updatedAt: string;
}

// Input validation lives at the edge so nothing malformed reaches the
// repository — the kind of guardrail that keeps Friday deploys boring.
export const CreateTaskInput = z.object({
  title: z.string().trim().min(1, "title is required").max(200),
  status: TaskStatus.default("todo"),
});
export type CreateTaskInput = z.infer<typeof CreateTaskInput>;

export const UpdateTaskInput = z
  .object({
    title: z.string().trim().min(1).max(200).optional(),
    status: TaskStatus.optional(),
  })
  .refine((v) => v.title !== undefined || v.status !== undefined, {
    message: "at least one field (title, status) must be provided",
  });
export type UpdateTaskInput = z.infer<typeof UpdateTaskInput>;

/* ------------------------------- Users -------------------------------- */

export const UserRole = z.enum(["member", "admin"]);
export type UserRole = z.infer<typeof UserRole>;

export interface User {
  id: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  createdAt: string;
}

/** What the API is allowed to return — passwordHash never leaves. */
export type PublicUser = Omit<User, "passwordHash">;

export const toPublicUser = ({ passwordHash: _ph, ...rest }: User): PublicUser =>
  rest;

export const CredentialsInput = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(8, "password must be at least 8 characters").max(128),
});
export type CredentialsInput = z.infer<typeof CredentialsInput>;
