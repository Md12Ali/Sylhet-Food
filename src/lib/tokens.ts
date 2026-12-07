// Edge-safe token helpers (used by middleware and Node routes).
import { SignJWT, jwtVerify } from "jose";

export const ACCESS_COOKIE = "sf_at";
export const REFRESH_COOKIE = "sf_rt";
export const ACCESS_TTL_SEC = 15 * 60;
export const REFRESH_TTL_SEC = 30 * 24 * 60 * 60;

export type AppRole = "CUSTOMER" | "RESTAURANT_OWNER" | "RIDER" | "ADMIN";

export interface AccessClaims {
  sub: string;
  role: AppRole;
  adminRole?: string | null;
  name?: string | null;
}

function key() {
  const secret =
    process.env.JWT_ACCESS_SECRET ||
    (process.env.NODE_ENV !== "production" ? "dev-only-access-secret-change-me-0000000000" : "");
  if (!secret) throw new Error("JWT_ACCESS_SECRET is not set");
  return new TextEncoder().encode(secret);
}

export async function signAccessToken(c: AccessClaims): Promise<string> {
  return new SignJWT({ role: c.role, adminRole: c.adminRole ?? null, name: c.name ?? null })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(c.sub)
    .setIssuedAt()
    .setIssuer("sylhet-food")
    .setExpirationTime(`${ACCESS_TTL_SEC}s`)
    .sign(key());
}

export async function verifyAccessToken(token: string | undefined): Promise<AccessClaims | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key(), { issuer: "sylhet-food" });
    if (!payload.sub) return null;
    return {
      sub: payload.sub,
      role: payload.role as AppRole,
      adminRole: (payload.adminRole as string | null) ?? null,
      name: (payload.name as string | null) ?? null,
    };
  } catch {
    return null;
  }
}
