import { route, json, badRequest } from "@/lib/api";
import { readJson } from "@/lib/http";
import { requireRestaurantOwner } from "@/lib/auth";
import { db } from "@/lib/db";
import { itemSchema } from "@/server/menuSchema";


export const POST = route(async (req) => {
  const { restaurant } = await requireRestaurantOwner();
  const b = itemSchema.parse(await readJson(req));
  if (b.discountPrice && b.discountPrice >= b.price) throw badRequest("Discounted price must be lower than the regular price.");
  if (b.sectionId && !(await db.menuSection.findFirst({ where: { id: b.sectionId, restaurantId: restaurant.id } }))) throw badRequest("Invalid section.");
  const item = await db.foodItem.create({
    data: {
      restaurantId: restaurant.id,
      name: b.name,
      nameBn: b.nameBn || null,
      description: b.description || null,
      imageUrl: b.imageUrl || null,
      price: b.price,
      discountPrice: b.discountPrice ?? null,
      sectionId: b.sectionId ?? null,
      categoryId: b.categoryId ?? null,
      prepTimeMins: b.prepTimeMins,
      isAvailable: b.isAvailable,
      variants: { create: b.variants },
      addons: { create: b.addons },
    },
  });
  return json({ item }, 201);
});
