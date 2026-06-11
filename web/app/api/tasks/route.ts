import { NextResponse } from "next/server";
import { API_BASE, readToken } from "@/lib/api";

// Backend-for-frontend proxy: the browser talks same-origin to Next,
// Next talks server-side to the API with the cookie-held token. The
// API origin and JWT never reach client JavaScript, and CORS never
// enters the picture.

function unauthorized(): NextResponse {
  return NextResponse.json({ error: "not authenticated" }, { status: 401 });
}

export async function GET() {
  const token = readToken();
  if (!token) return unauthorized();
  const res = await fetch(`${API_BASE}/api/tasks`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  return NextResponse.json(await res.json(), { status: res.status });
}

export async function POST(req: Request) {
  const token = readToken();
  if (!token) return unauthorized();
  const payload = await req.json().catch(() => null);
  const res = await fetch(`${API_BASE}/api/tasks`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  return NextResponse.json(await res.json(), { status: res.status });
}
