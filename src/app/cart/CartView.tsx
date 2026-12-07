"use client";

import Link from "next/link";
import { useCart } from "@/components/cart/CartContext";
import { useDeliveryLocation } from "@/components/LocationContext";
import { useQuote } from "@/components/order/useQuote";
import { PriceBreakdown } from "@/components/order/PriceBreakdown";
import { SafeImg } from "@/components/SafeImg";
import { bdt } from "@/lib/client";

export function CartView() {
  const cart = useCart();
  const { location } = useDeliveryLocation();
  const { data, error, loading } = useQuote(cart.restaurant?.id, cart.lines, location, null);

  if (!cart.ready) return <p className="mt-6 text-sm text-black/50">Loading…</p>;
  if (!cart.lines.length)
    return (
      <div className="mt-8 rounded-2xl border border-dashed border-black/15 p-12 text-center">
        <p className="text-4xl">🛒</p>
        <p className="mt-2 font-semibold">Your cart is empty</p>
        <Link href="/restaurants" className="btn-primary mt-4">Browse restaurants</Link>
      </div>
    );

  return (
    <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_360px]">
      <div className="card divide-y divide-black/5">
        <div className="flex items-center justify-between p-4">
          <p className="text-sm">
            From <Link href={`/restaurants/${cart.restaurant!.slug}`} className="font-semibold text-brand-700">{cart.restaurant!.name}</Link>
          </p>
          <button onClick={cart.clear} className="text-sm text-red-600 hover:underline">Clear cart</button>
        </div>
        {cart.lines.map((l) => (
          <div key={l.key} className="flex gap-3 p-4">
            <SafeImg src={l.imageUrl} alt={l.name} className="h-16 w-16 shrink-0 rounded-xl" />
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{l.name}</p>
              <p className="text-xs text-black/55">{[l.variantName, ...l.addonNames].filter(Boolean).join(" · ")}</p>
              <input
                defaultValue={l.instructions ?? ""}
                onBlur={(e) => cart.setInstructions(l.key, e.target.value.slice(0, 200))}
                placeholder="Add instructions"
                className="mt-1 w-full border-0 bg-transparent p-0 text-xs text-black/60 outline-none placeholder:text-black/30"
              />
            </div>
            <div className="flex flex-col items-end gap-2">
              <p className="text-sm font-semibold">{bdt(l.unitPrice * l.quantity)}</p>
              <div className="flex items-center rounded-full ring-1 ring-black/10">
                <button className="h-8 w-8" onClick={() => cart.setQty(l.key, l.quantity - 1)} aria-label="Decrease">{l.quantity === 1 ? "🗑" : "−"}</button>
                <span className="w-6 text-center text-sm font-semibold">{l.quantity}</span>
                <button className="h-8 w-8" onClick={() => cart.setQty(l.key, l.quantity + 1)} aria-label="Increase">+</button>
              </div>
            </div>
          </div>
        ))}
      </div>
      <aside className="card h-fit space-y-4 p-5 lg:sticky lg:top-24">
        <h2 className="font-semibold">Order summary</h2>
        {data ? <PriceBreakdown q={data.quote} /> : <p className="text-sm text-black/50">{loading ? "Calculating…" : ""}</p>}
        {!location && <p className="text-xs text-black/50">Delivery fee is calculated once you choose your location.</p>}
        {data?.errors.map((e) => <p key={e} className="rounded-lg bg-red-50 p-2 text-sm text-red-700">{e}</p>)}
        {error && <p className="rounded-lg bg-red-50 p-2 text-sm text-red-700">{error}</p>}
        <Link href="/checkout" className={`btn-primary w-full !py-3 ${data && data.errors.some((e) => !e.includes("deliver")) ? "pointer-events-none opacity-50" : ""}`}>
          Go to checkout
        </Link>
        <p className="text-center text-xs text-black/40">Prices are confirmed by the restaurant's current menu.</p>
      </aside>
    </div>
  );
}
