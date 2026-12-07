import { AdminShell, loadAdmin } from "../shared";
import { JsonAction, JsonForm } from "@/components/forms/JsonAction";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function Zones() {
  await loadAdmin();
  const zones = await db.deliveryZone.findMany({ orderBy: { createdAt: "asc" }, include: { _count: { select: { restaurants: true } } } });
  const nums = ["centerLat", "centerLng", "radiusKm", "baseFee", "baseKm", "perKmFee", "minFee", "maxKm"];
  return (
    <AdminShell active="/admin/zones">
      <h1 className="text-2xl font-extrabold">Delivery zones & fees</h1>
      <p className="mt-1 max-w-3xl text-sm text-black/55">
        Customers can only order to locations inside an active zone. Fee = max(min fee, base fee + ⌈distance − base km⌉ × per-km fee); orders beyond max km are blocked. Set these from your own pricing decisions — no defaults are assumed.
      </p>
      <div className="card mt-6 overflow-x-auto">
        <table className="table">
          <thead><tr><th>Zone</th><th>Centre</th><th>Radius</th><th>Base fee</th><th>Base km</th><th>Per km</th><th>Min fee</th><th>Max km</th><th>Status</th><th /></tr></thead>
          <tbody>
            {zones.map((z) => (
              <tr key={z.id}>
                <td className="font-semibold">{z.name}</td>
                <td className="text-xs">{z.centerLat.toFixed(4)}, {z.centerLng.toFixed(4)}</td>
                <td>{z.radiusKm} km</td>
                <td>৳{Number(z.baseFee)}</td>
                <td>{z.baseKm}</td>
                <td>৳{Number(z.perKmFee)}</td>
                <td>৳{Number(z.minFee)}</td>
                <td>{z.maxKm}</td>
                <td>{z.isActive ? "Active" : "Off"}</td>
                <td><JsonAction url={`/api/admin/zones/${z.id}`} body={{ isActive: !z.isActive }} label={z.isActive ? "Disable" : "Enable"} /></td>
              </tr>
            ))}
            {!zones.length && <tr><td colSpan={10} className="text-center text-black/45">No zones — customers cannot order until you add one.</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="card mt-6 max-w-3xl p-5">
        <h2 className="font-bold">Add zone</h2>
        <JsonForm url="/api/admin/zones" submitLabel="Create zone" numberFields={nums} boolFields={["isActive"]} resetOnSuccess className="mt-3 grid gap-3 sm:grid-cols-4">
          <div className="sm:col-span-2"><label className="label">Name</label><input name="name" className="input" required placeholder="Sylhet City Central" /></div>
          <div><label className="label">Centre lat</label><input name="centerLat" type="number" step="any" className="input" required defaultValue={24.8949} /></div>
          <div><label className="label">Centre lng</label><input name="centerLng" type="number" step="any" className="input" required defaultValue={91.8687} /></div>
          <div><label className="label">Radius km</label><input name="radiusKm" type="number" step="any" className="input" required /></div>
          <div><label className="label">Base fee ৳</label><input name="baseFee" type="number" step="any" className="input" required /></div>
          <div><label className="label">Base km</label><input name="baseKm" type="number" step="any" className="input" required /></div>
          <div><label className="label">Per extra km ৳</label><input name="perKmFee" type="number" step="any" className="input" required /></div>
          <div><label className="label">Min fee ৳</label><input name="minFee" type="number" step="any" className="input" required /></div>
          <div><label className="label">Max km</label><input name="maxKm" type="number" step="any" className="input" required /></div>
          <label className="mt-6 flex items-center gap-2 text-sm"><input type="checkbox" name="isActive" defaultChecked className="accent-brand-600" /> Active</label>
        </JsonForm>
      </div>
    </AdminShell>
  );
}
