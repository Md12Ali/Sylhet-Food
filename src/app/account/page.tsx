import Link from "next/link";
import { redirect } from "next/navigation";
import { Shell } from "@/components/Shell";
import { JsonForm, JsonAction } from "@/components/forms/JsonAction";
import { RestaurantCard } from "@/components/RestaurantCard";
import { bdtServer } from "@/components/format";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { toPoisha } from "@/lib/core/money";
import { STATUS_LABEL, OrderStatus, TERMINAL } from "@/lib/core/orderStatus";
import { displayBdPhone } from "@/lib/core/phone";
import { toCard, cookieLocation } from "@/server/catalog";
import { zoneToRule } from "@/server/quote";

export const dynamic = "force-dynamic";
export const metadata = { title: "My account" };

export default async function AccountPage({ searchParams }: { searchParams: { tab?: string } }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/account");
  const tab = searchParams.tab ?? "orders";
  const [orders, addresses, favs, notifications, zones, coupons] = await Promise.all([
    db.order.findMany({ where: { customerId: user.id }, orderBy: { createdAt: "desc" }, take: 50, include: { restaurant: { select: { name: true } }, payment: true } }),
    db.customerAddress.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" } }),
    db.favourite.findMany({
      where: { userId: user.id, restaurantId: { not: null } },
      include: { restaurant: { include: { openingHours: true, coupons: { where: { isActive: true }, select: { type: true, value: true, endsAt: true, startsAt: true } } } } },
    }),
    db.notification.findMany({ where: { userId: user.id, channel: "IN_APP" }, orderBy: { createdAt: "desc" }, take: 30 }),
    db.deliveryZone.findMany({ where: { isActive: true } }),
    db.coupon.findMany({ where: { isActive: true, OR: [{ customerId: user.id }, { firstOrderOnly: true, customerId: null }], AND: [{ OR: [{ endsAt: null }, { endsAt: { gte: new Date() } }] }] } }),
  ]);
  const active = orders.filter((o) => !TERMINAL.includes(o.status as OrderStatus));
  const past = orders.filter((o) => TERMINAL.includes(o.status as OrderStatus));
  const unread = notifications.filter((n) => !n.readAt).length;
  const tabs = [
    ["orders", "Orders"],
    ["payments", "Payments"],
    ["addresses", "Addresses"],
    ["favourites", "Favourites"],
    ["coupons", "Coupons"],
    ["notifications", `Notifications${unread ? ` (${unread})` : ""}`],
    ["profile", "Profile"],
  ];

  const OrderRow = ({ o }: { o: (typeof orders)[number] }) => (
    <Link href={`/orders/${o.id}`} className="flex items-center justify-between gap-3 p-4 hover:bg-black/[0.02]">
      <div>
        <p className="font-semibold">{o.restaurant.name}</p>
        <p className="text-xs text-black/50">{o.code} · {o.createdAt.toLocaleString("en-GB", { timeZone: "Asia/Dhaka" })}</p>
      </div>
      <div className="text-right">
        <p className="text-sm font-semibold">{bdtServer(toPoisha(o.total))}</p>
        <p className="text-xs text-black/55">{STATUS_LABEL[o.status as OrderStatus]}</p>
      </div>
    </Link>
  );

  return (
    <Shell>
      <div className="container-x py-10">
        <h1 className="section-title">Hi, {user.name ?? "there"} 👋</h1>
        <p className="text-sm text-black/50">{displayBdPhone(user.phone)}</p>
        <nav className="no-scrollbar mt-6 flex gap-2 overflow-x-auto">
          {tabs.map(([k, label]) => (
            <Link key={k} href={`/account?tab=${k}`} className={`chip shrink-0 !px-4 !py-2 ${tab === k ? "!bg-ink !text-white" : ""}`}>{label}</Link>
          ))}
          <Link href="/account/support" className="chip shrink-0 !px-4 !py-2">Support</Link>
        </nav>

        <div className="mt-6">
          {tab === "orders" && (
            <div className="space-y-6">
              {active.length > 0 && (
                <div>
                  <h2 className="mb-2 font-semibold">Active orders</h2>
                  <div className="card divide-y divide-black/5">{active.map((o) => <OrderRow key={o.id} o={o} />)}</div>
                </div>
              )}
              <div>
                <h2 className="mb-2 font-semibold">Order history</h2>
                {past.length ? <div className="card divide-y divide-black/5">{past.map((o) => <OrderRow key={o.id} o={o} />)}</div> : <p className="text-sm text-black/50">No past orders yet.</p>}
              </div>
            </div>
          )}

          {tab === "payments" && (
            <div className="card overflow-x-auto">
              <table className="table">
                <thead><tr><th>Order</th><th>Date</th><th>Method</th><th>Status</th><th className="text-right">Amount</th></tr></thead>
                <tbody>
                  {orders.filter((o) => o.payment).map((o) => (
                    <tr key={o.id}>
                      <td>{o.code}</td>
                      <td>{o.createdAt.toLocaleDateString("en-GB", { timeZone: "Asia/Dhaka" })}</td>
                      <td>{o.paymentMethod === "COD" ? "Cash" : "bKash"}{o.payment?.trxId && <span className="block text-xs text-black/45">Trx {o.payment.trxId}</span>}</td>
                      <td>{o.paymentStatus.replace("_", " ").toLowerCase()}</td>
                      <td className="text-right">{bdtServer(toPoisha(o.total))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === "addresses" && (
            <div className="grid gap-4 md:grid-cols-2">
              {addresses.map((a) => (
                <div key={a.id} className="card flex items-start justify-between p-4">
                  <div>
                    <p className="font-semibold">{a.label === "HOME" ? "🏠 Home" : a.label === "OFFICE" ? "🏢 Office" : "📍 Other"} {a.isDefault && <span className="chip ml-1">Default</span>}</p>
                    <p className="text-sm text-black/60">{a.line1}, {a.area}</p>
                    {a.instructions && <p className="text-xs text-black/45">{a.instructions}</p>}
                  </div>
                  <JsonAction url={`/api/account/addresses/${a.id}`} method="DELETE" label="Remove" confirmText="Remove this address?" />
                </div>
              ))}
              {!addresses.length && <p className="text-sm text-black/50">Addresses you save at checkout appear here (Home, Office and more).</p>}
            </div>
          )}

          {tab === "favourites" && (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {favs.filter((f) => f.restaurant && f.restaurant.status === "APPROVED").map((f) => (
                <RestaurantCard key={f.id} r={toCard(f.restaurant!, zones.map(zoneToRule), cookieLocation())} />
              ))}
              {!favs.length && <p className="text-sm text-black/50">Tap “Save” on a restaurant to keep it here.</p>}
            </div>
          )}

          {tab === "coupons" && (
            <div className="grid gap-4 md:grid-cols-3">
              {coupons.map((c) => (
                <div key={c.id} className="card p-4">
                  <p className="font-display text-xl font-extrabold text-brand-700">{c.type === "PERCENT" ? `${Number(c.value)}% off` : c.type === "FIXED" ? `৳${Number(c.value)} off` : "Free delivery"}</p>
                  <p className="text-sm text-black/55">{c.description ?? (c.firstOrderOnly ? "First order" : "")}</p>
                  <p className="mt-2 font-mono font-bold">{c.code}</p>
                </div>
              ))}
              {!coupons.length && <p className="text-sm text-black/50">No personal coupons right now. See <Link className="text-brand-700" href="/offers">all offers</Link>.</p>}
            </div>
          )}

          {tab === "notifications" && (
            <div className="card divide-y divide-black/5">
              {unread > 0 && <div className="p-3 text-right"><JsonAction url="/api/notifications" body={{}} label="Mark all as read" /></div>}
              {notifications.map((n) => (
                <Link key={n.id} href={n.link ?? "#"} className={`block p-4 ${n.readAt ? "" : "bg-brand-50/50"}`}>
                  <p className="font-semibold">{n.title}</p>
                  <p className="text-sm text-black/60">{n.body}</p>
                  <p className="text-xs text-black/40">{n.createdAt.toLocaleString("en-GB", { timeZone: "Asia/Dhaka" })}</p>
                </Link>
              ))}
              {!notifications.length && <p className="p-4 text-sm text-black/50">No notifications yet.</p>}
            </div>
          )}

          {tab === "profile" && (
            <div className="card max-w-lg p-5">
              <JsonForm url="/api/account/profile" method="PATCH">
                <div>
                  <label className="label" htmlFor="pname">Full name</label>
                  <input id="pname" name="name" defaultValue={user.name ?? ""} className="input" />
                </div>
                <div>
                  <label className="label" htmlFor="pemail">Email (optional)</label>
                  <input id="pemail" name="email" type="email" defaultValue={user.email ?? ""} className="input" />
                </div>
                <div>
                  <label className="label" htmlFor="plocale">Language</label>
                  <select id="plocale" name="locale" defaultValue={user.locale} className="input">
                    <option value="en">English</option>
                    <option value="bn">বাংলা</option>
                  </select>
                </div>
              </JsonForm>
              <p className="mt-4 text-xs text-black/45">To delete your account and personal data, open a support ticket. Order records required for tax/accounting are retained as described in our <Link href="/privacy" className="underline">Privacy Policy</Link>.</p>
            </div>
          )}
        </div>
      </div>
    </Shell>
  );
}
