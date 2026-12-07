"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { api, bdt } from "@/lib/client";
import { STATUS_LABEL, OrderStatus } from "@/lib/core/orderStatus";

interface Offer { id: string; expiresAt: string; orderCode: string; restaurant: { name: string; address: string; area: string }; dropArea: string; distanceKm: number; cod: number }
interface Active {
  id: string; code: string; status: OrderStatus;
  restaurant: { name: string; address: string; phone: string; lat: number; lng: number };
  customerName: string; customerPhone: string; addressLine: string; addressArea: string; lat: number; lng: number;
  deliveryInstructions: string | null; items: { name: string; quantity: number }[]; collectCash: number;
}

const nav = (lat: number, lng: number) => `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;

/** Straight-line km between two points, shown as an approximate distance. */
function kmBetween(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.asin(Math.sqrt(h));
}

export function RiderConsole({ initialOnline }: { initialOnline: boolean }) {
  const router = useRouter();
  const [online, setOnline] = useState(initialOnline);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [active, setActive] = useState<Active[]>([]);
  const [gps, setGps] = useState<string>("");
  const [here, setHere] = useState<{ lat: number; lng: number } | null>(null);
  const watch = useRef<number | null>(null);
  const [now, setNow] = useState(Date.now());

  const load = useCallback(async () => {
    try {
      const r = await api<{ offers: Offer[]; active: Active[] }>("/api/rider/offers");
      setOffers(r.offers);
      setActive(r.active);
    } catch {}
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 5000);
    const c = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      clearInterval(t);
      clearInterval(c);
    };
  }, [load]);

  // Location is shared only while online; the server also throttles to one point / 10 s.
  useEffect(() => {
    if (!online || !navigator.geolocation) {
      if (watch.current !== null) navigator.geolocation?.clearWatch(watch.current);
      watch.current = null;
      return;
    }
    let last = 0;
    watch.current = navigator.geolocation.watchPosition(
      (p) => {
        setGps(`GPS ±${Math.round(p.coords.accuracy)} m`);
        setHere({ lat: p.coords.latitude, lng: p.coords.longitude });
        if (Date.now() - last < 10_000) return;
        last = Date.now();
        api("/api/rider/location", { body: { lat: p.coords.latitude, lng: p.coords.longitude } }).catch(() => setGps("Weak connection — retrying"));
      },
      () => setGps("Location permission needed to receive orders"),
      { enableHighAccuracy: true, maximumAge: 5000 },
    );
    return () => {
      if (watch.current !== null) navigator.geolocation.clearWatch(watch.current);
    };
  }, [online]);

  const toggle = async () => {
    const next = !online;
    await api("/api/rider/status", { body: { isOnline: next } });
    setOnline(next);
    router.refresh();
  };

  const act = async (url: string, body: Record<string, unknown>) => {
    try {
      await api(url, { body });
    } catch (e) {
      alert(e instanceof Error ? e.message : "Failed");
    }
    load();
    router.refresh();
  };

  return (
    <div className="space-y-4">
      <div className={`card flex items-center justify-between p-4 ${online ? "ring-2 ring-brand-500" : ""}`}>
        <div>
          <p className="font-bold">{online ? "You're online" : "You're offline"}</p>
          <p className="text-xs text-black/50">{online ? gps || "Waiting for GPS…" : "Go online to receive delivery requests."}</p>
        </div>
        <button onClick={toggle} disabled={active.length > 0 && online} className={online ? "btn-ghost" : "btn-primary"}>
          {online ? "Go offline" : "Go online"}
        </button>
      </div>

      {offers.map((o) => {
        const left = Math.max(0, Math.round((new Date(o.expiresAt).getTime() - now) / 1000));
        return (
          <div key={o.id} className="card border-2 border-saffron-400 p-4">
            <div className="flex justify-between">
              <p className="font-bold">New request · {o.orderCode}</p>
              <span className="chip !bg-saffron-100">{left}s</span>
            </div>
            <p className="mt-1 text-sm">Pickup: <b>{o.restaurant.name}</b>, {o.restaurant.area}</p>
            <p className="text-sm">Drop: {o.dropArea} · {o.distanceKm.toFixed(1)} km</p>
            {o.cod > 0 && <p className="text-sm">Collect cash: <b>{bdt(o.cod)}</b></p>}
            <div className="mt-3 flex gap-2">
              <button className="btn-primary flex-1" onClick={() => act(`/api/rider/assignments/${o.id}`, { action: "accept" })}>Accept</button>
              <button className="btn-ghost" onClick={() => act(`/api/rider/assignments/${o.id}`, { action: "reject" })}>Decline</button>
            </div>
          </div>
        );
      })}

      {active.map((o) => (
        <div key={o.id} className="card p-4">
          <div className="flex justify-between">
            <p className="font-bold">{o.code}</p>
            <span className="chip">{STATUS_LABEL[o.status]}</span>
          </div>
          <div className="mt-3 grid gap-3 text-sm">
            <div className="rounded-xl bg-black/[0.03] p-3">
              <p className="text-xs font-semibold uppercase text-black/45">Pickup</p>
              <p className="font-semibold">{o.restaurant.name}</p>
              <p className="text-black/60">{o.restaurant.address}</p>
              {here && <p className="mt-1 text-xs font-semibold">≈ {kmBetween(here, o.restaurant).toFixed(1)} km away</p>}
              <div className="mt-2 flex gap-2">
                <a className="btn-ghost btn-sm" href={nav(o.restaurant.lat, o.restaurant.lng)} target="_blank" rel="noreferrer">Navigate</a>
                <a className="btn-ghost btn-sm" href={`tel:${o.restaurant.phone}`}>Call</a>
              </div>
            </div>
            <div className="rounded-xl bg-black/[0.03] p-3">
              <p className="text-xs font-semibold uppercase text-black/45">Drop-off</p>
              <p className="font-semibold">{o.customerName}</p>
              <p className="text-black/60">{o.addressLine}, {o.addressArea}</p>
              {here && <p className="mt-1 text-xs font-semibold">≈ {kmBetween(here, o).toFixed(1)} km away</p>}
              {o.deliveryInstructions && <p className="mt-1 text-xs italic">“{o.deliveryInstructions}”</p>}
              <div className="mt-2 flex gap-2">
                <a className="btn-ghost btn-sm" href={nav(o.lat, o.lng)} target="_blank" rel="noreferrer">Navigate</a>
                <a className="btn-ghost btn-sm" href={`tel:${o.customerPhone}`}>Call</a>
              </div>
            </div>
            <p>{o.items.map((i) => `${i.quantity}× ${i.name}`).join(", ")}</p>
            {o.collectCash > 0 && <p className="rounded-xl bg-saffron-50 p-2 font-semibold">💵 Collect {bdt(o.collectCash)} cash</p>}
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {["ACCEPTED", "PREPARING", "READY"].includes(o.status) && <p className="text-sm text-black/50">Restaurant is preparing the food.</p>}
            {o.status === "RIDER_ASSIGNED" && <button className="btn-primary" onClick={() => act(`/api/rider/orders/${o.id}`, { action: "arrived" })}>I'm at the restaurant</button>}
            {(o.status === "RIDER_ASSIGNED" || o.status === "RIDER_AT_RESTAURANT") && <button className="btn-primary" onClick={() => act(`/api/rider/orders/${o.id}`, { action: "picked_up" })}>Picked up</button>}
            {o.status === "PICKED_UP" && <button className="btn-primary" onClick={() => act(`/api/rider/orders/${o.id}`, { action: "out_for_delivery" })}>Start delivery</button>}
            {o.status === "OUT_FOR_DELIVERY" && (
              <form
                className="flex w-full gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  const otp = (new FormData(e.currentTarget).get("otp") as string) ?? "";
                  act(`/api/rider/orders/${o.id}`, { action: "deliver", otp });
                }}
              >
                <input name="otp" inputMode="numeric" maxLength={4} pattern="\d{4}" required placeholder="Customer code" className="input text-center font-mono tracking-widest" />
                <button className="btn-primary shrink-0">Delivered</button>
              </form>
            )}
            {(o.status === "PICKED_UP" || o.status === "OUT_FOR_DELIVERY") && (
              <button className="btn-ghost btn-sm text-red-600" onClick={() => { const note = prompt("What went wrong?"); if (note) act(`/api/rider/orders/${o.id}`, { action: "failed", note }); }}>Report problem</button>
            )}
            {["ACCEPTED", "PREPARING", "READY", "RIDER_ASSIGNED", "RIDER_AT_RESTAURANT"].includes(o.status) && (
              <button className="btn-ghost btn-sm" onClick={() => confirm("Release this delivery to another rider?") && act(`/api/rider/orders/${o.id}`, { action: "release" })}>Can't do it</button>
            )}
          </div>
        </div>
      ))}

      {online && !offers.length && !active.length && <p className="py-8 text-center text-sm text-black/45">Waiting for delivery requests…</p>}
    </div>
  );
}
