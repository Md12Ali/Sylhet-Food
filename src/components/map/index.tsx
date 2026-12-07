"use client";

import dynamic from "next/dynamic";

const Loading = () => <div className="grid h-64 w-full place-items-center rounded-2xl bg-black/5 text-sm text-black/40">Loading map…</div>;

// Leaflet touches `window`, so maps are client-only.
export const PickerMap = dynamic(() => import("./LeafletMaps").then((m) => m.PickerMap), { ssr: false, loading: Loading });
export const TrackingMap = dynamic(() => import("./LeafletMaps").then((m) => m.TrackingMap), { ssr: false, loading: Loading });
