import { z } from "zod";
import { route, json, clientIp } from "@/lib/api";
import { readJson } from "@/lib/http";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { processRefund } from "@/server/orders";

const schema = z.object({ action: z.enum(["process", "reject"]), reference: z.string().trim().max(80).optional(), note: z.string().trim().max(200).optional() });

export const POST = route<{ params: { id: string } }>(async (req, { params }) => {
  const admin = await requireAdmin(["FINANCE"]);
  const b = schema.parse(await readJson(req));
  if (b.action === "process") await processRefund(params.id, admin.id, b.reference || undefined);
  else await db.refund.update({ where: { id: params.id }, data: { status: "REJECTED", processedById: admin.id } });
  await audit(admin.id, `refund.${b.action}`, "Refund", params.id, b, clientIp(req));
  return json({ ok: true });
});
