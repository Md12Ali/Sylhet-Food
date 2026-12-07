import { AdminShell, loadAdmin, Filters } from "../shared";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function Audit({ searchParams }: { searchParams: { entity?: string } }) {
  await loadAdmin();
  const logs = await db.auditLog.findMany({
    where: searchParams.entity ? { entity: searchParams.entity } : {},
    orderBy: { createdAt: "desc" },
    take: 200,
    include: { actor: { select: { name: true, phone: true } } },
  });
  return (
    <AdminShell active="/admin/audit">
      <h1 className="text-2xl font-extrabold">Audit log</h1>
      <Filters>
        <select name="entity" defaultValue={searchParams.entity ?? ""} className="input">
          <option value="">All entities</option>
          {["Restaurant", "Rider", "Order", "Refund", "Settlement", "Coupon", "DeliveryZone", "SystemSetting", "User", "Review", "SupportTicket", "restaurantDocument", "riderDocument"].map((e) => <option key={e}>{e}</option>)}
        </select>
      </Filters>
      <div className="card mt-6 overflow-x-auto">
        <table className="table">
          <thead><tr><th>When</th><th>Who</th><th>Action</th><th>Entity</th><th>Details</th><th>IP</th></tr></thead>
          <tbody>
            {logs.map((l) => (
              <tr key={l.id}>
                <td className="whitespace-nowrap text-xs">{l.createdAt.toLocaleString("en-GB", { timeZone: "Asia/Dhaka" })}</td>
                <td>{l.actor?.name ?? "system"}<span className="block text-xs text-black/40">{l.actor?.phone}</span></td>
                <td className="font-mono text-xs">{l.action}</td>
                <td className="text-xs">{l.entity} {l.entityId?.slice(-8)}</td>
                <td className="max-w-md break-all font-mono text-[11px] text-black/55">{l.meta ? JSON.stringify(l.meta) : ""}</td>
                <td className="text-xs">{l.ip}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminShell>
  );
}
