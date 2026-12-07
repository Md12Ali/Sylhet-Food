import Link from "next/link";
import { Shell } from "@/components/Shell";
import { Empty } from "@/components/home/Section";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata = { title: "Offers" };

export default async function OffersPage() {
  const now = new Date();
  const coupons = await db.coupon.findMany({
    where: { isActive: true, customerId: null, OR: [{ endsAt: null }, { endsAt: { gte: now } }], AND: [{ OR: [{ startsAt: null }, { startsAt: { lte: now } }] }] },
    include: { restaurant: { select: { name: true, slug: true, status: true } } },
    orderBy: { createdAt: "desc" },
  });
  const visible = coupons.filter((c) => !c.restaurant || c.restaurant.status === "APPROVED");
  return (
    <Shell>
      <div className="container-x py-10">
        <h1 className="section-title">Offers & promo codes</h1>
        <p className="mt-1 text-sm text-black/55">Enter a code at checkout. Eligibility is checked when you apply it.</p>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((c) => (
            <div key={c.id} className="card p-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-black/45">{c.restaurant ? c.restaurant.name : "All restaurants"}</p>
              <p className="mt-1 font-display text-2xl font-extrabold text-brand-700">
                {c.type === "PERCENT" ? `${Number(c.value)}% off` : c.type === "FIXED" ? `৳${Number(c.value)} off` : "Free delivery"}
              </p>
              <ul className="mt-2 space-y-0.5 text-sm text-black/60">
                {c.description && <li>{c.description}</li>}
                {Number(c.minOrder) > 0 && <li>Minimum order ৳{Number(c.minOrder)}</li>}
                {c.maxDiscount && <li>Up to ৳{Number(c.maxDiscount)} off</li>}
                {c.firstOrderOnly && <li>First order only</li>}
                {c.endsAt && <li>Valid until {c.endsAt.toLocaleDateString("en-GB", { timeZone: "Asia/Dhaka" })}</li>}
              </ul>
              <div className="mt-4 flex items-center justify-between">
                <span className="rounded-lg border border-dashed border-brand-400 bg-brand-50 px-3 py-1 font-mono font-bold">{c.code}</span>
                {c.restaurant && <Link className="text-sm font-semibold text-brand-700" href={`/restaurants/${c.restaurant.slug}`}>Order →</Link>}
              </div>
            </div>
          ))}
        </div>
        {!visible.length && <Empty>No offers running right now. Check back soon!</Empty>}
      </div>
    </Shell>
  );
}
