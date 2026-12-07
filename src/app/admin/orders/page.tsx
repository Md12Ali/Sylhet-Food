import Link from "next/link";
import { Prisma } from "@prisma/client";
import { AdminShell, loadAdmin, Filters } from "../shared";
import { JsonAction } from "@/components/forms/JsonAction";
import { AssignRider } from "./AssignRider";
import { bdtServer } from "@/components/format";
import { db } from "@/lib/db";
import { toPoisha } from "@/lib/core/money";
import { ORDER_STATUSES, STATUS_LABEL, OrderStatus, TERMINAL, ASSIGNABLE } from "@/lib/core/orderStatus";
import { sweepExpiredOffers } from "@/server/orders";

export const dynamic = "force-dynamic";

type SP = { q?: string; status?: string; restaurant?: string; rider?: string; method?: string; from?: string; to?: string; customer?: string };

export default async function AdminOrders({ searchParams: sp }: { searchParams: SP }) {
  await loadAdmin();
  await sweepExpiredOffers();
  const where: Prisma.OrderWhereInput = {};
  if (sp.q) where.OR = [{ code: { contains: sp.q.toUpperCase() } }, { customerPhone: { contains: sp.q } }];
  if (sp.status === "ACTIVE") where.status = { notIn: TERMINAL };
  else if (sp.status) where.status = sp.status as OrderStatus;
  if (sp.restaurant) where.restaurantId = sp.restaurant;
  if (sp.rider) where.riderId = sp.rider;
  if (sp.customer) where.customerId = sp.customer;
  if (sp.method === "COD" || sp.method === "BKASH") where.paymentMethod = sp.method;
  if (sp.from || sp.to) where.createdAt = { ...(sp.from ? { gte: new Date(`${sp.from}T00:00:00+06:00`) } : {}), ...(sp.to ? { lte: new Date(`${sp.to}T23:59:59+06:00`) } : {}) };

  const [orders, restaurants, riders] = await Promise.all([
    db.order.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        restaurant: { select: { name: true } },
        rider: { include: { user: { select: { name: true } } } },
        items: { select: { name: true, quantity: true } },
        assignments: { where: { status: "OFFERED" }, include: { rider: { include: { user: { select: { name: true } } } } } },
      },
    }),
    db.restaurant.findMany({ where: { status: "APPROVED" }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    db.rider.findMany({ where: { status: "APPROVED" }, include: { user: { select: { name: true } } }, orderBy: { isOnline: "desc" } }),
  ]);
  const riderOptions = riders.map((r) => ({ id: r.id, label: `${r.user.name ?? "Rider"} ${r.isOnline ? "🟢" : "⚪"} (${r.activeLoad}/${r.capacity})` }));

  return (
    <AdminShell active="/admin/orders">
      <h1 className="text-2xl font-extrabold">Orders</h1>
      <Filters>
        <input name="q" defaultValue={sp.q} className="input" placeholder="Order ID or phone" />
        <select name="status" defaultValue={sp.status ?? ""} className="input">
          <option value="">All statuses</option>
          <option value="ACTIVE">Active only</option>
          {ORDER_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
        </select>
        <select name="restaurant" defaultValue={sp.restaurant ?? ""} className="input">
          <option value="">All restaurants</option>
          {restaurants.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
        </select>
        <select name="rider" defaultValue={sp.rider ?? ""} className="input">
          <option value="">All riders</option>
          {riders.map((r) => <option key={r.id} value={r.id}>{r.user.name}</option>)}
        </select>
        <select name="method" defaultValue={sp.method ?? ""} className="input">
          <option value="">Any payment</option>
          <option value="COD">Cash</option>
          <option value="BKASH">bKash</option>
        </select>
        <input type="date" name="from" defaultValue={sp.from} className="input" aria-label="From" />
        <input type="date" name="to" defaultValue={sp.to} className="input" aria-label="To" />
      </Filters>

      <div className="mt-6 space-y-3">
        {orders.map((o) => {
          const status = o.status as OrderStatus;
          const terminal = TERMINAL.includes(status);
          return (
            <div key={o.id} className="card p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-bold">
                    <Link href={`/orders/${o.id}`} className="text-brand-700">{o.code}</Link> · {o.restaurant.name}{" "}
                    <span className={`chip ${terminal ? "" : "!bg-brand-100"}`}>{STATUS_LABEL[status]}</span>
                  </p>
                  <p className="text-sm text-black/60">
                    {o.customerName} · {o.customerPhone} · {o.addressArea} · {o.distanceKm.toFixed(1)} km · {o.deliveryMode === "PLATFORM" ? "platform delivery" : "restaurant delivery"}
                  </p>
                  <p className="text-xs text-black/45">{o.items.map((i) => `${i.quantity}× ${i.name}`).join(", ")}</p>
                  <p className="text-xs text-black/45">
                    {o.createdAt.toLocaleString("en-GB", { timeZone: "Asia/Dhaka" })} · {o.paymentMethod} {o.paymentStatus.toLowerCase()} · {bdtServer(toPoisha(o.total))}
                    {o.rider && ` · rider ${o.rider.user.name}`}
                    {o.assignments[0] && ` · offered to ${o.assignments[0].rider.user.name} until ${o.assignments[0].expiresAt.toLocaleTimeString("en-GB", { timeZone: "Asia/Dhaka" })}`}
                    {o.cancelReason && ` · ${o.cancelReason}`}
                  </p>
                </div>
                {!terminal && status !== "DELIVERED" && (
                  <div className="flex flex-wrap items-center gap-2">
                    {o.deliveryMode === "PLATFORM" && !o.riderId && ASSIGNABLE.includes(status) && (
                      <>
                        <AssignRider orderId={o.id} riders={riderOptions} />
                        <JsonAction url={`/api/admin/orders/${o.id}`} body={{ action: "auto_assign" }} label="Auto-assign" />
                      </>
                    )}
                    {o.riderId && ["ACCEPTED", "PREPARING", "READY", "RIDER_ASSIGNED", "RIDER_AT_RESTAURANT"].includes(status) && (
                      <JsonAction url={`/api/admin/orders/${o.id}`} body={{ action: "unassign" }} label="Unassign rider" confirmText="Remove the rider from this order?" />
                    )}
                    {status === "PLACED" && <JsonAction url={`/api/admin/orders/${o.id}`} body={{ action: "status", status: "ACCEPTED" }} label="Accept for restaurant" />}
                    {["PICKED_UP", "OUT_FOR_DELIVERY"].includes(status) && (
                      <JsonAction url={`/api/admin/orders/${o.id}`} body={{ action: "status", status: "DELIVERY_FAILED" }} label="Mark delivery failed" prompt={{ field: "note", message: "What happened?", required: true }} className="btn-ghost btn-sm text-red-600" />
                    )}
                    {!["PICKED_UP", "OUT_FOR_DELIVERY"].includes(status) && (
                      <JsonAction url={`/api/admin/orders/${o.id}`} body={{ action: "cancel" }} label="Cancel" className="btn-ghost btn-sm text-red-600" prompt={{ field: "note", message: "Cancellation reason (shown to customer)", required: true }} />
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}
        {!orders.length && <p className="text-sm text-black/50">No orders match.</p>}
      </div>
    </AdminShell>
  );
}
