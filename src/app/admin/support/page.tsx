import { AdminShell, loadAdmin, Filters } from "../shared";
import { JsonForm } from "@/components/forms/JsonAction";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
const STATUSES = ["OPEN", "UNDER_REVIEW", "WAITING_FOR_CUSTOMER", "RESOLVED", "CLOSED"];

export default async function Support({ searchParams }: { searchParams: { status?: string } }) {
  await loadAdmin();
  const tickets = await db.supportTicket.findMany({
    where: searchParams.status ? { status: searchParams.status as never } : { status: { notIn: ["CLOSED"] } },
    orderBy: { updatedAt: "desc" },
    take: 50,
    include: { user: { select: { name: true, phone: true } }, order: { select: { id: true, code: true } }, messages: { orderBy: { createdAt: "asc" }, include: { author: { select: { name: true } } } } },
  });
  return (
    <AdminShell active="/admin/support">
      <h1 className="text-2xl font-extrabold">Support tickets & complaints</h1>
      <Filters>
        <select name="status" defaultValue={searchParams.status ?? ""} className="input">
          <option value="">Not closed</option>
          {STATUSES.map((s) => <option key={s} value={s}>{s.replaceAll("_", " ").toLowerCase()}</option>)}
        </select>
      </Filters>
      <div className="mt-6 space-y-4">
        {tickets.map((t) => (
          <div key={t.id} className="card p-5">
            <div className="flex flex-wrap justify-between gap-2">
              <div>
                <p className="font-bold">{t.subject}</p>
                <p className="text-xs text-black/50">
                  {t.category.replace("_", " ").toLowerCase()} · {t.user.name} {t.user.phone} {t.order && <>· <a className="underline" href={`/admin/orders?q=${t.order.code}`}>{t.order.code}</a></>} · {t.createdAt.toLocaleString("en-GB", { timeZone: "Asia/Dhaka" })}
                </p>
              </div>
              <span className="chip">{t.status.replaceAll("_", " ").toLowerCase()}</span>
            </div>
            <ul className="mt-3 space-y-2">
              {t.messages.map((m) => (
                <li key={m.id} className={`rounded-xl p-3 text-sm ${m.isStaff ? "ml-8 bg-brand-50" : "mr-8 bg-black/[0.03]"}`}>
                  <span className="text-xs font-semibold text-black/50">{m.isStaff ? `Staff · ${m.author.name ?? ""}` : "Customer"}</span>
                  <p>{m.body}</p>
                </li>
              ))}
            </ul>
            <JsonForm url={`/api/support/tickets/${t.id}`} submitLabel="Send / update" resetOnSuccess className="mt-3 flex flex-wrap items-center gap-2">
              <input name="message" className="input flex-1" placeholder="Reply to customer (optional)" />
              <select name="status" className="input !w-auto" defaultValue="">
                <option value="">Keep status</option>
                {STATUSES.map((s) => <option key={s} value={s}>{s.replaceAll("_", " ").toLowerCase()}</option>)}
              </select>
            </JsonForm>
          </div>
        ))}
        {!tickets.length && <p className="text-sm text-black/50">No tickets 🎉</p>}
      </div>
    </AdminShell>
  );
}
