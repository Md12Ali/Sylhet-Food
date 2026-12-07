import { AdminShell, loadAdmin } from "../shared";
import { Stat } from "@/components/dashboard/DashShell";
import { JsonAction } from "@/components/forms/JsonAction";
import { bdtServer } from "@/components/format";
import { db } from "@/lib/db";
import { toPoisha } from "@/lib/core/money";
import { partyBalance } from "@/server/orders";

export const dynamic = "force-dynamic";

function since(days: number) {
  return new Date(Date.now() - days * 86400000);
}

export default async function Finance({ searchParams }: { searchParams: { days?: string } }) {
  await loadAdmin();
  const days = Math.min(365, Math.max(1, Number(searchParams.days ?? 30)));
  const from = since(days);
  const [byAccount, restaurants, riders, refunds, payments] = await Promise.all([
    db.ledgerEntry.groupBy({ by: ["account"], where: { createdAt: { gte: from } }, _sum: { amount: true } }),
    db.restaurant.findMany({ where: { status: { in: ["APPROVED", "SUSPENDED"] } }, select: { id: true, name: true, bankDetails: true } }),
    db.rider.findMany({ where: { status: { in: ["APPROVED", "SUSPENDED"] } }, include: { user: { select: { name: true, phone: true } } } }),
    db.refund.findMany({ orderBy: { createdAt: "desc" }, take: 50, include: { order: { select: { code: true, customerPhone: true } }, payment: { select: { method: true, trxId: true } } } }),
    db.payment.findMany({ where: { method: "BKASH", createdAt: { gte: from } }, orderBy: { createdAt: "desc" }, take: 50, include: { order: { select: { code: true } } } }),
  ]);
  const acc = (a: string) => toPoisha(byAccount.find((x) => x.account === a)?._sum.amount ?? 0);
  const rBal = await Promise.all(restaurants.map((r) => partyBalance({ restaurantId: r.id })));
  const dBal = await Promise.all(riders.map((r) => partyBalance({ riderId: r.id })));

  return (
    <AdminShell active="/admin/finance">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-extrabold">Finance</h1>
        <div className="flex gap-1">{[1, 7, 30, 90].map((d) => <a key={d} href={`?days=${d}`} className={`chip !px-3 !py-1.5 ${d === days ? "!bg-ink !text-white" : ""}`}>{d === 1 ? "Today" : `${d} days`}</a>)}</div>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Platform commission" value={bdtServer(acc("PLATFORM_COMMISSION"))} />
        <Stat label="Delivery margin" value={bdtServer(acc("PLATFORM_DELIVERY"))} />
        <Stat label="Platform-funded discounts" value={bdtServer(acc("PLATFORM_DISCOUNT_COST"))} />
        <Stat label="Gateway fees" value={bdtServer(acc("GATEWAY_FEE"))} />
        <Stat label="Restaurant earnings" value={bdtServer(acc("RESTAURANT_PAYABLE"))} />
        <Stat label="Rider earnings" value={bdtServer(acc("RIDER_PAYABLE"))} />
        <Stat label="Cash collected (COD)" value={bdtServer(acc("COD_HELD"))} />
        <Stat label="Refunds processed" value={bdtServer(acc("REFUND"))} />
      </div>

      <h2 className="mt-10 text-lg font-bold">Refunds</h2>
      <div className="card mt-3 overflow-x-auto">
        <table className="table">
          <thead><tr><th>Order</th><th>Reason</th><th>Method</th><th>Status</th><th className="text-right">Amount</th><th /></tr></thead>
          <tbody>
            {refunds.map((r) => (
              <tr key={r.id}>
                <td>{r.order.code}<span className="block text-xs text-black/45">{r.order.customerPhone}</span></td>
                <td className="max-w-xs">{r.reason}</td>
                <td>{r.payment?.method ?? "—"}{r.payment?.trxId && <span className="block text-xs text-black/45">Trx {r.payment.trxId}</span>}</td>
                <td>{r.status}{r.providerRef && <span className="block text-xs text-black/45">{r.providerRef}</span>}</td>
                <td className="text-right">{bdtServer(toPoisha(r.amount))}</td>
                <td className="whitespace-nowrap">
                  {(r.status === "PENDING" || r.status === "APPROVED") && (
                    <>
                      {r.payment?.method === "BKASH" && <JsonAction url={`/api/admin/refunds/${r.id}`} body={{ action: "process" }} label="Refund via bKash" className="btn-primary btn-sm" confirmText="Send refund through bKash now?" />}
                      <JsonAction url={`/api/admin/refunds/${r.id}`} body={{ action: "process" }} label="Mark refunded manually" prompt={{ field: "reference", message: "Refund transaction reference", required: true }} />
                      <JsonAction url={`/api/admin/refunds/${r.id}`} body={{ action: "reject" }} label="Reject" className="btn-ghost btn-sm text-red-600" confirmText="Reject this refund?" />
                    </>
                  )}
                </td>
              </tr>
            ))}
            {!refunds.length && <tr><td colSpan={6} className="text-center text-black/40">No refunds</td></tr>}
          </tbody>
        </table>
      </div>

      <div className="mt-10 grid gap-6 xl:grid-cols-2">
        <div>
          <h2 className="text-lg font-bold">Restaurant balances</h2>
          <div className="card mt-3 overflow-x-auto">
            <table className="table">
              <thead><tr><th>Restaurant</th><th className="text-right">Earned</th><th className="text-right">Cash held</th><th className="text-right">Settled</th><th className="text-right">Balance</th><th /></tr></thead>
              <tbody>
                {restaurants.map((r, i) => (
                  <tr key={r.id}>
                    <td>{r.name}<span className="block max-w-[180px] truncate text-xs text-black/40">{r.bankDetails}</span></td>
                    <td className="text-right">{bdtServer(rBal[i].earned)}</td>
                    <td className="text-right">{bdtServer(rBal[i].codHeld)}</td>
                    <td className="text-right">{bdtServer(rBal[i].settled)}</td>
                    <td className={`text-right font-bold ${rBal[i].balance < 0 ? "text-red-600" : ""}`}>{bdtServer(rBal[i].balance)}</td>
                    <td>{rBal[i].balance !== 0 && <JsonAction url="/api/admin/settlements" body={{ partyType: "RESTAURANT", partyId: r.id }} label="Settle" prompt={{ field: "reference", message: `Bank/bKash reference for ${bdtServer(rBal[i].balance)}`, required: true }} />}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div>
          <h2 className="text-lg font-bold">Rider balances</h2>
          <div className="card mt-3 overflow-x-auto">
            <table className="table">
              <thead><tr><th>Rider</th><th className="text-right">Earned</th><th className="text-right">Cash held</th><th className="text-right">Balance</th><th /></tr></thead>
              <tbody>
                {riders.map((r, i) => (
                  <tr key={r.id}>
                    <td>{r.user.name}<span className="block text-xs text-black/40">{r.user.phone}</span></td>
                    <td className="text-right">{bdtServer(dBal[i].earned)}</td>
                    <td className="text-right">{bdtServer(dBal[i].codHeld)}</td>
                    <td className={`text-right font-bold ${dBal[i].balance < 0 ? "text-red-600" : ""}`}>{bdtServer(dBal[i].balance)}</td>
                    <td>{dBal[i].balance !== 0 && <JsonAction url="/api/admin/settlements" body={{ partyType: "RIDER", partyId: r.id }} label="Settle" prompt={{ field: "reference", message: dBal[i].balance < 0 ? `Receipt reference for cash deposit of ${bdtServer(-dBal[i].balance)}` : `Payout reference for ${bdtServer(dBal[i].balance)}`, required: true }} />}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-black/45">Negative balance = the party holds cash owed to the platform (COD). Settling records the transfer in either direction.</p>
        </div>
      </div>

      <h2 className="mt-10 text-lg font-bold">bKash transactions (reconciliation)</h2>
      <div className="card mt-3 overflow-x-auto">
        <table className="table">
          <thead><tr><th>Order</th><th>Date</th><th>paymentID</th><th>trxID</th><th>Status</th><th className="text-right">Amount</th></tr></thead>
          <tbody>
            {payments.map((p) => (
              <tr key={p.id}>
                <td>{p.order.code}</td>
                <td>{p.createdAt.toLocaleString("en-GB", { timeZone: "Asia/Dhaka" })}</td>
                <td className="font-mono text-xs">{p.providerPaymentId ?? "—"}</td>
                <td className="font-mono text-xs">{p.trxId ?? "—"}</td>
                <td>{p.status}</td>
                <td className="text-right">{bdtServer(toPoisha(p.amount))}</td>
              </tr>
            ))}
            {!payments.length && <tr><td colSpan={6} className="text-center text-black/40">No bKash payments in this period</td></tr>}
          </tbody>
        </table>
      </div>
    </AdminShell>
  );
}
