import { z } from "zod";
import { Prisma } from "@prisma/client";
import { route, json, conflict } from "@/lib/api";
import { readJson } from "@/lib/http";
import { requireRestaurantOwner } from "@/lib/auth";
import { db } from "@/lib/db";

const schema = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{4,20}$/),
  type: z.enum(["PERCENT", "FIXED"]),
  value: z.number().positive().max(10000),
  maxDiscount: z.number().positive().nullish(),
  minOrder: z.number().min(0).default(0),
  endsAt: z.string().datetime().nullish(),
  usageLimit: z.number().int().positive().nullish(),
});

/** Restaurant-funded coupons, valid only at this restaurant. */
export const POST = route(async (req) => {
  const { restaurant } = await requireRestaurantOwner();
  const b = schema.parse(await readJson(req));
  if (b.type === "PERCENT" && b.value > 90) return json({ error: "Percentage must be 90 or less." }, 400);
  try {
    const coupon = await db.coupon.create({
      data: {
        code: b.code, type: b.type, value: b.value, maxDiscount: b.maxDiscount ?? null, minOrder: b.minOrder,
        endsAt: b.endsAt ? new Date(b.endsAt) : null, usageLimit: b.usageLimit ?? null,
        restaurantId: restaurant.id, fundedBy: "RESTAURANT", startsAt: new Date(),
      },
    });
    return json({ coupon }, 201);
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") throw conflict("That code is already taken.");
    throw e;
  }
});
