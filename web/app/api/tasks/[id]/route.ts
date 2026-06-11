import { NextResponse } from "next/server";
import { API_BASE, readToken } from "@/lib/api";

interface Params {
  params: { id: string };
}

function unauthorized(): NextResponse {
  return NextResponse.json({ error: "not authenticated" }, { status: 401 });
}

export async function PATCH(req: Request, { params }: Params) {
  const token = readToken();
  if (!token) return unauthorized();
  const payload = await req.json().catch(() => null);
  const res = await fetch(`${API_BASE}/api/tasks/${params.id}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  return NextResponse.json(await res.json(), { status: res.status });
}

export async function DELETE(_req: Request, { params }: Params) {
  const token = readToken();
  if (!token) return unauthorized();
  const res = await fetch(`${API_BASE}/api/tasks/${params.id}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (res.status === 204) return new NextResponse(null, { status: 204 });
  return NextResponse.json(await res.json().catch(() => ({})), {
    status: res.status,
  });
}
