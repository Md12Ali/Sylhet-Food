import { redirect } from "next/navigation";
import { Shell } from "@/components/Shell";
import { JsonForm } from "@/components/forms/JsonAction";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata = { title: "Support" };

const CATS = [
  ["GENERAL", "General question"],
  ["MISSING_FOOD", "Missing item"],
  ["INCORRECT_FOOD", "Wrong item"],
  ["LATE_DELIVERY", "Late delivery"],
  ["PAYMENT", "Payment problem"],
  ["REFUND", "Refund request"],
  ["RIDER", "Rider complaint"],
  ["RESTAURANT", "Restaurant complaint"],
];

export default async function SupportPage({ searchParams }: { searchParams: { order?: string } }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/account/support");
  const [tickets, orders] = await Promise.all([
    db.supportTicket.findMany({ where: { userId: user.id }, orderBy: { updatedAt: "desc" }, include: { messages: { orderBy: { createdAt: "asc" } }, order: { select: { code: true } } } }),
    db.order.findMany({ where: { customerId: user.id }, orderBy: { createdAt: "desc" }, take: 15, select: { id: true, code: true, createdAt: true } }),
  ]);
  return (
    <Shell>
      <div className="container-x grid gap-8 py-10 lg:grid-cols-[380px_1fr]">
        <div className="card h-fit p-5">
          <h1 className="text-xl font-bold">Contact support</h1>
          <JsonForm url="/api/support/tickets" submitLabel="Send" resetOnSuccess className="mt-4 space-y-3">
            <div>
              <label className="label" htmlFor="cat">Topic</label>
              <select id="cat" name="category" className="input" defaultValue={searchParams.order ? "MISSING_FOOD" : "GENERAL"}>
                {CATS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="ord">Order (optional)</label>
              <select id="ord" name="orderId" className="input" defaultValue={searchParams.order ?? ""}>
                <option value="">— none —</option>
                {orders.map((o) => <option key={o.id} value={o.id}>{o.code} · {o.createdAt.toLocaleDateString("en-GB")}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="sub">Subject</label>
              <input id="sub" name="subject" className="input" required minLength={3} />
            </div>
            <div>
              <label className="label" htmlFor="msg">Message</label>
              <textarea id="msg" name="message" rows={4} className="input" required minLength={5} />
            </div>
          </JsonForm>
        </div>
        <div className="space-y-4">
          <h2 className="font-semibold">Your tickets</h2>
          {tickets.map((t) => (
            <div key={t.id} className="card p-4">
              <div className="flex items-center justify-between">
                <p className="font-semibold">{t.subject}</p>
                <span className="chip">{t.status.replaceAll("_", " ").toLowerCase()}</span>
              </div>
              <p className="text-xs text-black/45">{t.category.replace("_", " ").toLowerCase()} {t.order && `· ${t.order.code}`}</p>
              <ul className="mt-3 space-y-2">
                {t.messages.map((m) => (
                  <li key={m.id} className={`rounded-xl p-3 text-sm ${m.isStaff ? "bg-brand-50" : "bg-black/[0.03]"}`}>
                    <span className="text-xs font-semibold text-black/50">{m.isStaff ? "Sylhet Food support" : "You"}</span>
                    <p>{m.body}</p>
                  </li>
                ))}
              </ul>
              {t.status !== "CLOSED" && (
                <JsonForm url={`/api/support/tickets/${t.id}`} submitLabel="Reply" resetOnSuccess className="mt-3 flex gap-2 [&>div]:shrink-0">
                  <input name="message" className="input" placeholder="Write a reply" required />
                </JsonForm>
              )}
            </div>
          ))}
          {!tickets.length && <p className="text-sm text-black/50">No tickets yet.</p>}
        </div>
      </div>
    </Shell>
  );
}
