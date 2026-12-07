"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { TrackingMap } from "../map";
import { PriceBreakdown } from "./PriceBreakdown";
import { ReviewForm } from "./ReviewForm";
import { useCart } from "../cart/CartContext";
import { api, bdt } from "@/lib/client";
import { STATUS_LABEL, TIMELINE, timelineIndex, OrderStatus, RIDER_ACTIVE } from "@/lib/core/orderStatus";
import { estimateEtaMinutes, roadDistanceKm } from "@/lib/core/delivery";

export interface TrackedOrder {
  id: string;
  code: string;
  status: OrderStatus;
  paymentMethod: "COD" | "BKASH";
  paymentStatus: string;
  subtotal: number;
  deliveryFee: number;
  serviceCharge: number;
  discount: number;
  total: number;
  addressLine: string;
  addressArea: string;
  lat: number | null;
  lng: number | null;
  distanceKm: number;
  deliveryOtp: string | null;
  prepTimeMins: number | null;
  cancelReason: string | null;
  createdAt: string;
  acceptedAt: string | null;
  items: { id: string; name: string; variantName: string | null; quantity: number; lineTotal: number; addons: string[]; instructions: string | null }[];
  history: { to: OrderStatus; at: string; note: string | null }[];
  restaurant: { name: string; slug: string; phone: string; lat: number; lng: number };
  rider: { name: string | null; phone: string | null; vehicleType: string } | null;
  riderLocation: { lat: number; lng: number; updatedAt: string | null } | null;
  reviewed: boolean;
}

export function OrderTracker({ initial, viewer }: { initial: TrackedOrder; viewer: string }) {
  const [o, setO] = useState(initial);
  const [online, setOnline] = useState(true);
  const [error, setError] = useState("");
  const router = useRouter();
  const cart = useCart();

  useEffect(() => {
    const es = new EventSource(`/api/orders/${initial.id}/stream`);
    es.onmessage = (e) => {
      setO(JSON.parse(e.data));
      setOnline(true);
    };
    es.onerror = () => setOnline(false); // EventSource retries automatically
    return () => es.close();
  }, [initial.id]);

  const idx = timelineIndex(o.status);
  const failed = ["REJECTED", "CANCELLED", "PAYMENT_FAILED", "DELIVERY_FAILED"].includes(o.status);
  const done = o.status === "COMPLETED" || o.status === "DELIVERED";
  const live = RIDER_ACTIVE.includes(o.status);
  const eta = o.acceptedAt && !done && !failed ? new Date(new Date(o.acceptedAt).getTime() + estimateEtaMinutes(o.prepTimeMins ?? 20, o.distanceKm) * 60000) : null;
  // Once the rider has the food, use their live GPS position for a real remaining-time estimate.
  const onTheWay = (o.status === "PICKED_UP" || o.status === "OUT_FOR_DELIVERY") && o.lat !== null && o.lng !== null && o.riderLocation !== null;
  const riderKmLeft = onTheWay ? roadDistanceKm({ lat: o.riderLocation!.lat, lng: o.riderLocation!.lng }, { lat: o.lat!, lng: o.lng! }) : null;
  const liveMins = riderKmLeft !== null ? Math.max(1, Math.round((riderKmLeft / 18) * 60) + 2) : null;
  const riderNearby = riderKmLeft !== null && riderKmLeft < 0.2;

  const cancel = async () => {
    if (!confirm("Cancel this order?")) return;
    try {
      await api(`/api/orders/${o.id}/cancel`, { body: {} });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not cancel");
    }
  };

  const reorder = async () => {
    const r = await api<{ restaurant: { id: string; name: string; slug: string }; lines: Parameters<typeof cart.replaceWith>[1]; skipped: string[] }>(`/api/orders/${o.id}/reorder`);
    cart.replaceWith(r.restaurant, r.lines);
    if (r.skipped.length) alert(`Not available any more: ${r.skipped.join(", ")}`);
    router.push("/cart");
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <div className="space-y-6">
        <div className="card p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-black/45">Order {o.code}</p>
              <h1 className={`mt-1 font-display text-3xl font-extrabold ${failed ? "text-red-600" : ""}`}>{STATUS_LABEL[o.status]}</h1>
              {eta && !onTheWay && <p className="mt-1 text-sm text-black/60">Estimated arrival around <b>{eta.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Dhaka" })}</b></p>}
              {liveMins !== null && (
                <p className="mt-1 text-base font-semibold text-brand-700">
                  {riderNearby ? "Your rider is almost there. Please come out." : `Rider is about ${liveMins} min away · ${riderKmLeft!.toFixed(1)} km`}
                </p>
              )}
              {o.cancelReason && failed && <p className="mt-1 text-sm text-black/60">{o.cancelReason}</p>}
              {o.paymentStatus === "REFUND_PENDING" && <p className="mt-1 text-sm text-amber-700">A refund to your bKash account is being processed.</p>}
              {o.paymentStatus === "REFUNDED" && <p className="mt-1 text-sm text-brand-700">Refunded to your bKash account.</p>}
            </div>
            <span className={`chip ${online ? "!bg-brand-50 !text-brand-700" : "!bg-amber-50 !text-amber-700"}`}>{online ? "● Live" : "Reconnecting…"}</span>
          </div>

          {!failed && (
            <ol className="mt-6 grid grid-cols-4 gap-2 sm:grid-cols-8">
              {TIMELINE.map((s, i) => (
                <li key={s.status} className="text-center">
                  <div className={`mx-auto h-1.5 rounded-full ${i <= idx ? "bg-brand-500" : "bg-black/10"}`} />
                  <p className={`mt-2 text-[11px] leading-tight ${i <= idx ? "font-semibold text-ink" : "text-black/40"}`}>{s.label}</p>
                </li>
              ))}
            </ol>
          )}

          {viewer === "CUSTOMER" && o.deliveryOtp && !failed && !done && (
            <div className="mt-6 flex items-center justify-between rounded-2xl bg-ink p-4 text-white">
              <div>
                <p className="text-xs uppercase tracking-wide text-white/60">Delivery code</p>
                <p className="text-sm text-white/80">Give this to your rider only after you receive your food.</p>
              </div>
              <span className="font-mono text-3xl font-bold tracking-[0.3em]">{o.deliveryOtp}</span>
            </div>
          )}

          <div className="mt-6 flex flex-wrap gap-2">
            {viewer === "CUSTOMER" && (o.status === "PLACED" || o.status === "PAYMENT_PENDING") && <button className="btn-danger btn-sm" onClick={cancel}>Cancel order</button>}
            {viewer === "CUSTOMER" && (done || failed) && <button className="btn-primary btn-sm" onClick={reorder}>Reorder</button>}
            {viewer === "CUSTOMER" && <Link className="btn-ghost btn-sm" href={`/account/support?order=${o.id}`}>Get help</Link>}
            {o.rider?.phone && live && <a className="btn-ghost btn-sm" href={`tel:${o.rider.phone}`}>📞 Call rider</a>}
            <a className="btn-ghost btn-sm" href={`tel:${o.restaurant.phone}`}>📞 Call restaurant</a>
          </div>
          {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
        </div>

        {(live || (!done && !failed)) && (
          <div className="card overflow-hidden p-2">
            <TrackingMap restaurant={o.restaurant} customer={o.lat !== null && o.lng !== null ? { lat: o.lat, lng: o.lng } : null} rider={o.riderLocation} />
            <p className="px-2 py-2 text-xs text-black/50">
              {o.riderLocation
                ? `Rider location updated ${o.riderLocation.updatedAt ? new Date(o.riderLocation.updatedAt).toLocaleTimeString("en-GB", { timeZone: "Asia/Dhaka" }) : "recently"}${o.rider?.name ? ` · ${o.rider.name}` : ""}`
                : "Live rider location appears once your food is on its way."}
            </p>
          </div>
        )}

        {viewer === "CUSTOMER" && o.status === "COMPLETED" && !o.reviewed && <ReviewForm orderId={o.id} hasRider={!!o.rider} />}
      </div>

      <aside className="card h-fit space-y-4 p-5">
        <div>
          <Link href={`/restaurants/${o.restaurant.slug}`} className="font-semibold text-brand-700">{o.restaurant.name}</Link>
          <p className="text-xs text-black/50">Placed {new Date(o.createdAt).toLocaleString("en-GB", { timeZone: "Asia/Dhaka" })}</p>
        </div>
        <ul className="space-y-2 text-sm">
          {o.items.map((i) => (
            <li key={i.id} className="flex justify-between gap-2">
              <span>
                {i.quantity}× {i.name}
                {(i.variantName || i.addons.length > 0) && <span className="block text-xs text-black/50">{[i.variantName, ...i.addons].filter(Boolean).join(" · ")}</span>}
                {i.instructions && <span className="block text-xs italic text-black/50">“{i.instructions}”</span>}
              </span>
              <span>{bdt(i.lineTotal)}</span>
            </li>
          ))}
        </ul>
        <PriceBreakdown q={o} />
        <p className="text-sm text-black/60">
          {o.paymentMethod === "COD" ? "💵 Cash on Delivery" : "bKash"} · {o.paymentStatus.replace("_", " ").toLowerCase()}
        </p>
        <p className="text-sm text-black/60">📍 {o.addressLine}, {o.addressArea}</p>
      </aside>
    </div>
  );
}
