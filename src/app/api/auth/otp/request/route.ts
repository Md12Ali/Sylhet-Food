import { z } from "zod";
import { route, json, badRequest, clientIp } from "@/lib/api";
import { readJson } from "@/lib/http";
import { rateLimit } from "@/lib/rateLimit";
import { normalizeBdPhone } from "@/lib/core/phone";
import { issueOtp } from "@/lib/otp";

const schema = z.object({ phone: z.string().min(6).max(20) });

export const POST = route(async (req) => {
  const { phone: raw } = schema.parse(await readJson(req));
  const phone = normalizeBdPhone(raw);
  if (!phone) throw badRequest("Please enter a valid Bangladesh mobile number, e.g. 01712345678.");
  rateLimit(`otp-ip:${clientIp(req)}`, 10, 3600);
  rateLimit(`otp-phone:${phone}`, 5, 3600);
  const r = await issueOtp(phone);
  return json({ ok: true, phone, devCode: r.devCode });
});
