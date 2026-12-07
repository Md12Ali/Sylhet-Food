import { redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { DashShell } from "@/components/dashboard/DashShell";

export const RESTAURANT_NAV: [string, string][] = [
  ["/restaurant-dashboard", "Live orders"],
  ["/restaurant-dashboard/menu", "Menu"],
  ["/restaurant-dashboard/reports", "Sales & payouts"],
  ["/restaurant-dashboard/reviews", "Reviews"],
  ["/restaurant-dashboard/settings", "Settings & offers"],
];

export async function loadOwnerRestaurant() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/restaurant-dashboard");
  const restaurant = await db.restaurant.findFirst({ where: { ownerId: user.id }, orderBy: { createdAt: "desc" } });
  if (!restaurant) redirect("/partner/apply");
  return { user, restaurant };
}

export function RestaurantShell({ active, restaurant, children }: { active: string; restaurant: { name: string; status: string; isPaused: boolean; rejectionNote: string | null }; children: React.ReactNode }) {
  const badge =
    restaurant.status !== "APPROVED" ? (
      <div className={`mb-6 rounded-2xl p-4 text-sm ${restaurant.status === "PENDING" ? "bg-amber-50 text-amber-800" : "bg-red-50 text-red-700"}`}>
        <b>{restaurant.name}</b> is {restaurant.status.toLowerCase()}.{" "}
        {restaurant.status === "PENDING" ? "It is not visible to customers until our team verifies your documents. You can build your menu meanwhile." : restaurant.rejectionNote}
        {restaurant.status === "REJECTED" && <Link className="ml-2 underline" href="/partner/apply">Re-apply</Link>}
      </div>
    ) : restaurant.isPaused ? (
      <div className="mb-6 rounded-2xl bg-saffron-50 p-4 text-sm text-saffron-600">New orders are paused. Customers can't order until you resume in Settings.</div>
    ) : null;
  return (
    <DashShell title={restaurant.name} nav={RESTAURANT_NAV} active={active} badge={badge}>
      {children}
    </DashShell>
  );
}
