import { NextRequest, NextResponse } from "next/server";

const SESSION_COOKIE_NAME = "__session";

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const requestHeaders = new Headers(req.headers);
  requestHeaders.set("x-pathname", pathname);

  // Allow login page to render without session cookie
  if (pathname === "/admin/login" || pathname.startsWith("/admin/login/")) {
    const res = NextResponse.next({ request: { headers: requestHeaders } });
    res.headers.set("X-Robots-Tag", "noindex, nofollow");
    return res;
  }

  const hasSessionCookie = Boolean(req.cookies.get(SESSION_COOKIE_NAME)?.value);
  const hasBearerHeader = Boolean(req.headers.get("authorization")?.startsWith("Bearer "));

  // Protect admin APIs & export-leads at the edge before route execution
  if (
    pathname.startsWith("/api/admin/") ||
    pathname === "/api/export-leads" ||
    pathname.startsWith("/api/upload/admin")
  ) {
    if (!hasSessionCookie && !hasBearerHeader) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.next({ request: { headers: requestHeaders } });
  }

  // Protect /admin/* pages at edge (full cryptographic + role check also runs in app/admin/layout.tsx)
  if (pathname.startsWith("/admin")) {
    if (!hasSessionCookie) {
      const loginUrl = new URL("/admin/login", req.url);
      loginUrl.searchParams.set("redirect", pathname);
      return NextResponse.redirect(loginUrl);
    }
    const res = NextResponse.next({ request: { headers: requestHeaders } });
    res.headers.set("X-Robots-Tag", "noindex, nofollow");
    return res;
  }

  return NextResponse.next({ request: { headers: requestHeaders } });
}

export const config = {
  matcher: [
    "/admin/:path*",
    "/api/admin/:path*",
    "/api/export-leads",
    "/api/upload/admin/:path*",
  ],
};
