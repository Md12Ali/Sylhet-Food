import Link from "next/link";
import { AdminShell, loadAdmin, Filters } from "../shared";
import { JsonAction } from "@/components/forms/JsonAction";
import { CommissionEditor } from "./CommissionEditor";
import { AddRestaurantForm } from "./AddRestaurantForm";
import { db } from "@/lib/db";
import { Prisma } from "@prisma/client";

export const dynamic = "force-dynamic";

export default async function AdminRestaurants({ searchParams }: { searchParams: { status?: string; q?: string } }) {
  await loadAdmin();
  const where: Prisma.RestaurantWhereInput = {};
  if (searchParams.status) where.status = searchParams.status as never;
  if (searchParams.q) where.OR = [{ name: { contains: searchParams.q, mode: "insensitive" } }, { phone: { contains: searchParams.q } }];
  const [list, zones] = await Promise.all([
    db.restaurant.findMany({ where, orderBy: { createdAt: "desc" }, take: 100, include: { documents: true, owner: { select: { name: true, phone: true } }, _count: { select: { orders: true, foodItems: true } } } }),
    db.deliveryZone.findMany(),
  ]);
  return (
    <AdminShell active="/admin/restaurants">
      <h1 className="text-2xl font-extrabold">Restaurants</h1>
      <Filters>
        <input name="q" defaultValue={searchParams.q} placeholder="Name or phone" className="input" />
        <select name="status" defaultValue={searchParams.status ?? ""} className="input">
          <option value="">All statuses</option>
          {["PENDING", "APPROVED", "REJECTED", "SUSPENDED"].map((s) => <option key={s}>{s}</option>)}
        </select>
      </Filters>
      <div className="mt-6">
        <AddRestaurantForm />
      </div>
      <div className="mt-6 space-y-4">
        {list.map((r) => (
          <div key={r.id} className="card p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-lg font-bold">
                  {r.name} {r.isDemo && <span className="chip !bg-amber-100">demo</span>}{" "}
                  <span className={`chip ${r.status === "APPROVED" ? "!bg-brand-100" : r.status === "PENDING" ? "!bg-amber-100" : "!bg-red-100"}`}>{r.status}</span>
                </p>
                <p className="text-sm text-black/55">{r.address} · {r.phone} · {r.email}</p>
                <p className="text-xs text-black/45">Owner {r.owner.name} ({r.owner.phone}) · Trade licence {r.tradeLicenceNo ?? "—"} · TIN {r.tinNo ?? "—"}</p>
                <p className="text-xs text-black/45">{r._count.foodItems} menu items · {r._count.orders} orders · {r.cuisines.join(", ")}</p>
                {r.bankDetails && <p className="text-xs text-black/45">Settlement: {r.bankDetails}</p>}
              </div>
              <div className="flex flex-wrap gap-2">
                {r.status === "APPROVED" && <Link className="btn-ghost btn-sm" href={`/restaurants/${r.slug}`} target="_blank">View</Link>}
                {r.status === "PENDING" && (
                  <>
                    <JsonAction url={`/api/admin/restaurants/${r.id}`} body={{ action: "approve" }} label="Approve & publish" className="btn-primary btn-sm" confirmText="Have you verified the trade licence and documents?" />
                    <JsonAction url={`/api/admin/restaurants/${r.id}`} body={{ action: "reject" }} label="Reject" className="btn-ghost btn-sm text-red-600" prompt={{ field: "note", message: "Reason (sent to owner)", required: true }} />
                  </>
                )}
                {r.status === "APPROVED" && <JsonAction url={`/api/admin/restaurants/${r.id}`} body={{ action: "suspend" }} label="Suspend" className="btn-ghost btn-sm text-red-600" prompt={{ field: "note", message: "Reason", required: true }} />}
                {(r.status === "SUSPENDED" || r.status === "REJECTED") && <JsonAction url={`/api/admin/restaurants/${r.id}`} body={{ action: "reinstate" }} label="Reinstate" />}
              </div>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-black/5 pt-4 text-sm">
              <CommissionEditor id={r.id} rate={Number(r.commissionRate)} />
              <JsonAction url={`/api/admin/restaurants/${r.id}`} body={{ action: "update", isFeatured: !r.isFeatured }} label={r.isFeatured ? "★ Featured" : "☆ Feature"} />
              <JsonAction url={`/api/admin/restaurants/${r.id}`} body={{ action: "update", isSponsored: !r.isSponsored }} label={r.isSponsored ? "Sponsored ✓" : "Make sponsored"} />
              <JsonAction url={`/api/admin/restaurants/${r.id}`} body={{ action: "update", deliveryMode: r.deliveryMode === "PLATFORM" ? "RESTAURANT" : "PLATFORM" }} label={`Delivery: ${r.deliveryMode === "PLATFORM" ? "platform riders" : "restaurant staff"} ⇄`} />
              <span className="text-xs text-black/45">Zone: {zones.find((z) => z.id === r.zoneId)?.name ?? "auto"}</span>
            </div>
            {r.documents.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {r.documents.map((d) => (
                  <span key={d.id} className="chip">
                    <a className="underline" href={`/api/admin/documents/restaurant/${d.id}`} target="_blank" rel="noreferrer">{d.type.replace("_", " ").toLowerCase()}</a>
                    · {d.status.toLowerCase()}
                    {d.status === "PENDING" && (
                      <>
                        <JsonAction url={`/api/admin/documents/restaurant/${d.id}`} body={{ status: "VERIFIED" }} label="✓" className="px-1 text-brand-700" />
                        <JsonAction url={`/api/admin/documents/restaurant/${d.id}`} body={{ status: "REJECTED" }} label="✕" className="px-1 text-red-600" />
                      </>
                    )}
                  </span>
                ))}
              </div>
            )}
          </div>
        ))}
        {!list.length && <p className="text-sm text-black/50">No restaurants found.</p>}
      </div>
    </AdminShell>
  );
}
