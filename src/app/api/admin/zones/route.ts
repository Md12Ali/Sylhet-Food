import { z } from "zod";
import { route, json, clientIp } from "@/lib/api";
import { readJson } from "@/lib/http";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";

const zoneSchema = z.object({
  name: z.string().trim().min(2).max(60),
  centerLat: z.number().min(20).max(27),
  centerLng: z.number().min(88).max(93),
  radiusKm: z.number().positive().max(50),
  baseFee: z.number().min(0).max(5000),
  baseKm: z.number().min(0).max(50),
  perKmFee: z.number().min(0).max(1000),
  minFee: z.number().min(0).max(5000),
  maxKm: z.number().positive().max(50),
  isActive: z.boolean().default(true),
});

export const POST = route(async (req) => {
  const admin = await requireAdmin(["OPERATIONS"]);
  const b = zoneSchema.parse(await readJson(req));
  const z1 = await db.deliveryZone.create({ data: b });
  await audit(admin.id, "zone.create", "DeliveryZone", z1.id, b, clientIp(req));
  return json({ zone: z1 }, 201);
});
