"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

export function TaskComposer() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const value = title.trim();
    if (!value) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: value }),
      });
      if (!res.ok) throw new Error(`Could not create task (${res.status})`);
      setTitle("");
      router.refresh(); // re-render the Server Component with fresh data
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <form className="composer" onSubmit={onSubmit}>
        <input
          aria-label="New task title"
          placeholder="What needs doing?"
          value={title}
          maxLength={200}
          onChange={(e) => setTitle(e.target.value)}
          disabled={busy}
        />
        <button
          className="btn btn-primary"
          type="submit"
          disabled={busy || !title.trim()}
        >
          {busy ? "Adding…" : "Add task"}
        </button>
      </form>
      {error ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : null}
    </>
  );
}
