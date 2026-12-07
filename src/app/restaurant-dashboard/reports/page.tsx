import { RestaurantShell, loadOwnerRestaurant } from "../shared";
import { Stat } from "@/components/dashboard/DashShell";
import { bdtServer } from "@/components/format";
import { db } from "@/lib/db";
import { toPoisha } from "@/lib/core/money";
import { partyBalance } from "@/server/orders";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sales & payouts" };

export default async function Reports({ searchParams }: { searchParams: { days?: string } }) {
  const { restaurant } = await loadOwnerRestaurant();
  const days = Math.min(365, Math.max(1, Number(searchParams.days ?? 30)));
  const since = new Date(Date.now() - days * 86400000);
  const [agg, cancelled, orders, settlements, balance] = await Promise.all([
    db.order.aggregate({
      where: { restaurantId: restaurant.id, status: "COMPLETED", createdAt: { gte: since } },
      _sum: { subtotal: true, commissionAmount: true, restaurantShare: true, discount: true },
      _count: true,
    }),
    db.order.count({ where: { restaurantId: restaurant.id, status: { in: ["CANCELLED", "REJECTED"] }, createdAt: { gte: since } } }),
    db.order.findMany({ where: { restaurantId: restaurant.id, status: "COMPLETED", createdAt: { gte: since } }, orderBy: { createdAt: "desc" }, take: 100 }),
    db.settlement.findMany({ where: { restaurantId: restaurant.id }, orderBy: { createdAt: "desc" }, take: 20 }),
    partyBalance({ restaurantId: restaurant.id }),
  ]);
  return (
    <RestaurantShell active="/restaurant-dashboard/reports" restaurant={restaurant}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold">Sales & payouts</h1>
        <div className="flex gap-1">
          {[7, 30, 90].map((d) => (
            <a key={d} href={`?days=${d}`} className={`chip !px-3 !py-1.5 ${days === d ? "!bg-ink !text-white" : ""}`}>Last {d} days</a>
          ))}
        </div>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Stat label="Completed orders" value={agg._count} hint={`${cancelled} cancelled/rejected`} />
        <Stat label="Food sales" value={bdtServer(toPoisha(agg._sum.subtotal ?? 0))} />
        <Stat label={`Commission (${Number(restaurant.commissionRate)}%)`} value={bdtServer(toPoisha(agg._sum.commissionAmount ?? 0))} />
        <Stat label="Your earnings" value={bdtServer(toPoisha(agg._sum.restaurantShare ?? 0))} />
        <Stat label="Current balance" value={bdtServer(balance.balance)} hint={balance.balance >= 0 ? "Owed to you" : "Owed to platform (cash collected)"} />
      </div>

      <div className="mt-8 grid gap-6 xl:grid-cols-[1fr_380px]">
        <div className="card overflow-x-auto">
          <h2 className="px-4 pt-4 font-bold">Completed orders</h2>
          <table className="table mt-2">
            <thead><tr><th>Order</th><th>Date</th><th>Payment</th><th className="text-right">Food</th><th className="text-right">Commission</th><th className="text-right">Your share</th></tr></thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id}>
                  <td>{o.code}</td>
                  <td>{o.createdAt.toLocaleDateString("en-GB", { timeZone: "Asia/Dhaka" })}</td>
                  <td>{o.paymentMethod === "COD" ? "Cash" : "bKash"}</td>
                  <td className="text-right">{bdtServer(toPoisha(o.subtotal))}</td>
                  <td className="text-right">{bdtServer(toPoisha(o.commissionAmount))}</td>
                  <td className="text-right font-semibold">{bdtServer(toPoisha(o.restaurantShare))}</td>
                </tr>
              ))}
              {!orders.length && <tr><td colSpan={6} className="text-center text-black/40">No completed orders in this period</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="card h-fit p-4">
          <h2 className="font-bold">Settlements</h2>
          <p className="text-xs text-black/50">Earned {bdtServer(balance.earned)} · cash you collected {bdtServer(balance.codHeld)} · settled {bdtServer(balance.settled)}</p>
          <ul className="mt-3 divide-y divide-black/5 text-sm">
            {settlements.map((s) => (
              <li key={s.id} className="flex justify-between py-2">
                <span>{s.createdAt.toLocaleDateString("en-GB")} <span className="block text-xs text-black/45">Ref {s.reference}</span></span>
                <b>{bdtServer(toPoisha(s.amount))}</b>
              </li>
            ))}
            {!settlements.length && <li className="py-2 text-black/40">No settlements yet</li>}
          </ul>
        </div>
      </div>
    </RestaurantShell>
  );
}
