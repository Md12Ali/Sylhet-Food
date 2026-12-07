import { RestaurantShell, loadOwnerRestaurant } from "../shared";
import { SettingsForm } from "./SettingsForm";
import { JsonForm } from "@/components/forms/JsonAction";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata = { title: "Restaurant settings" };

export default async function Settings() {
  const { restaurant } = await loadOwnerRestaurant();
  const [hours, coupons] = await Promise.all([
    db.restaurantOpeningHour.findMany({ where: { restaurantId: restaurant.id } }),
    db.coupon.findMany({ where: { restaurantId: restaurant.id }, orderBy: { createdAt: "desc" } }),
  ]);
  return (
    <RestaurantShell active="/restaurant-dashboard/settings" restaurant={restaurant}>
      <h1 className="text-2xl font-extrabold">Settings & offers</h1>
      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <SettingsForm
          initial={{
            isPaused: restaurant.isPaused,
            prepTimeMins: restaurant.prepTimeMins,
            minOrder: Number(restaurant.minOrder),
            description: restaurant.description ?? "",
            logoUrl: restaurant.logoUrl ?? "",
            coverUrl: restaurant.coverUrl ?? "",
            hours: [0, 1, 2, 3, 4, 5, 6].map((d) => {
              const h = hours.find((x) => x.dayOfWeek === d);
              return { dayOfWeek: d, opens: h?.opens ?? "11:00", closes: h?.closes ?? "23:00", closed: !h };
            }),
          }}
          deliveryMode={restaurant.deliveryMode}
          commissionRate={Number(restaurant.commissionRate)}
        />
        <div className="space-y-6">
          <div className="card p-5">
            <h2 className="font-bold">Create a coupon</h2>
            <p className="text-xs text-black/50">Restaurant-funded: the discount is deducted from your share.</p>
            <JsonForm url="/api/restaurant/coupons" submitLabel="Create coupon" numberFields={["value", "maxDiscount", "minOrder", "usageLimit"]} resetOnSuccess className="mt-3 grid gap-3 sm:grid-cols-2">
              <div><label className="label">Code</label><input name="code" className="input uppercase" required placeholder="SPICY20" /></div>
              <div><label className="label">Type</label><select name="type" className="input"><option value="PERCENT">Percent</option><option value="FIXED">Fixed ৳</option></select></div>
              <div><label className="label">Value</label><input name="value" type="number" className="input" required /></div>
              <div><label className="label">Max discount ৳</label><input name="maxDiscount" type="number" className="input" /></div>
              <div><label className="label">Min order ৳</label><input name="minOrder" type="number" className="input" defaultValue={0} /></div>
              <div><label className="label">Usage limit</label><input name="usageLimit" type="number" className="input" /></div>
            </JsonForm>
          </div>
          <div className="card p-5">
            <h2 className="font-bold">Your coupons</h2>
            <ul className="mt-2 divide-y divide-black/5 text-sm">
              {coupons.map((c) => (
                <li key={c.id} className="flex justify-between py-2">
                  <span className="font-mono font-bold">{c.code}</span>
                  <span>{c.type === "PERCENT" ? `${Number(c.value)}%` : `৳${Number(c.value)}`} · used {c.usedCount}{c.usageLimit ? `/${c.usageLimit}` : ""} · {c.isActive ? "active" : "inactive"}</span>
                </li>
              ))}
              {!coupons.length && <li className="py-2 text-black/40">None yet</li>}
            </ul>
          </div>
        </div>
      </div>
    </RestaurantShell>
  );
}
