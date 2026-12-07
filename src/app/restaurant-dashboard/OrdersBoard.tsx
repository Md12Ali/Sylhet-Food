"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api, bdt } from "@/lib/client";
import { STATUS_LABEL, OrderStatus } from "@/lib/core/orderStatus";

interface BoardOrder {
  id: string;
  code: string;
  status: OrderStatus;
  createdAt: string;
  paymentMethod: "COD" | "BKASH";
  paymentStatus: string;
  total: number;
  subtotal: number;
  customerName: string;
  customerPhone: string;
  addressArea: string;
  notes: string | null;
  prepTimeMins: number | null;
  deliveryMode: "PLATFORM" | "RESTAURANT";
  rider: { name: string | null; phone: string; kmAway: number | null } | null;
  items: { name: string; variantName: string | null; quantity: number; instructions: string | null; addons: string[] }[];
}

const COLUMNS: { title: string; statuses: OrderStatus[] }[] = [
  { title: "New", statuses: ["PLACED"] },
  { title: "Preparing", statuses: ["ACCEPTED", "PREPARING"] },
  { title: "Ready / pickup", statuses: ["READY", "RIDER_ASSIGNED", "RIDER_AT_RESTAURANT"] },
  { title: "On the way", statuses: ["PICKED_UP", "OUT_FOR_DELIVERY"] },
];

export function OrdersBoard({ defaultPrep }: { defaultPrep: number }) {
  const [orders, setOrders] = useState<BoardOrder[]>([]);
  const [err, setErr] = useState("");
  const [updated, setUpdated] = useState<Date | null>(null);
  const known = useRef<Set<string>>(new Set());

  const load = useCallback(async () => {
    try {
      const r = await api<{ orders: BoardOrder[] }>("/api/restaurant/orders?scope=active");
      const fresh = r.orders.filter((o) => o.status === "PLACED" && !known.current.has(o.id));
      if (fresh.length && known.current.size > 0) {
        try {
          // Audible alert for new orders (short beep via WebAudio — no asset needed).
          const ctx = new AudioContext();
          const osc = ctx.createOscillator();
          osc.frequency.value = 880;
          osc.connect(ctx.destination);
          osc.start();
          osc.stop(ctx.currentTime + 0.35);
        } catch {}
        if (typeof Notification !== "undefined" && Notification.permission === "granted") new Notification(`New order ${fresh[0].code}`);
      }
      r.orders.forEach((o) => known.current.add(o.id));
      if (known.current.size === 0) known.current.add("_init");
      setOrders(r.orders);
      setUpdated(new Date());
      setErr("");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Couldn't refresh");
    }
  }, []);

  useEffect(() => {
    load();
    if (typeof Notification !== "undefined" && Notification.permission === "default") Notification.requestPermission().catch(() => {});
    const t = setInterval(load, 8000);
    return () => clearInterval(t);
  }, [load]);

  const act = async (id: string, body: Record<string, unknown>) => {
    try {
      await api(`/api/restaurant/orders/${id}`, { body });
      await load();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Failed");
      await load();
    }
  };

  return (
    <div className="mt-6">
      <p className="mb-3 text-xs text-black/45">{err ? <span className="text-red-600">{err}</span> : updated ? `Auto-refreshing · updated ${updated.toLocaleTimeString("en-GB")}` : "Loading…"}</p>
      <div className="grid gap-4 xl:grid-cols-4">
        {COLUMNS.map((col) => {
          const list = orders.filter((o) => col.statuses.includes(o.status));
          return (
            <section key={col.title} className="rounded-2xl bg-black/[0.03] p-3">
              <h2 className="mb-3 flex items-center justify-between text-sm font-bold">
                {col.title} <span className="chip">{list.length}</span>
              </h2>
              <div className="space-y-3">
                {list.map((o) => (
                  <article key={o.id} className={`card p-4 ${o.status === "PLACED" ? "ring-2 ring-saffron-400" : ""}`}>
                    <div className="flex items-center justify-between">
                      <p className="font-bold">{o.code}</p>
                      <span className="text-xs text-black/45">{new Date(o.createdAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Dhaka" })}</span>
                    </div>
                    <p className="text-xs text-black/55">{STATUS_LABEL[o.status]} · {o.paymentMethod === "COD" ? "Cash" : "bKash paid"} · {bdt(o.total)}</p>
                    <ul className="mt-2 space-y-1 text-sm">
                      {o.items.map((i, k) => (
                        <li key={k}>
                          <b>{i.quantity}×</b> {i.name}
                          {(i.variantName || i.addons.length > 0) && <span className="text-black/55"> ({[i.variantName, ...i.addons].filter(Boolean).join(", ")})</span>}
                          {i.instructions && <span className="block text-xs italic text-saffron-600">“{i.instructions}”</span>}
                        </li>
                      ))}
                    </ul>
                    {o.notes && <p className="mt-2 rounded-lg bg-saffron-50 p-2 text-xs">Note: {o.notes}</p>}
                    <p className="mt-2 text-xs text-black/50">{o.customerName} · {o.addressArea}</p>
                    {o.rider && (
                      <p className="text-xs text-black/50">
                        Rider: {o.rider.name} · <a className="underline" href={`tel:${o.rider.phone}`}>{o.rider.phone}</a>
                        {o.rider.kmAway != null ? ` · ${o.rider.kmAway.toFixed(1)} km from restaurant` : " · location not live"}
                      </p>
                    )}
                    <div className="mt-3 flex flex-wrap gap-2">
                      {o.status === "PLACED" && (
                        <>
                          <select id={`prep-${o.id}`} defaultValue={defaultPrep} className="input !w-auto !py-1 text-xs" aria-label="Preparation time">
                            {[10, 15, 20, 25, 30, 40, 50, 60].map((m) => <option key={m} value={m}>{m} min</option>)}
                          </select>
                          <button className="btn-primary btn-sm" onClick={() => act(o.id, { action: "accept", prepTimeMins: Number((document.getElementById(`prep-${o.id}`) as HTMLSelectElement).value) })}>Accept</button>
                          <button className="btn-ghost btn-sm text-red-600" onClick={() => { const n = prompt("Reason for rejecting (shown to customer)", "Item unavailable"); if (n) act(o.id, { action: "reject", note: n }); }}>Reject</button>
                        </>
                      )}
                      {o.status === "ACCEPTED" && <button className="btn-primary btn-sm" onClick={() => act(o.id, { action: "preparing" })}>Start preparing</button>}
                      {o.status === "PREPARING" && <button className="btn-primary btn-sm" onClick={() => act(o.id, { action: "ready" })}>Food ready</button>}
                      {o.status === "READY" && o.deliveryMode === "RESTAURANT" && <button className="btn-primary btn-sm" onClick={() => act(o.id, { action: "out_for_delivery" })}>Out for delivery</button>}
                      {o.status === "OUT_FOR_DELIVERY" && o.deliveryMode === "RESTAURANT" && (
                        <button className="btn-primary btn-sm" onClick={() => { const otp = prompt("Customer's 4-digit delivery code"); if (otp) act(o.id, { action: "deliver", otp }); }}>Confirm delivered</button>
                      )}
                      {o.status === "READY" && o.deliveryMode === "PLATFORM" && <span className="text-xs text-black/50">Waiting for a rider…</span>}
                    </div>
                  </article>
                ))}
                {!list.length && <p className="py-6 text-center text-xs text-black/35">Nothing here</p>}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
