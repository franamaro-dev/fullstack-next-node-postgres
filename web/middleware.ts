import { NextResponse, type NextRequest } from "next/server";

const TOKEN_COOKIE = "tf_token";

/**
 * Edge gatekeeper. Presence-only check by design: the secret stays on
 * the API, which rejects any invalid/expired token with 401 (and the
 * BFF then clears the cookie). The middleware just keeps obviously
 * unauthenticated traffic away from app pages. See ADR-0002.
 */
export function middleware(req: NextRequest) {
  const hasToken = Boolean(req.cookies.get(TOKEN_COOKIE)?.value);
  const { pathname } = req.nextUrl;

  const isAppArea = pathname.startsWith("/tasks");
  const isAuthPage = pathname === "/login" || pathname === "/register";

  if (isAppArea && !hasToken) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("from", pathname);
    return NextResponse.redirect(url);
  }
  if (isAuthPage && hasToken) {
    const url = req.nextUrl.clone();
    url.pathname = "/tasks";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/tasks/:path*", "/login", "/register"],
};
