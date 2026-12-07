import { z } from "zod";
import { Prisma } from "@prisma/client";
import { route, json, conflict, clientIp } from "@/lib/api";
import { readJson } from "@/lib/http";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";

const schema = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{4,20}$/, "4–20 letters/digits"),
  description: z.string().trim().max(120).optional(),
  type: z.enum(["PERCENT", "FIXED", "FREE_DELIVERY"]),
  value: z.number().min(0).max(100000),
  maxDiscount: z.number().positive().nullish(),
  minOrder: z.number().min(0).default(0),
  startsAt: z.string().nullish(),
  endsAt: z.string().nullish(),
  usageLimit: z.number().int().positive().nullish(),
  perUserLimit: z.number().int().positive().nullish(),
  firstOrderOnly: z.boolean().default(false),
  restaurantId: z.string().nullish(),
  customerPhone: z.string().nullish(),
  fundedBy: z.enum(["PLATFORM", "RESTAURANT"]).default("PLATFORM"),
});

/** datetime-local inputs carry no zone — interpret them as Asia/Dhaka. */
const dhaka = (s: string) => new Date(/(Z|[+-]\d{2}:\d{2})$/.test(s) ? s : `${s.length === 16 ? `${s}:00` : s}+06:00`);

export const POST = route(async (req) => {
  const admin = await requireAdmin(["OPERATIONS", "FINANCE"]);
  const b = schema.parse(await readJson(req));
  if (b.type === "PERCENT" && (b.value <= 0 || b.value > 100)) return json({ error: "Percentage must be between 1 and 100." }, 400);
  if (b.type === "FIXED" && b.value <= 0) return json({ error: "Enter a discount amount." }, 400);
  let customerId: string | null = null;
  if (b.customerPhone) {
    const u = await db.user.findFirst({ where: { phone: { endsWith: b.customerPhone.slice(-10) } } });
    if (!u) return json({ error: "No customer with that phone." }, 400);
    customerId = u.id;
  }
  try {
    const c = await db.coupon.create({
      data: {
        code: b.code, description: b.description, type: b.type, value: b.value, maxDiscount: b.maxDiscount ?? null,
        minOrder: b.minOrder, startsAt: b.startsAt ? dhaka(b.startsAt) : null, endsAt: b.endsAt ? dhaka(b.endsAt) : null,
        usageLimit: b.usageLimit ?? null, perUserLimit: b.perUserLimit ?? null, firstOrderOnly: b.firstOrderOnly,
        restaurantId: b.restaurantId || null, customerId, fundedBy: b.fundedBy,
      },
    });
    await audit(admin.id, "coupon.create", "Coupon", c.id, { code: c.code }, clientIp(req));
    return json({ coupon: c }, 201);
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") throw conflict("Coupon code already exists.");
    throw e;
  }
});
