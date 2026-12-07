import "server-only";
import crypto from "node:crypto";
import { cookies } from "next/headers";
import { db } from "./db";
import { forbidden, unauthorized } from "./api";
import {
  ACCESS_COOKIE,
  ACCESS_TTL_SEC,
  REFRESH_COOKIE,
  REFRESH_TTL_SEC,
  AppRole,
  signAccessToken,
  verifyAccessToken,
} from "./tokens";
import type { User } from "@prisma/client";

const secure = process.env.NODE_ENV === "production";

export function hashToken(token: string) {
  return crypto.createHmac("sha256", process.env.JWT_REFRESH_SECRET || "dev-only-refresh-secret").update(token).digest("hex");
}

/** Create a session: short-lived access JWT + rotating opaque refresh token (hashed in DB). */
export async function startSession(user: Pick<User, "id" | "role" | "adminRole" | "name">, userAgent?: string | null) {
  const refresh = crypto.randomBytes(32).toString("base64url");
  await db.session.create({
    data: {
      userId: user.id,
      refreshHash: hashToken(refresh),
      userAgent: userAgent?.slice(0, 200) ?? null,
      expiresAt: new Date(Date.now() + REFRESH_TTL_SEC * 1000),
    },
  });
  await setAuthCookies(user, refresh);
}

export async function setAuthCookies(user: Pick<User, "id" | "role" | "adminRole" | "name">, refresh?: string) {
  const access = await signAccessToken({ sub: user.id, role: user.role as AppRole, adminRole: user.adminRole, name: user.name });
  const jar = cookies();
  jar.set(ACCESS_COOKIE, access, { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: ACCESS_TTL_SEC });
  if (refresh)
    jar.set(REFRESH_COOKIE, refresh, { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: REFRESH_TTL_SEC });
}

/** Rotate refresh token. Returns the user if the refresh token was valid. */
export async function refreshSession(): Promise<User | null> {
  const jar = cookies();
  const rt = jar.get(REFRESH_COOKIE)?.value;
  if (!rt) return null;
  const session = await db.session.findUnique({ where: { refreshHash: hashToken(rt) }, include: { user: true } });
  if (!session || session.revokedAt || session.expiresAt < new Date() || session.user.status !== "ACTIVE") {
    clearAuthCookies();
    return null;
  }
  const next = crypto.randomBytes(32).toString("base64url");
  await db.session.update({
    where: { id: session.id },
    data: { refreshHash: hashToken(next), expiresAt: new Date(Date.now() + REFRESH_TTL_SEC * 1000) },
  });
  await setAuthCookies(session.user, next);
  return session.user;
}

export async function endSession() {
  const jar = cookies();
  const rt = jar.get(REFRESH_COOKIE)?.value;
  if (rt) await db.session.updateMany({ where: { refreshHash: hashToken(rt) }, data: { revokedAt: new Date() } });
  clearAuthCookies();
}

export function clearAuthCookies() {
  const jar = cookies();
  jar.delete(ACCESS_COOKIE);
  jar.delete(REFRESH_COOKIE);
}

/** Lightweight claims from the access cookie (no DB hit). For UI only. */
export async function getClaims() {
  return verifyAccessToken(cookies().get(ACCESS_COOKIE)?.value);
}

/** Load the current user from the DB. Use for every authorisation decision. */
export async function getCurrentUser(): Promise<User | null> {
  const claims = await getClaims();
  if (!claims) return null;
  const user = await db.user.findUnique({ where: { id: claims.sub } });
  if (!user || user.status !== "ACTIVE") return null;
  return user;
}

export async function requireUser(roles?: AppRole[]): Promise<User> {
  const user = await getCurrentUser();
  if (!user) throw unauthorized();
  if (roles && !roles.includes(user.role as AppRole)) throw forbidden();
  return user;
}

type AdminPerm = "SUPER_ADMIN" | "OPERATIONS" | "FINANCE" | "SUPPORT";

/** Admin with one of the given admin roles (SUPER_ADMIN always passes). */
export async function requireAdmin(perms?: AdminPerm[]): Promise<User> {
  const user = await requireUser(["ADMIN"]);
  if (user.adminRole === "SUPER_ADMIN") return user;
  if (perms && (!user.adminRole || !perms.includes(user.adminRole as AdminPerm))) throw forbidden();
  return user;
}

/** Owner's restaurant (first approved/pending one). */
export async function requireRestaurantOwner() {
  const user = await requireUser(["RESTAURANT_OWNER", "ADMIN"]);
  const restaurant = await db.restaurant.findFirst({ where: { ownerId: user.id }, orderBy: { createdAt: "asc" } });
  if (!restaurant) throw forbidden("No restaurant is linked to your account.");
  return { user, restaurant };
}

export async function requireRider() {
  const user = await requireUser(["RIDER"]);
  const rider = await db.rider.findUnique({ where: { userId: user.id } });
  if (!rider) throw forbidden("No rider profile is linked to your account.");
  return { user, rider };
}
