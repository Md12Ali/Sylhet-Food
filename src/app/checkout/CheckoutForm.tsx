"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useCart } from "@/components/cart/CartContext";
import { useDeliveryLocation, SYLHET_AREAS } from "@/components/LocationContext";
import { useQuote } from "@/components/order/useQuote";
import { PriceBreakdown } from "@/components/order/PriceBreakdown";
import { PickerMap } from "@/components/map";
import { api, bdt } from "@/lib/client";

interface Addr { id: string; label: string; line1: string; area: string; lat: number; lng: number; instructions: string | null }

export function CheckoutForm({ user, addresses, bkashAvailable, bkashSandbox }: { user: { name: string; phone: string }; addresses: Addr[]; bkashAvailable: boolean; bkashSandbox: boolean }) {
  const router = useRouter();
  const cart = useCart();
  const { location, setLocation } = useDeliveryLocation();
  const first = addresses[0];
  const [name, setName] = useState(user.name);
  const [phone, setPhone] = useState(user.phone);
  const [addressLine, setAddressLine] = useState(first?.line1 ?? "");
  const [area, setArea] = useState(first?.area ?? location?.label ?? "");
  const [pos, setPos] = useState<{ lat: number; lng: number }>(first ? { lat: first.lat, lng: first.lng } : location ?? SYLHET_AREAS[0]);
  // The pin must be placed deliberately (map tap, drag, GPS or a saved address) before ordering,
  // so riders never go to the city-centre default by mistake.
  const [pinSet, setPinSet] = useState<boolean>(!!first);
  const [gpsAccuracy, setGpsAccuracy] = useState<number | null>(null);
  const [instructions, setInstructions] = useState(first?.instructions ?? "");
  const [notes, setNotes] = useState("");
  const [method, setMethod] = useState<"COD" | "BKASH">("COD");
  const [couponInput, setCouponInput] = useState("");
  const [coupon, setCoupon] = useState<string | null>(null);
  const [saveAddress, setSaveAddress] = useState(!first);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const idem = useRef<string>("");

  // One idempotency key per checkout attempt — double clicks/retries can't create duplicate orders.
  useEffect(() => {
    const k = sessionStorage.getItem("sf_idem") ?? crypto.randomUUID();
    sessionStorage.setItem("sf_idem", k);
    idem.current = k;
  }, []);

  const { data, loading } = useQuote(cart.restaurant?.id, cart.lines, pos, coupon);

  if (cart.ready && !cart.lines.length)
    return (
      <p className="mt-6 text-sm">
        Your cart is empty. <Link className="font-semibold text-brand-700" href="/restaurants">Browse restaurants</Link>
      </p>
    );

  const blocking = data?.errors ?? [];
  const canSubmit = !!data && blocking.length === 0 && data.distanceKm !== null && !submitting && pinSet && name.trim().length >= 2 && addressLine.trim().length >= 5 && area.trim().length >= 2;

  const submit = async () => {
    setSubmitting(true);
    setError("");
    try {
      if (saveAddress) {
        await api("/api/account/addresses", { body: { label: "HOME", line1: addressLine, area, lat: pos.lat, lng: pos.lng, instructions: instructions || null } }).catch(() => {});
      }
      const r = await api<{ orderId: string; redirectUrl?: string }>("/api/orders", {
        body: {
          idempotencyKey: idem.current,
          restaurantId: cart.restaurant!.id,
          lines: cart.lines.map((l) => ({ foodItemId: l.foodItemId, variantId: l.variantId, addonIds: l.addonIds, quantity: l.quantity, instructions: l.instructions })),
          lat: pos.lat,
          lng: pos.lng,
          couponCode: coupon || undefined,
          customerName: name,
          customerPhone: phone,
          addressLine,
          addressArea: area,
          deliveryInstructions: instructions || null,
          notes: notes || null,
          paymentMethod: method,
        },
      });
      sessionStorage.removeItem("sf_idem");
      cart.clear();
      setLocation({ ...pos, label: area });
      if (r.redirectUrl) window.location.href = r.redirectUrl;
      else router.push(`/orders/${r.orderId}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not place your order");
      setSubmitting(false);
    }
  };

  return (
    <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_380px]">
      <div className="space-y-6">
        <section className="card p-5">
          <h2 className="font-semibold">1. Delivery address</h2>
          {addresses.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {addresses.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  className="chip hover:bg-brand-100"
                  onClick={() => {
                    setAddressLine(a.line1);
                    setArea(a.area);
                    setPos({ lat: a.lat, lng: a.lng });
                    setPinSet(true);
                    setGpsAccuracy(null);
                    setInstructions(a.instructions ?? "");
                    setSaveAddress(false);
                  }}
                >
                  {a.label === "HOME" ? "🏠" : a.label === "OFFICE" ? "🏢" : "📍"} {a.line1.slice(0, 28)}
                </button>
              ))}
            </div>
          )}
          <div className="mt-4 overflow-hidden rounded-2xl">
            <PickerMap
              lat={pos.lat}
              lng={pos.lng}
              onChange={(lat, lng) => {
                setPos({ lat, lng });
                setPinSet(true);
                setGpsAccuracy(null);
              }}
            />
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="btn-ghost btn-sm"
              onClick={() =>
                navigator.geolocation?.getCurrentPosition(
                  (p) => {
                    setPos({ lat: p.coords.latitude, lng: p.coords.longitude });
                    setPinSet(true);
                    setGpsAccuracy(Math.round(p.coords.accuracy));
                  },
                  () => setError("Could not read your GPS. Please drag the pin to your exact door."),
                  { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
                )
              }
            >
              📍 Use my GPS
            </button>
            <span className="text-xs text-black/45">
              {!pinSet
                ? "Tap the map or use GPS to place the pin on your exact door. Ordering is locked until you do."
                : gpsAccuracy !== null
                  ? `GPS accuracy about ±${gpsAccuracy} m. If the pin looks wrong, drag it to your door.`
                  : "Drag the pin or tap the map to set your exact location."}
            </span>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="label" htmlFor="line">House / road / flat</label>
              <input id="line" className="input" value={addressLine} onChange={(e) => setAddressLine(e.target.value)} placeholder="e.g. House 12, Road 3, Block B" />
            </div>
            <div>
              <label className="label" htmlFor="area">Area</label>
              <input id="area" className="input" list="areas" value={area} onChange={(e) => setArea(e.target.value)} />
              <datalist id="areas">{SYLHET_AREAS.map((a) => <option key={a.label} value={a.label} />)}</datalist>
            </div>
            <div>
              <label className="label" htmlFor="ins">Delivery instructions</label>
              <input id="ins" className="input" value={instructions} onChange={(e) => setInstructions(e.target.value)} placeholder="e.g. 3rd floor, call on arrival" />
            </div>
          </div>
          <label className="mt-3 flex items-center gap-2 text-sm">
            <input type="checkbox" checked={saveAddress} onChange={(e) => setSaveAddress(e.target.checked)} className="accent-brand-600" /> Save this address
          </label>
        </section>

        <section className="card p-5">
          <h2 className="font-semibold">2. Contact</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="name">Name</label>
              <input id="name" className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
            </div>
            <div>
              <label className="label" htmlFor="phone">Phone</label>
              <input id="phone" className="input" value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" autoComplete="tel" />
            </div>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="notes">Note for the restaurant</label>
              <input id="notes" className="input" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional" />
            </div>
          </div>
        </section>

        <section className="card p-5">
          <h2 className="font-semibold">3. Payment</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className={`flex cursor-pointer items-center gap-3 rounded-2xl border p-4 ${method === "COD" ? "border-brand-500 bg-brand-50" : "border-black/10"}`}>
              <input type="radio" checked={method === "COD"} onChange={() => setMethod("COD")} className="accent-brand-600" />
              <span>
                <span className="block font-semibold">💵 Cash on Delivery</span>
                <span className="text-xs text-black/55">Pay the rider when your food arrives</span>
              </span>
            </label>
            <label className={`flex items-center gap-3 rounded-2xl border p-4 ${!bkashAvailable ? "cursor-not-allowed opacity-50" : "cursor-pointer"} ${method === "BKASH" ? "border-pink-500 bg-pink-50" : "border-black/10"}`}>
              <input type="radio" disabled={!bkashAvailable} checked={method === "BKASH"} onChange={() => setMethod("BKASH")} className="accent-pink-600" />
              <span>
                <span className="block font-semibold text-pink-700">bKash {bkashSandbox && <span className="rounded bg-amber-200 px-1 text-[10px] text-amber-900">SANDBOX</span>}</span>
                <span className="text-xs text-black/55">{bkashAvailable ? "Pay securely on the bKash payment page" : "Currently unavailable"}</span>
              </span>
            </label>
          </div>
        </section>
      </div>

      <aside className="card h-fit space-y-4 p-5 lg:sticky lg:top-24">
        <h2 className="font-semibold">{cart.restaurant?.name}</h2>
        <ul className="space-y-1 text-sm">
          {(data?.lines ?? []).map((l, i) => (
            <li key={i} className="flex justify-between gap-2">
              <span className="text-black/70">{l.quantity}× {l.name}{l.variantName ? ` (${l.variantName})` : ""}</span>
              <span>{bdt(l.lineTotal)}</span>
            </li>
          ))}
        </ul>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            setCoupon(couponInput.trim().toUpperCase() || null);
          }}
        >
          <input className="input !py-2 uppercase" placeholder="Coupon code" value={couponInput} onChange={(e) => setCouponInput(e.target.value)} aria-label="Coupon code" />
          <button className="btn-ghost btn-sm">Apply</button>
        </form>
        {coupon && data?.coupon && <p className="text-sm text-brand-700">✓ {data.coupon.code} applied — you save {bdt(data.coupon.savings)}</p>}
        {coupon && data?.notices.map((n) => <p key={n} className="text-sm text-amber-700">{n}</p>)}
        {data && <PriceBreakdown q={data.quote} couponCode={data.coupon?.code} />}
        {data?.distanceKm != null && <p className="text-xs text-black/45">Distance ≈ {data.distanceKm.toFixed(1)} km</p>}
        {blocking.map((e) => <p key={e} className="rounded-lg bg-red-50 p-2 text-sm text-red-700">{e}</p>)}
        {error && <p className="rounded-lg bg-red-50 p-2 text-sm text-red-700" role="alert">{error}</p>}
        <button onClick={submit} disabled={!canSubmit} className="btn-primary w-full !py-3.5">
          {submitting ? "Placing order…" : loading || !data ? "Calculating…" : method === "BKASH" ? `Pay ${bdt(data.quote.total)} with bKash` : `Place order · ${bdt(data.quote.total)}`}
        </button>
        <p className="text-center text-xs text-black/45">
          Free cancellation until the restaurant accepts. <Link href="/refund-policy" className="underline">Policy</Link>
        </p>
      </aside>
    </div>
  );
}
