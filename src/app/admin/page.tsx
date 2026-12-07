import Link from "next/link";
import { AdminShell, loadAdmin } from "./shared";
import { Stat } from "@/components/dashboard/DashShell";
import { bdtServer } from "@/components/format";
import { db } from "@/lib/db";
import type { LedgerAccount } from "@prisma/client";
import { toPoisha } from "@/lib/core/money";
import { RIDER_ACTIVE, STATUS_LABEL, OrderStatus } from "@/lib/core/orderStatus";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin" };

export default async function AdminHome() {
  await loadAdmin();
  const sum = async (account: LedgerAccount) =>
    toPoisha((await db.ledgerEntry.aggregate({ where: { account }, _sum: { amount: true } }))._sum.amount ?? 0);
  const [customers, restaurants, approvedR, pendingR, riders, approvedRiders, activeRiders, orders, completed, cancelled, activeDeliveries, refundsPending, commission, delivery, refunds, recent] = await Promise.all([
    db.user.count({ where: { role: "CUSTOMER" } }),
    db.restaurant.count(),
    db.restaurant.count({ where: { status: "APPROVED" } }),
    db.restaurant.count({ where: { status: "PENDING" } }),
    db.rider.count(),
    db.rider.count({ where: { status: "APPROVED" } }),
    db.rider.count({ where: { status: "APPROVED", isOnline: true } }),
    db.order.count({ where: { status: { notIn: ["PAYMENT_PENDING", "PAYMENT_FAILED"] } } }),
    db.order.count({ where: { status: "COMPLETED" } }),
    db.order.count({ where: { status: { in: ["CANCELLED", "REJECTED"] } } }),
    db.order.count({ where: { status: { in: RIDER_ACTIVE } } }),
    db.refund.count({ where: { status: "PENDING" } }),
    sum("PLATFORM_COMMISSION"),
    sum("PLATFORM_DELIVERY"),
    sum("REFUND"),
    db.order.findMany({ orderBy: { createdAt: "desc" }, take: 10, include: { restaurant: { select: { name: true } } } }),
  ]);
  const [discountCost, gateway, service] = await Promise.all([sum("PLATFORM_DISCOUNT_COST"), sum("GATEWAY_FEE"), db.order.aggregate({ where: { status: "COMPLETED" }, _sum: { serviceCharge: true } })]);
  const revenue = commission + delivery + toPoisha(service._sum.serviceCharge ?? 0) - discountCost - gateway;

  return (
    <AdminShell active="/admin">
      <h1 className="text-2xl font-extrabold">Overview</h1>
      <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-6">
        <Stat label="Customers" value={customers} />
        <Stat label="Restaurants" value={restaurants} hint={`${approvedR} approved`} />
        <Stat label="Pending restaurants" value={<Link href="/admin/restaurants?status=PENDING" className="text-saffron-600">{pendingR}</Link>} />
        <Stat label="Riders" value={riders} hint={`${approvedRiders} approved · ${activeRiders} online`} />
        <Stat label="Active deliveries" value={activeDeliveries} />
        <Stat label="Refunds pending" value={<Link href="/admin/finance" className="text-red-600">{refundsPending}</Link>} />
        <Stat label="Total orders" value={orders} />
        <Stat label="Completed" value={completed} />
        <Stat label="Cancelled / rejected" value={cancelled} />
        <Stat label="Commission" value={bdtServer(commission)} />
        <Stat label="Delivery margin" value={bdtServer(delivery)} />
        <Stat label="Net platform revenue" value={bdtServer(revenue)} hint={`Refunds paid ${bdtServer(refunds)}`} />
      </div>
      <p className="mt-2 text-xs text-black/45">Revenue counts commission, delivery margin and service charges only — gross food sales are not platform revenue.</p>

      <div className="card mt-8 overflow-x-auto">
        <h2 className="px-4 pt-4 font-bold">Latest orders</h2>
        <table className="table mt-2">
          <thead><tr><th>Order</th><th>Restaurant</th><th>Status</th><th>Payment</th><th className="text-right">Total</th></tr></thead>
          <tbody>
            {recent.map((o) => (
              <tr key={o.id}>
                <td><Link className="font-semibold text-brand-700" href={`/admin/orders?q=${o.code}`}>{o.code}</Link></td>
                <td>{o.restaurant.name}</td>
                <td>{STATUS_LABEL[o.status as OrderStatus]}</td>
                <td>{o.paymentMethod} · {o.paymentStatus.toLowerCase()}</td>
                <td className="text-right">{bdtServer(toPoisha(o.total))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminShell>
  );
}
