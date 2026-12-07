"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useCart } from "./cart/CartContext";
import { useDeliveryLocation, SYLHET_AREAS } from "./LocationContext";
import { useLocale } from "./Providers";
import { t } from "@/lib/i18n";
import { bdt } from "@/lib/client";

export function CartButton() {
  const cart = useCart();
  const locale = useLocale();
  return (
    <Link href="/cart" className="btn-ghost relative !px-3.5" aria-label={t(locale, "cart")}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
        <path d="M6 6h15l-1.5 9h-12L6 6zm0 0L5 3H2" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="9" cy="20" r="1.4" />
        <circle cx="18" cy="20" r="1.4" />
      </svg>
      <span className="hidden sm:inline">{cart.count > 0 ? bdt(cart.estimate) : t(locale, "cart")}</span>
      {cart.count > 0 && (
        <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-saffron-500 px-1 text-[11px] font-bold text-white">
          {cart.count}
        </span>
      )}
    </Link>
  );
}

export function LanguageToggle() {
  const locale = useLocale();
  const router = useRouter();
  const switchTo = locale === "en" ? "bn" : "en";
  return (
    <button
      className="btn-ghost btn-sm"
      onClick={() => {
        document.cookie = `sf_lang=${switchTo}; path=/; max-age=31536000; samesite=lax`;
        router.refresh();
      }}
      aria-label="Change language"
    >
      {locale === "en" ? "বাংলা" : "English"}
    </button>
  );
}

export function LocationSelector() {
  const router = useRouter();
  const { location, setLocation: save } = useDeliveryLocation();
  // Refresh server components so delivery fees and "nearby" lists use the new location.
  const setLocation = (l: Parameters<typeof save>[0]) => {
    save(l);
    router.refresh();
  };
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const useGps = () => {
    if (!navigator.geolocation) return setErr("Location is not available on this device.");
    setBusy(true);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setLocation({ lat: p.coords.latitude, lng: p.coords.longitude, label: "Current location" });
        setBusy(false);
        setOpen(false);
      },
      () => {
        setErr("Couldn't get your location. Choose an area instead.");
        setBusy(false);
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  return (
    <div className="relative">
      <button onClick={() => setOpen((o) => !o)} className="flex items-center gap-2 rounded-full px-3 py-2 text-left text-sm hover:bg-black/5">
        <span className="text-brand-600">📍</span>
        <span className="leading-tight">
          <span className="block text-[10px] font-semibold uppercase tracking-wide text-black/45">{t(locale, "deliverTo")}</span>
          <span className="block max-w-[140px] truncate font-semibold">{location?.label ?? "Choose area"}</span>
        </span>
      </button>
      {open && (
        <div className="card absolute left-0 top-12 z-50 w-72 p-3">
          <button onClick={useGps} disabled={busy} className="btn-primary w-full">
            {busy ? "Locating…" : "Use my current location"}
          </button>
          {err && <p className="mt-2 text-xs text-red-600">{err}</p>}
          <p className="label mt-3">Areas in Sylhet</p>
          <div className="grid max-h-60 grid-cols-2 gap-1 overflow-auto">
            {SYLHET_AREAS.map((a) => (
              <button
                key={a.label}
                onClick={() => {
                  setLocation(a);
                  setOpen(false);
                }}
                className={`rounded-lg px-2 py-1.5 text-left text-sm hover:bg-brand-50 ${location?.label === a.label ? "bg-brand-50 font-semibold text-brand-700" : ""}`}
              >
                {a.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function LogoutButton() {
  const router = useRouter();
  return (
    <button
      className="w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-black/5"
      onClick={async () => {
        await fetch("/api/auth/logout", { method: "POST" });
        router.push("/");
        router.refresh();
      }}
    >
      Log out
    </button>
  );
}

export function UserMenu({ name, role }: { name: string; role: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button onClick={() => setOpen((o) => !o)} className="btn-ghost !px-3" aria-haspopup="menu">
        <span className="grid h-6 w-6 place-items-center rounded-full bg-brand-600 text-xs font-bold text-white">{name.slice(0, 1).toUpperCase()}</span>
        <span className="hidden max-w-[100px] truncate md:inline">{name}</span>
      </button>
      {open && (
        <div className="card absolute right-0 top-12 z-50 w-56 p-1.5" role="menu" onClick={() => setOpen(false)}>
          <Link className="block rounded-lg px-3 py-2 text-sm hover:bg-black/5" href="/account">My account & orders</Link>
          {role === "RESTAURANT_OWNER" && <Link className="block rounded-lg px-3 py-2 text-sm hover:bg-black/5" href="/restaurant-dashboard">Restaurant dashboard</Link>}
          {role === "RIDER" && <Link className="block rounded-lg px-3 py-2 text-sm hover:bg-black/5" href="/rider/dashboard">Rider dashboard</Link>}
          {role === "ADMIN" && <Link className="block rounded-lg px-3 py-2 text-sm hover:bg-black/5" href="/admin">Admin dashboard</Link>}
          <Link className="block rounded-lg px-3 py-2 text-sm hover:bg-black/5" href="/account/support">Support</Link>
          <LogoutButton />
        </div>
      )}
    </div>
  );
}
