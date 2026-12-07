import { AdminShell, loadAdmin, Filters } from "../shared";
import { JsonAction } from "@/components/forms/JsonAction";
import { db } from "@/lib/db";
import { Prisma } from "@prisma/client";

export const dynamic = "force-dynamic";

export default async function AdminCustomers({ searchParams }: { searchParams: { q?: string; role?: string } }) {
  const admin = await loadAdmin();
  const where: Prisma.UserWhereInput = {};
  if (searchParams.role) where.role = searchParams.role as never;
  if (searchParams.q) where.OR = [{ phone: { contains: searchParams.q } }, { name: { contains: searchParams.q, mode: "insensitive" } }];
  const users = await db.user.findMany({ where, orderBy: { createdAt: "desc" }, take: 100, include: { _count: { select: { orders: true, tickets: true } } } });
  return (
    <AdminShell active="/admin/customers">
      <h1 className="text-2xl font-extrabold">Customers & users</h1>
      <Filters>
        <input name="q" defaultValue={searchParams.q} className="input" placeholder="Phone or name" />
        <select name="role" defaultValue={searchParams.role ?? ""} className="input">
          <option value="">All roles</option>
          {["CUSTOMER", "RESTAURANT_OWNER", "RIDER", "ADMIN"].map((r) => <option key={r}>{r}</option>)}
        </select>
      </Filters>
      <div className="card mt-6 overflow-x-auto">
        <table className="table">
          <thead><tr><th>Name</th><th>Phone</th><th>Role</th><th>Orders</th><th>Tickets</th><th>Joined</th><th>Status</th><th /></tr></thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td>{u.name ?? "—"}</td>
                <td>{u.phone}</td>
                <td>{u.role}{u.adminRole && ` (${u.adminRole})`}</td>
                <td><a className="text-brand-700 underline" href={`/admin/orders?customer=${u.id}`}>{u._count.orders}</a></td>
                <td>{u._count.tickets}</td>
                <td>{u.createdAt.toLocaleDateString("en-GB")}</td>
                <td>{u.status}</td>
                <td className="whitespace-nowrap">
                  {u.id !== admin.id && (u.status === "ACTIVE" ? (
                    <JsonAction url={`/api/admin/users/${u.id}`} body={{ action: "suspend" }} label="Suspend" className="btn-ghost btn-sm text-red-600" prompt={{ field: "note", message: "Reason for suspension", required: true }} />
                  ) : (
                    <JsonAction url={`/api/admin/users/${u.id}`} body={{ action: "reinstate" }} label="Reinstate" />
                  ))}
                  {admin.adminRole === "SUPER_ADMIN" && u.id !== admin.id && u.role === "CUSTOMER" && (
                    <JsonAction url={`/api/admin/users/${u.id}`} body={{ action: "make_admin" }} label="Make admin" prompt={{ field: "adminRole", message: "Admin role: SUPER_ADMIN, OPERATIONS, FINANCE or SUPPORT", required: true }} />
                  )}
                  {admin.adminRole === "SUPER_ADMIN" && u.id !== admin.id && u.role === "ADMIN" && (
                    <JsonAction url={`/api/admin/users/${u.id}`} body={{ action: "remove_admin" }} label="Remove admin" confirmText="Remove admin access?" />
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminShell>
  );
}
