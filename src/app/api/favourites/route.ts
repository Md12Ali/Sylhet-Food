import { z } from "zod";
import { route, json } from "@/lib/api";
import { readJson } from "@/lib/http";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

const schema = z.object({ restaurantId: z.string().optional(), foodItemId: z.string().optional() }).refine((v) => !!v.restaurantId !== !!v.foodItemId);

export const POST = route(async (req) => {
  const user = await requireUser();
  const b = schema.parse(await readJson(req));
  const where = b.restaurantId
    ? { userId_restaurantId: { userId: user.id, restaurantId: b.restaurantId } }
    : { userId_foodItemId: { userId: user.id, foodItemId: b.foodItemId! } };
  const existing = await db.favourite.findUnique({ where });
  if (existing) {
    await db.favourite.delete({ where: { id: existing.id } });
    return json({ favourite: false });
  }
  await db.favourite.create({ data: { userId: user.id, restaurantId: b.restaurantId, foodItemId: b.foodItemId } });
  return json({ favourite: true });
});
