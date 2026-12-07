import { z } from "zod";
import { route, json } from "@/lib/api";
import { readJson } from "@/lib/http";
import { requireRestaurantOwner } from "@/lib/auth";
import { db } from "@/lib/db";

export const POST = route(async (req) => {
  const { restaurant } = await requireRestaurantOwner();
  const { name } = z.object({ name: z.string().trim().min(2).max(40) }).parse(await readJson(req));
  const count = await db.menuSection.count({ where: { restaurantId: restaurant.id } });
  const section = await db.menuSection.create({ data: { restaurantId: restaurant.id, name, sortOrder: count } });
  return json({ section }, 201);
});
