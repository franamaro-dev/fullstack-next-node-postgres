import { NextResponse } from "next/server";
import { API_BASE, TOKEN_COOKIE } from "@/lib/api";

/** Proxy credentials to the API; on success move the JWT into an
 * httpOnly cookie so it never touches client-side JavaScript. */
export async function proxyCredentialFlow(
  req: Request,
  endpoint: "login" | "register",
): Promise<NextResponse> {
  const payload = await req.json().catch(() => null);
  if (!payload) {
    return NextResponse.json({ error: "invalid JSON" }, { status: 400 });
  }

  const upstream = await fetch(`${API_BASE}/api/auth/${endpoint}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    cache: "no-store",
  });
  const body = await upstream.json().catch(() => ({}));

  if (!upstream.ok) {
    return NextResponse.json(body, { status: upstream.status });
  }

  const res = NextResponse.json({ user: body.user }, { status: upstream.status });
  res.cookies.set(TOKEN_COOKIE, body.token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 8, // mirror the token's 8h TTL
  });
  return res;
}
