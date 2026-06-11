import { redirect } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import {
  ApiError,
  getMe,
  getTasks,
  readToken,
  type PublicUser,
  type Task,
} from "@/lib/api";
import { LogoutButton } from "./LogoutButton";
import { TaskComposer } from "./TaskComposer";
import { TaskItem } from "./TaskItem";

export const metadata: Metadata = { title: "Your tasks" };
export const dynamic = "force-dynamic";

export default async function TasksPage() {
  const token = readToken();
  if (!token) redirect("/login"); // middleware guards too; belt and braces

  let me: PublicUser;
  let tasks: Task[];
  try {
    [me, tasks] = await Promise.all([getMe(token), getTasks(token)]);
  } catch (err) {
    // Expired/invalid token -> back through login; anything else surfaces.
    if (err instanceof ApiError && err.status === 401) redirect("/login");
    throw err;
  }

  const open = tasks.filter((t) => t.status !== "done").length;

  return (
    <div className="shell">
      <nav className="nav" aria-label="Main">
        <Link className="brand" href="/">
          <span className="brand-mark" aria-hidden />
          TaskForge
        </Link>
        <span className="nav-actions">
          <LogoutButton />
        </span>
      </nav>

      <header className="board-head">
        <div>
          <h1>Your tasks</h1>
          <p className="who">
            {me.email} · {me.role} · {open} open / {tasks.length} total
          </p>
        </div>
      </header>

      <TaskComposer />

      {tasks.length === 0 ? (
        <div className="empty">
          <strong>Nothing here yet</strong>
          <span>Add your first task above — it persists in PostgreSQL.</span>
        </div>
      ) : (
        <ul className="task-list">
          {tasks.map((t) => (
            <TaskItem key={t.id} task={t} />
          ))}
        </ul>
      )}
    </div>
  );
}
