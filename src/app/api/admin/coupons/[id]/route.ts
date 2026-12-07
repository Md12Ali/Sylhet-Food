import { z } from "zod";
import { route, json, clientIp } from "@/lib/api";
import { readJson } from "@/lib/http";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";

export const POST = route<{ params: { id: string } }>(async (req, { params }) => {
  const admin = await requireAdmin(["OPERATIONS", "FINANCE"]);
  const { isActive } = z.object({ isActive: z.boolean() }).parse(await readJson(req));
  await db.coupon.update({ where: { id: params.id }, data: { isActive } });
  await audit(admin.id, isActive ? "coupon.activate" : "coupon.deactivate", "Coupon", params.id, undefined, clientIp(req));
  return json({ ok: true });
});
