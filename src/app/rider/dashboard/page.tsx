import { redirect } from "next/navigation";
import Link from "next/link";
import { Logo } from "@/components/Logo";
import { Stat } from "@/components/dashboard/DashShell";
import { bdtServer } from "@/components/format";
import { RiderConsole } from "./RiderConsole";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { toPoisha } from "@/lib/core/money";
import { partyBalance } from "@/server/orders";

export const dynamic = "force-dynamic";
export const metadata = { title: "Rider dashboard" };

export default async function RiderDashboard() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/rider/dashboard");
  const rider = await db.rider.findUnique({ where: { userId: user.id } });
  if (!rider) redirect("/rider/apply");
  const since = new Date(Date.now() - 7 * 86400000);
  const [week, balance, completed] = await Promise.all([
    db.order.aggregate({ where: { riderId: rider.id, status: "COMPLETED", deliveredAt: { gte: since } }, _sum: { riderEarning: true }, _count: true }),
    partyBalance({ riderId: rider.id }),
    db.order.findMany({ where: { riderId: rider.id, status: "COMPLETED" }, orderBy: { deliveredAt: "desc" }, take: 10, include: { restaurant: { select: { name: true } } } }),
  ]);
  return (
    <div className="min-h-screen bg-[#f6f5f1]">
      <header className="flex items-center justify-between border-b border-black/5 bg-white px-4 py-3">
        <Logo />
        <Link href="/" className="text-sm text-black/50">Customer site</Link>
      </header>
      <main className="mx-auto max-w-xl space-y-5 p-4">
        <h1 className="text-xl font-extrabold">Hi {user.name?.split(" ")[0] ?? "Rider"} 🛵</h1>
        {rider.status !== "APPROVED" ? (
          <p className="card p-5 text-sm">Your account is <b>{rider.status.toLowerCase()}</b>. You'll receive an SMS when it's approved.</p>
        ) : (
          <>
            <div className="grid grid-cols-3 gap-3">
              <Stat label="7-day deliveries" value={week._count} />
              <Stat label="7-day earnings" value={bdtServer(toPoisha(week._sum.riderEarning ?? 0))} />
              <Stat label="Rating" value={rider.ratingCount ? `★ ${rider.ratingAvg.toFixed(1)}` : "—"} />
            </div>
            <div className="card p-4 text-sm">
              <p>Balance: <b>{bdtServer(balance.balance)}</b> {balance.balance < 0 && <span className="text-red-600">(cash to deposit)</span>}</p>
              <p className="text-xs text-black/50">Earned {bdtServer(balance.earned)} · cash collected {bdtServer(balance.codHeld)} · settled {bdtServer(balance.settled)}</p>
            </div>
            <RiderConsole initialOnline={rider.isOnline} />
            <div className="card p-4">
              <h2 className="font-bold">Recent deliveries</h2>
              <ul className="mt-2 divide-y divide-black/5 text-sm">
                {completed.map((o) => (
                  <li key={o.id} className="flex justify-between py-2">
                    <span>{o.code} · {o.restaurant.name}</span>
                    <b>{bdtServer(toPoisha(o.riderEarning))}</b>
                  </li>
                ))}
                {!completed.length && <li className="py-2 text-black/40">No deliveries yet</li>}
              </ul>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
