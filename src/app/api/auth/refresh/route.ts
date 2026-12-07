import { NextResponse } from "next/server";
import { route, json } from "@/lib/api";
import { refreshSession } from "@/lib/auth";
import { safeNext } from "@/lib/http";

export const dynamic = "force-dynamic";

// Used by middleware when the access token expired: rotate tokens, then continue.
export const GET = route(async (req) => {
  const url = new URL(req.url);
  const next = safeNext(url.searchParams.get("next"));
  const user = await refreshSession();
  if (!user) return NextResponse.redirect(new URL(`/login?next=${encodeURIComponent(next)}`, url));
  return NextResponse.redirect(new URL(next, url));
});

// Used by the client fetch wrapper after a 401.
export const POST = route(async () => {
  const user = await refreshSession();
  return json({ ok: !!user }, user ? 200 : 401);
});
