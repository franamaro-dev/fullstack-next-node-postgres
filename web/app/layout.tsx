import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "TaskForge — full-stack reference application",
    template: "%s · TaskForge",
  },
  description:
    "Production-grade reference: Next.js 14 App Router + Node/Express/TypeScript + PostgreSQL, with JWT auth, rate limiting and full test coverage.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
