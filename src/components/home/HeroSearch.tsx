"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useDeliveryLocation, SYLHET_AREAS } from "../LocationContext";

export function HeroSearch({ placeholder, cta }: { placeholder: string; cta: string }) {
  const router = useRouter();
  const { location, setLocation } = useDeliveryLocation();
  const [q, setQ] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        router.push(`/restaurants${q ? `?q=${encodeURIComponent(q)}` : ""}`);
      }}
      className="card flex flex-col gap-2 p-2 sm:flex-row sm:items-center"
    >
      <select
        aria-label="Delivery area"
        className="input !border-0 sm:!w-48"
        value={location?.label ?? ""}
        onChange={(e) => {
          const a = SYLHET_AREAS.find((x) => x.label === e.target.value);
          if (a) {
            setLocation(a);
            router.refresh();
          }
        }}
      >
        <option value="" disabled>
          📍 Choose your area
        </option>
        {location && !SYLHET_AREAS.some((a) => a.label === location.label) && <option value={location.label}>{location.label}</option>}
        {SYLHET_AREAS.map((a) => (
          <option key={a.label} value={a.label}>
            {a.label}
          </option>
        ))}
      </select>
      <div className="hidden h-8 w-px bg-black/10 sm:block" />
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={placeholder} className="input flex-1 !border-0" aria-label={placeholder} />
      <button className="btn-primary !py-3 sm:!px-7">{cta}</button>
    </form>
  );
}
