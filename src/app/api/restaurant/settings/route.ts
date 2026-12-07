import { z } from "zod";
import { route, json } from "@/lib/api";
import { readJson } from "@/lib/http";
import { requireRestaurantOwner } from "@/lib/auth";
import { db } from "@/lib/db";

const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const schema = z.object({
  isPaused: z.boolean().optional(),
  prepTimeMins: z.number().int().min(5).max(120).optional(),
  minOrder: z.number().min(0).max(10000).optional(),
  description: z.string().trim().max(500).optional(),
  logoUrl: z.string().trim().url().or(z.literal("")).optional(),
  coverUrl: z.string().trim().url().or(z.literal("")).optional(),
  hours: z.array(z.object({ dayOfWeek: z.number().int().min(0).max(6), opens: hhmm, closes: hhmm, closed: z.boolean() })).length(7).optional(),
});

export const PATCH = route(async (req) => {
  const { restaurant } = await requireRestaurantOwner();
  const b = schema.parse(await readJson(req));
  await db.$transaction(async (tx) => {
    await tx.restaurant.update({
      where: { id: restaurant.id },
      data: {
        isPaused: b.isPaused,
        prepTimeMins: b.prepTimeMins,
        minOrder: b.minOrder,
        description: b.description,
        logoUrl: b.logoUrl === "" ? null : b.logoUrl,
        coverUrl: b.coverUrl === "" ? null : b.coverUrl,
      },
    });
    if (b.hours) {
      await tx.restaurantOpeningHour.deleteMany({ where: { restaurantId: restaurant.id } });
      await tx.restaurantOpeningHour.createMany({
        data: b.hours.filter((h) => !h.closed).map((h) => ({ restaurantId: restaurant.id, dayOfWeek: h.dayOfWeek, opens: h.opens, closes: h.closes })),
      });
    }
  });
  return json({ ok: true });
});
