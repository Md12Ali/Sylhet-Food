import { z } from "zod";
import { route, json, clientIp } from "@/lib/api";
import { readJson } from "@/lib/http";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";

const schema = z.object({
  isActive: z.boolean().optional(),
  baseFee: z.number().min(0).max(5000).optional(),
  perKmFee: z.number().min(0).max(1000).optional(),
  minFee: z.number().min(0).max(5000).optional(),
  radiusKm: z.number().positive().max(50).optional(),
  maxKm: z.number().positive().max(50).optional(),
});

export const POST = route<{ params: { id: string } }>(async (req, { params }) => {
  const admin = await requireAdmin(["OPERATIONS"]);
  const b = schema.parse(await readJson(req));
  await db.deliveryZone.update({ where: { id: params.id }, data: b });
  await audit(admin.id, "zone.update", "DeliveryZone", params.id, b, clientIp(req));
  return json({ ok: true });
});
