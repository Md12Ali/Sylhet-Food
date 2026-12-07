import { z } from "zod";
import { route, json, forbidden } from "@/lib/api";
import { readJson } from "@/lib/http";
import { requireRider } from "@/lib/auth";
import { db } from "@/lib/db";

export const POST = route(async (req) => {
  const { rider } = await requireRider();
  if (rider.status !== "APPROVED") throw forbidden("Your rider account is not approved yet.");
  const { isOnline } = z.object({ isOnline: z.boolean() }).parse(await readJson(req));
  await db.rider.update({ where: { id: rider.id }, data: { isOnline } });
  return json({ ok: true, isOnline });
});
