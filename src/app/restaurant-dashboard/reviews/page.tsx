import { RestaurantShell, loadOwnerRestaurant } from "../shared";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata = { title: "Reviews" };

export default async function Reviews() {
  const { restaurant } = await loadOwnerRestaurant();
  const reviews = await db.review.findMany({ where: { restaurantId: restaurant.id, status: "VISIBLE" }, orderBy: { createdAt: "desc" }, take: 100, include: { user: { select: { name: true } }, order: { select: { code: true } } } });
  return (
    <RestaurantShell active="/restaurant-dashboard/reviews" restaurant={restaurant}>
      <h1 className="text-2xl font-extrabold">Customer reviews</h1>
      <p className="text-sm text-black/55">{restaurant.ratingCount ? `★ ${restaurant.ratingAvg.toFixed(1)} from ${restaurant.ratingCount} reviews` : "No reviews yet"}</p>
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {reviews.map((r) => (
          <div key={r.id} className="card p-4 text-sm">
            <div className="flex justify-between"><b>{r.user.name ?? "Customer"}</b><span className="text-black/40">{r.order.code}</span></div>
            <p className="mt-1">Food {"★".repeat(r.foodRating)} · Service {"★".repeat(r.serviceRating)}</p>
            {r.comment && <p className="mt-2 text-black/70">{r.comment}</p>}
            <p className="mt-2 text-xs text-black/40">{r.createdAt.toLocaleDateString("en-GB")}</p>
          </div>
        ))}
      </div>
    </RestaurantShell>
  );
}
