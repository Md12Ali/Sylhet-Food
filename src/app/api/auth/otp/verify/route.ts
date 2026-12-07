import { z } from "zod";
import { route, json, badRequest, forbidden, clientIp } from "@/lib/api";
import { readJson } from "@/lib/http";
import { rateLimit } from "@/lib/rateLimit";
import { normalizeBdPhone } from "@/lib/core/phone";
import { verifyOtp } from "@/lib/otp";
import { db } from "@/lib/db";
import { startSession } from "@/lib/auth";

const schema = z.object({
  phone: z.string(),
  code: z.string().regex(/^\d{6}$/, "Enter the 6-digit code"),
  name: z.string().trim().min(2).max(80).optional(),
});

export const POST = route(async (req) => {
  const body = schema.parse(await readJson(req));
  const phone = normalizeBdPhone(body.phone);
  if (!phone) throw badRequest("Invalid phone number.");
  rateLimit(`otp-verify:${clientIp(req)}`, 30, 900);
  await verifyOtp(phone, body.code);

  let user = await db.user.findUnique({ where: { phone } });
  if (!user) user = await db.user.create({ data: { phone, name: body.name ?? null } });
  else if (body.name && !user.name) user = await db.user.update({ where: { id: user.id }, data: { name: body.name } });
  if (user.status !== "ACTIVE") throw forbidden("This account is suspended. Please contact support.");

  await startSession(user, req.headers.get("user-agent"));
  return json({ ok: true, user: { id: user.id, name: user.name, role: user.role }, needsName: !user.name });
});
