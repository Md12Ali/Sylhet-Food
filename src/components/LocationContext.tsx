"use client";

import { createContext, useContext, useEffect, useState } from "react";

export interface DeliveryLocation {
  lat: number;
  lng: number;
  label: string;
}

/** Approximate neighbourhood centres for quick selection; customers confirm the exact pin at checkout. */
export const SYLHET_AREAS: DeliveryLocation[] = [
  { label: "Zindabazar", lat: 24.8967, lng: 91.8717 },
  { label: "Ambarkhana", lat: 24.9046, lng: 91.8634 },
  { label: "Chowhatta", lat: 24.9006, lng: 91.8695 },
  { label: "Bandarbazar", lat: 24.8931, lng: 91.8686 },
  { label: "Shahjalal Upashahar", lat: 24.8869, lng: 91.8842 },
  { label: "Subidbazar", lat: 24.9091, lng: 91.8580 },
  { label: "Mirabazar", lat: 24.8968, lng: 91.8824 },
  { label: "Kumarpara", lat: 24.8994, lng: 91.8770 },
  { label: "Tilagarh", lat: 24.8975, lng: 91.8990 },
  { label: "Akhalia", lat: 24.9150, lng: 91.8420 },
  { label: "Modina Market", lat: 24.9128, lng: 91.8508 },
  { label: "Dakshin Surma", lat: 24.8800, lng: 91.8690 },
];

interface Ctx {
  location: DeliveryLocation | null;
  setLocation: (l: DeliveryLocation) => void;
}

const LocationCtx = createContext<Ctx>({ location: null, setLocation: () => {} });
const KEY = "sf_location_v1";

export function LocationProvider({ children }: { children: React.ReactNode }) {
  const [location, setLoc] = useState<DeliveryLocation | null>(null);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) setLoc(JSON.parse(raw));
    } catch {}
  }, []);
  const setLocation = (l: DeliveryLocation) => {
    setLoc(l);
    try {
      localStorage.setItem(KEY, JSON.stringify(l));
    } catch {}
    document.cookie = `sf_loc=${l.lat.toFixed(4)},${l.lng.toFixed(4)}; path=/; max-age=31536000; samesite=lax`;
  };
  return <LocationCtx.Provider value={{ location, setLocation }}>{children}</LocationCtx.Provider>;
}

export const useDeliveryLocation = () => useContext(LocationCtx);
