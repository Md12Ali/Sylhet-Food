import { route, json, notFound, badRequest } from "@/lib/api";
import { readJson } from "@/lib/http";
import { requireRestaurantOwner } from "@/lib/auth";
import { db } from "@/lib/db";
import { itemSchema } from "@/server/menuSchema";

async function own(id: string, restaurantId: string) {
  const item = await db.foodItem.findFirst({ where: { id, restaurantId } });
  if (!item) throw notFound();
  return item;
}

export const PATCH = route<{ params: { id: string } }>(async (req, { params }) => {
  const { restaurant } = await requireRestaurantOwner();
  await own(params.id, restaurant.id);
  const b = itemSchema.partial().parse(await readJson(req));
  if (b.price && b.discountPrice && b.discountPrice >= b.price) throw badRequest("Discounted price must be lower than the regular price.");
  await db.$transaction(async (tx) => {
    await tx.foodItem.update({
      where: { id: params.id },
      data: {
        name: b.name,
        nameBn: b.nameBn,
        description: b.description,
        imageUrl: b.imageUrl === "" ? null : b.imageUrl,
        price: b.price,
        discountPrice: b.discountPrice === undefined ? undefined : b.discountPrice,
        sectionId: b.sectionId === undefined ? undefined : b.sectionId,
        categoryId: b.categoryId === undefined ? undefined : b.categoryId,
        prepTimeMins: b.prepTimeMins,
        isAvailable: b.isAvailable,
      },
    });
    // Variants/add-ons are replaced as a set when provided (historic orders keep their snapshot).
    if (b.variants) {
      await tx.foodVariant.deleteMany({ where: { foodItemId: params.id } });
      await tx.foodVariant.createMany({ data: b.variants.map((v) => ({ ...v, foodItemId: params.id })) });
    }
    if (b.addons) {
      await tx.foodAddon.deleteMany({ where: { foodItemId: params.id } });
      await tx.foodAddon.createMany({ data: b.addons.map((a) => ({ ...a, foodItemId: params.id })) });
    }
  });
  return json({ ok: true });
});

export const DELETE = route<{ params: { id: string } }>(async (_req, { params }) => {
  const { restaurant } = await requireRestaurantOwner();
  await own(params.id, restaurant.id);
  await db.foodItem.delete({ where: { id: params.id } });
  return json({ ok: true });
});
