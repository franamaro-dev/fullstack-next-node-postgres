import Link from "next/link";

// Pure Server Component: the landing ships zero client JavaScript.

const FEATURES = [
  {
    icon: "🔐",
    title: "Real authentication",
    body: "JWT in an httpOnly cookie via a BFF proxy — tokens never touch client JS. Rate-limited login with no user-enumeration oracle.",
  },
  {
    icon: "🧱",
    title: "Layered backend",
    body: "Express + TypeScript strict. Zod at the edge, repository pattern underneath: Postgres in production, in-memory in tests.",
  },
  {
    icon: "🧪",
    title: "30 tests, zero mock theatre",
    body: "Auth flow, ownership isolation, rate limiting, security headers — asserted through the real HTTP surface with supertest.",
  },
  {
    icon: "⚡",
    title: "RSC-first frontend",
    body: "Server Components render the data; client islands handle only interaction. This landing page ships 0 KB of JS.",
  },
  {
    icon: "📦",
    title: "Ships in containers",
    body: "Multi-stage, non-root Dockerfiles with healthchecks, composed with Postgres on loopback-only ports.",
  },
  {
    icon: "📈",
    title: "Observable by default",
    body: "Structured JSON request logs with request IDs, latency, and a /metrics endpoint with status-class counters.",
  },
];

export default function LandingPage() {
  return (
    <div className="shell">
      <nav className="nav" aria-label="Main">
        <span className="brand">
          <span className="brand-mark" aria-hidden />
          TaskForge
        </span>
        <span className="nav-actions">
          <Link className="btn btn-ghost" href="/login">
            Sign in
          </Link>
          <Link className="btn btn-primary" href="/register">
            Get started
          </Link>
        </span>
      </nav>

      <header className="hero">
        <span className="eyebrow">Full-stack reference application</span>
        <h1>
          Boring deploys.
          <br />
          <span className="grad">Verifiable engineering.</span>
        </h1>
        <p>
          A small product built end-to-end the way production systems should
          be: typed, tested, rate-limited, containerized — and pleasant to
          look at.
        </p>
        <span className="hero-cta">
          <Link className="btn btn-primary" href="/register">
            Create an account
          </Link>
          <a
            className="btn btn-ghost"
            href="https://github.com/franamaro-dev/fullstack-next-node-postgres"
          >
            Read the source
          </a>
        </span>
      </header>

      <section className="features" aria-label="Engineering highlights">
        {FEATURES.map((f) => (
          <article className="card" key={f.title}>
            <span className="icon" aria-hidden>
              {f.icon}
            </span>
            <h3>{f.title}</h3>
            <p>{f.body}</p>
          </article>
        ))}
      </section>

      <footer className="footer">
        <span>
          Built by{" "}
          <a href="https://github.com/franamaro-dev">Francisco Amaro</a> — MIT
          licensed
        </span>
        <span>
          <a href="https://github.com/franamaro-dev/fullstack-next-node-postgres">
            GitHub
          </a>
        </span>
      </footer>
    </div>
  );
}
