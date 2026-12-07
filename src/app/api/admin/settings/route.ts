import { z } from "zod";
import { route, json, clientIp } from "@/lib/api";
import { readJson } from "@/lib/http";
import { requireAdmin } from "@/lib/auth";
import { saveSettings } from "@/lib/settings";
import { audit } from "@/lib/audit";

const schema = z.object({
  serviceChargeRate: z.number().min(0).max(20),
  serviceChargeCapBdt: z.number().min(0).max(1000),
  riderBaseBdt: z.number().min(0).max(1000),
  riderPerKmBdt: z.number().min(0).max(500),
  defaultCommissionRate: z.number().min(0).max(60),
  assignmentOfferSeconds: z.number().int().min(15).max(600),
  assignmentMaxPickupKm: z.number().min(0.5).max(30),
  autoAssign: z.boolean(),
  bkashGatewayFeePercent: z.number().min(0).max(5),
  maintenanceMode: z.boolean(),
  supportPhone: z.string().trim().max(30),
  supportEmail: z.string().trim().max(120),
  homepageBanner: z.string().trim().max(200),
}).partial();

export const POST = route(async (req) => {
  const admin = await requireAdmin(["SUPER_ADMIN"]);
  const b = schema.parse(await readJson(req));
  const v = await saveSettings(b);
  await audit(admin.id, "settings.update", "SystemSetting", "platform", b, clientIp(req));
  return json({ settings: v });
});
