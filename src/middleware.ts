import { NextResponse, type NextRequest } from "next/server";
import { ACCESS_COOKIE, REFRESH_COOKIE, verifyAccessToken } from "@/lib/tokens";

const PROTECTED: { prefix: string; roles?: string[] }[] = [
  { prefix: "/account" },
  { prefix: "/checkout" },
  { prefix: "/orders" },
  { prefix: "/partner/apply" },
  { prefix: "/rider/apply" },
  { prefix: "/restaurant-dashboard", roles: ["RESTAURANT_OWNER", "ADMIN"] },
  { prefix: "/rider/dashboard", roles: ["RIDER"] },
  { prefix: "/admin", roles: ["ADMIN"] },
];

export async function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const claims = await verifyAccessToken(req.cookies.get(ACCESS_COOKIE)?.value);
  const hasRefresh = !!req.cookies.get(REFRESH_COOKIE)?.value;
  const next = encodeURIComponent(pathname + search);

  // Access token expired but refresh token present → rotate silently, then come back.
  if (!claims && hasRefresh && req.method === "GET") {
    return NextResponse.redirect(new URL(`/api/auth/refresh?next=${next}`, req.url));
  }

  const rule = PROTECTED.find((p) => pathname === p.prefix || pathname.startsWith(p.prefix + "/"));
  if (!rule) return NextResponse.next();
  if (!claims) return NextResponse.redirect(new URL(`/login?next=${next}`, req.url));
  // Role claim is a UI gate only; every API and page re-checks the user in the database.
  if (rule.roles && !rule.roles.includes(claims.role)) return NextResponse.redirect(new URL("/?denied=1", req.url));
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|svg|webp|ico)$).*)"],
};
