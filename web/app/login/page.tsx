import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { AuthForm } from "../AuthForm";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <div className="shell">
      <nav className="nav" aria-label="Main">
        <Link className="brand" href="/">
          <span className="brand-mark" aria-hidden />
          TaskForge
        </Link>
      </nav>
      <main className="auth-wrap">
        <Suspense>
          <AuthForm mode="login" />
        </Suspense>
      </main>
    </div>
  );
}
