import { RestaurantShell, loadOwnerRestaurant } from "../shared";
import { MenuManager } from "./MenuManager";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata = { title: "Menu management" };

export default async function MenuPage() {
  const { restaurant } = await loadOwnerRestaurant();
  const [sections, items, categories] = await Promise.all([
    db.menuSection.findMany({ where: { restaurantId: restaurant.id }, orderBy: { sortOrder: "asc" } }),
    db.foodItem.findMany({ where: { restaurantId: restaurant.id }, include: { variants: true, addons: true }, orderBy: { createdAt: "asc" } }),
    db.foodCategory.findMany({ orderBy: { sortOrder: "asc" } }),
  ]);
  return (
    <RestaurantShell active="/restaurant-dashboard/menu" restaurant={restaurant}>
      <h1 className="text-2xl font-extrabold">Menu</h1>
      <MenuManager
        sections={sections.map((s) => ({ id: s.id, name: s.name }))}
        categories={categories.map((c) => ({ id: c.id, name: c.name }))}
        items={items.map((i) => ({
          id: i.id,
          name: i.name,
          nameBn: i.nameBn ?? "",
          description: i.description ?? "",
          imageUrl: i.imageUrl ?? "",
          price: Number(i.price),
          discountPrice: i.discountPrice ? Number(i.discountPrice) : null,
          sectionId: i.sectionId,
          categoryId: i.categoryId,
          prepTimeMins: i.prepTimeMins,
          isAvailable: i.isAvailable,
          variants: i.variants.map((v) => ({ name: v.name, priceDelta: Number(v.priceDelta), isDefault: v.isDefault })),
          addons: i.addons.map((a) => ({ name: a.name, price: Number(a.price) })),
        }))}
      />
    </RestaurantShell>
  );
}
