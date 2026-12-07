import { AdminShell, loadAdmin, Filters } from "../shared";
import { JsonAction } from "@/components/forms/JsonAction";
import { bdtServer } from "@/components/format";
import { db } from "@/lib/db";
import { partyBalance } from "@/server/orders";

export const dynamic = "force-dynamic";

export default async function AdminRiders({ searchParams }: { searchParams: { status?: string } }) {
  await loadAdmin();
  const riders = await db.rider.findMany({
    where: searchParams.status ? { status: searchParams.status as never } : {},
    orderBy: { createdAt: "desc" },
    take: 100,
    include: { user: { select: { name: true, phone: true } }, documents: true, vehicles: true, _count: { select: { orders: true } } },
  });
  const balances = await Promise.all(riders.map((r) => partyBalance({ riderId: r.id })));
  return (
    <AdminShell active="/admin/riders">
      <h1 className="text-2xl font-extrabold">Riders</h1>
      <Filters>
        <select name="status" defaultValue={searchParams.status ?? ""} className="input">
          <option value="">All</option>
          {["PENDING", "APPROVED", "REJECTED", "SUSPENDED"].map((s) => <option key={s}>{s}</option>)}
        </select>
      </Filters>
      <div className="mt-6 space-y-3">
        {riders.map((r, i) => (
          <div key={r.id} className="card p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-bold">
                  {r.user.name} <span className="chip">{r.status}</span> {r.isOnline && <span className="chip !bg-brand-100">online</span>}
                </p>
                <p className="text-sm text-black/55">{r.user.phone} · {r.vehicleType.toLowerCase()} {r.vehicles[0]?.registrationNo && `· ${r.vehicles[0].registrationNo}`} · NID ****{r.nidLast4}</p>
                <p className="text-xs text-black/45">{r.address} · {r._count.orders} deliveries · ★ {r.ratingCount ? r.ratingAvg.toFixed(1) : "—"} · load {r.activeLoad}/{r.capacity} · balance {bdtServer(balances[i].balance)}</p>
                <p className="text-xs text-black/45">Consent recorded {r.consentAt?.toLocaleDateString("en-GB") ?? "—"} · last GPS {r.lastSeenAt?.toLocaleString("en-GB", { timeZone: "Asia/Dhaka" }) ?? "—"}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {r.status === "PENDING" && (
                  <>
                    <JsonAction url={`/api/admin/riders/${r.id}`} body={{ action: "approve" }} label="Approve" className="btn-primary btn-sm" confirmText="Documents verified?" />
                    <JsonAction url={`/api/admin/riders/${r.id}`} body={{ action: "reject" }} label="Reject" className="btn-ghost btn-sm text-red-600" prompt={{ field: "note", message: "Reason", required: true }} />
                  </>
                )}
                {r.status === "APPROVED" && <JsonAction url={`/api/admin/riders/${r.id}`} body={{ action: "suspend" }} label="Suspend" className="btn-ghost btn-sm text-red-600" prompt={{ field: "note", message: "Reason", required: true }} />}
                {(r.status === "SUSPENDED" || r.status === "REJECTED") && <JsonAction url={`/api/admin/riders/${r.id}`} body={{ action: "reinstate" }} label="Reinstate" />}
                <JsonAction url={`/api/admin/riders/${r.id}`} body={{ action: "capacity", capacity: r.capacity === 1 ? 2 : 1 }} label={`Capacity ${r.capacity} ⇄`} />
              </div>
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              {r.documents.map((d) => (
                <span key={d.id} className="chip">
                  <a className="underline" href={`/api/admin/documents/rider/${d.id}`} target="_blank" rel="noreferrer">{d.type.replace("_", " ").toLowerCase()}</a> · {d.status.toLowerCase()}
                </span>
              ))}
            </div>
          </div>
        ))}
        {!riders.length && <p className="text-sm text-black/50">No riders.</p>}
      </div>
    </AdminShell>
  );
}
