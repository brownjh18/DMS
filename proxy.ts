import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/session";

export function proxy(request: NextRequest) {
  if (!request.cookies.has(SESSION_COOKIE)) {
    const url = request.nextUrl.clone();
    const callback = `${url.pathname}${url.search}`;
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(callback)}`;
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/departments/:path*", "/programs/:path*", "/users/:path*", "/registry/:path*", "/reports/:path*", "/logs/:path*", "/freeshow/:path*", "/account/:path*"],
};
