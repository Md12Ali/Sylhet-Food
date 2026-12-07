import { z } from "zod";
import { route, json, clientIp } from "@/lib/api";
import { readJson } from "@/lib/http";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";

export const POST = route<{ params: { id: string } }>(async (req, { params }) => {
  const admin = await requireAdmin(["SUPPORT", "OPERATIONS"]);
  const { status } = z.object({ status: z.enum(["VISIBLE", "HIDDEN"]) }).parse(await readJson(req));
  const r = await db.review.update({ where: { id: params.id }, data: { status } });
  const agg = await db.review.aggregate({ where: { restaurantId: r.restaurantId, status: "VISIBLE" }, _avg: { foodRating: true, serviceRating: true }, _count: true });
  await db.restaurant.update({
    where: { id: r.restaurantId },
    data: { ratingAvg: agg._count ? Math.round((((agg._avg.foodRating ?? 0) + (agg._avg.serviceRating ?? 0)) / 2) * 10) / 10 : 0, ratingCount: agg._count },
  });
  await audit(admin.id, `review.${status.toLowerCase()}`, "Review", params.id, undefined, clientIp(req));
  return json({ ok: true });
});
