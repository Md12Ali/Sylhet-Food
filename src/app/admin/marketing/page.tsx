import { AdminShell, loadAdmin } from "../shared";
import { JsonAction, JsonForm } from "@/components/forms/JsonAction";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function Marketing() {
  await loadAdmin();
  const [coupons, restaurants] = await Promise.all([
    db.coupon.findMany({ orderBy: { createdAt: "desc" }, take: 100, include: { restaurant: { select: { name: true } } } }),
    db.restaurant.findMany({ where: { status: "APPROVED" }, select: { id: true, name: true, isFeatured: true, isSponsored: true } }),
  ]);
  return (
    <AdminShell active="/admin/marketing">
      <h1 className="text-2xl font-extrabold">Marketing & promotions</h1>
      <div className="mt-6 grid gap-6 xl:grid-cols-[420px_1fr]">
        <div className="card h-fit p-5">
          <h2 className="font-bold">New promo code</h2>
          <JsonForm url="/api/admin/coupons" submitLabel="Create" numberFields={["value", "maxDiscount", "minOrder", "usageLimit", "perUserLimit"]} boolFields={["firstOrderOnly"]} resetOnSuccess className="mt-3 grid gap-3 sm:grid-cols-2">
            <div><label className="label">Code</label><input name="code" className="input uppercase" required placeholder="WELCOME50" /></div>
            <div>
              <label className="label">Type</label>
              <select name="type" className="input"><option value="PERCENT">Percent</option><option value="FIXED">Fixed ৳</option><option value="FREE_DELIVERY">Free delivery</option></select>
            </div>
            <div><label className="label">Value</label><input name="value" type="number" className="input" defaultValue={0} /></div>
            <div><label className="label">Max discount ৳</label><input name="maxDiscount" type="number" className="input" /></div>
            <div><label className="label">Min order ৳</label><input name="minOrder" type="number" className="input" defaultValue={0} /></div>
            <div><label className="label">Total uses</label><input name="usageLimit" type="number" className="input" /></div>
            <div><label className="label">Uses per customer</label><input name="perUserLimit" type="number" className="input" defaultValue={1} /></div>
            <div>
              <label className="label">Funded by</label>
              <select name="fundedBy" className="input"><option value="PLATFORM">Platform</option><option value="RESTAURANT">Restaurant</option></select>
            </div>
            <div><label className="label">Starts</label><input name="startsAt" type="datetime-local" className="input" /></div>
            <div><label className="label">Ends</label><input name="endsAt" type="datetime-local" className="input" /></div>
            <div className="sm:col-span-2">
              <label className="label">Restaurant (optional)</label>
              <select name="restaurantId" className="input"><option value="">All restaurants</option>{restaurants.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select>
            </div>
            <div className="sm:col-span-2"><label className="label">Specific customer phone (optional)</label><input name="customerPhone" className="input" /></div>
            <div className="sm:col-span-2"><label className="label">Description</label><input name="description" className="input" /></div>
            <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" name="firstOrderOnly" className="accent-brand-600" /> First order only (welcome offer)</label>
          </JsonForm>
        </div>
        <div className="space-y-6">
          <div className="card overflow-x-auto">
            <table className="table">
              <thead><tr><th>Code</th><th>Offer</th><th>Scope</th><th>Used</th><th>Valid</th><th /></tr></thead>
              <tbody>
                {coupons.map((c) => (
                  <tr key={c.id}>
                    <td className="font-mono font-bold">{c.code}</td>
                    <td>{c.type === "PERCENT" ? `${Number(c.value)}%` : c.type === "FIXED" ? `৳${Number(c.value)}` : "Free delivery"}{c.maxDiscount && ` (max ৳${Number(c.maxDiscount)})`}{Number(c.minOrder) > 0 && ` · min ৳${Number(c.minOrder)}`}</td>
                    <td>{c.restaurant?.name ?? "All"} · {c.fundedBy.toLowerCase()}{c.firstOrderOnly && " · first order"}{c.customerId && " · personal"}</td>
                    <td>{c.usedCount}{c.usageLimit ? `/${c.usageLimit}` : ""}</td>
                    <td className="text-xs">{c.startsAt?.toLocaleDateString("en-GB") ?? "now"} → {c.endsAt?.toLocaleDateString("en-GB") ?? "∞"}</td>
                    <td><JsonAction url={`/api/admin/coupons/${c.id}`} body={{ isActive: !c.isActive }} label={c.isActive ? "Deactivate" : "Activate"} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="card p-5">
            <h2 className="font-bold">Featured & sponsored placements</h2>
            <p className="text-xs text-black/50">Sponsored restaurants rank first in “Popular” and are labelled “Sponsored”. Homepage banner text is in Settings.</p>
            <ul className="mt-3 divide-y divide-black/5 text-sm">
              {restaurants.map((r) => (
                <li key={r.id} className="flex items-center justify-between py-2">
                  <span>{r.name}</span>
                  <span className="flex gap-2">
                    <JsonAction url={`/api/admin/restaurants/${r.id}`} body={{ action: "update", isFeatured: !r.isFeatured }} label={r.isFeatured ? "★ Featured" : "☆ Feature"} />
                    <JsonAction url={`/api/admin/restaurants/${r.id}`} body={{ action: "update", isSponsored: !r.isSponsored }} label={r.isSponsored ? "Sponsored ✓" : "Sponsor"} />
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
