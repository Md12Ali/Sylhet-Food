import { RestaurantShell, loadOwnerRestaurant } from "./shared";
import { Stat } from "@/components/dashboard/DashShell";
import { OrdersBoard } from "./OrdersBoard";
import { db } from "@/lib/db";
import { toPoisha } from "@/lib/core/money";
import { bdtServer } from "@/components/format";

export const dynamic = "force-dynamic";
export const metadata = { title: "Restaurant dashboard" };

export default async function RestaurantDashboard() {
  const { restaurant } = await loadOwnerRestaurant();
  const start = new Date(new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" }) + "T00:00:00+06:00");
  const [today, completedToday, pending] = await Promise.all([
    db.order.count({ where: { restaurantId: restaurant.id, createdAt: { gte: start }, status: { notIn: ["PAYMENT_PENDING", "PAYMENT_FAILED"] } } }),
    db.order.aggregate({ where: { restaurantId: restaurant.id, createdAt: { gte: start }, status: "COMPLETED" }, _sum: { subtotal: true, restaurantShare: true }, _count: true }),
    db.order.count({ where: { restaurantId: restaurant.id, status: "PLACED" } }),
  ]);
  return (
    <RestaurantShell active="/restaurant-dashboard" restaurant={restaurant}>
      <h1 className="text-2xl font-extrabold">Live orders</h1>
      <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Orders today" value={today} />
        <Stat label="Awaiting acceptance" value={pending} />
        <Stat label="Completed today" value={completedToday._count} />
        <Stat label="Food sales today" value={bdtServer(toPoisha(completedToday._sum.subtotal ?? 0))} hint={`Your share ${bdtServer(toPoisha(completedToday._sum.restaurantShare ?? 0))}`} />
      </div>
      <OrdersBoard defaultPrep={restaurant.prepTimeMins} />
    </RestaurantShell>
  );
}
