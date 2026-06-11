"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Task, TaskStatus } from "@/lib/api";

const STATUS_LABEL: Record<TaskStatus, string> = {
  todo: "To do",
  in_progress: "In progress",
  done: "Done",
};

export function TaskItem({ task }: { task: Task }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function setStatus(status: TaskStatus) {
    setBusy(true);
    try {
      await fetch(`/api/tasks/${task.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    try {
      await fetch(`/api/tasks/${task.id}`, { method: "DELETE" });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="task-row" data-status={task.status}>
      <span className="task-title">{task.title}</span>
      <select
        className="pill-select"
        data-status={task.status}
        value={task.status}
        disabled={busy}
        aria-label={`Status for "${task.title}"`}
        onChange={(e) => setStatus(e.target.value as TaskStatus)}
      >
        {(Object.keys(STATUS_LABEL) as TaskStatus[]).map((s) => (
          <option key={s} value={s}>
            {STATUS_LABEL[s]}
          </option>
        ))}
      </select>
      <button
        className="btn btn-danger"
        onClick={remove}
        disabled={busy}
        aria-label={`Delete "${task.title}"`}
      >
        ✕
      </button>
    </li>
  );
}
