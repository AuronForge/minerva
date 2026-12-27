import { NextResponse, type NextRequest } from "next/server";
import { resolveSubdomainPath } from "./lib/domains";

export function middleware(request: NextRequest) {
  const baseDomain = process.env.MINERVA_BASE_DOMAIN?.trim().toLowerCase() || null;
  if (!baseDomain) {
    return NextResponse.next();
  }

  const host =
    request.headers.get("x-minerva-host") ||
    request.headers.get("x-forwarded-host") ||
    request.headers.get("host");
  const { pathname } = request.nextUrl;

  const resolution = resolveSubdomainPath(host, pathname, baseDomain);
  if (resolution.kind !== "none" && resolution.rewritePath) {
    const url = request.nextUrl.clone();
    url.pathname = resolution.rewritePath;
    const res = NextResponse.rewrite(url);
    res.headers.set("x-minerva-subdomain-kind", resolution.kind);
    return res;
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|brand|favicon.ico|icon.svg).*)"],
};
