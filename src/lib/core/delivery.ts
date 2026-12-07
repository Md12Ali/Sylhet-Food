import { Poisha } from "./money";

export interface LatLng {
  lat: number;
  lng: number;
}

/** Great-circle distance in km. */
export function haversineKm(a: LatLng, b: LatLng): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Straight-line distance understates road distance; apply a configurable detour factor. */
export function roadDistanceKm(a: LatLng, b: LatLng, detourFactor = 1.3): number {
  return Math.round(haversineKm(a, b) * detourFactor * 100) / 100;
}

export interface ZoneRule {
  id: string;
  name: string;
  centerLat: number;
  centerLng: number;
  radiusKm: number;
  baseFee: Poisha;
  baseKm: number;
  perKmFee: Poisha;
  minFee: Poisha;
  maxKm: number;
  isActive: boolean;
}

export function findZone(zones: ZoneRule[], point: LatLng): ZoneRule | null {
  let best: ZoneRule | null = null;
  let bestD = Infinity;
  for (const z of zones) {
    if (!z.isActive) continue;
    const d = haversineKm({ lat: z.centerLat, lng: z.centerLng }, point);
    if (d <= z.radiusKm && d < bestD) {
      best = z;
      bestD = d;
    }
  }
  return best;
}

export type FeeResult = { ok: true; fee: Poisha; distanceKm: number } | { ok: false; reason: string };

/**
 * Delivery fee for a restaurant → customer trip, using the customer's zone rules.
 * fee = max(minFee, baseFee + ceil(max(0, distance - baseKm)) * perKmFee)
 */
export function deliveryFee(zones: ZoneRule[], restaurant: LatLng, customer: LatLng): FeeResult {
  const zone = findZone(zones, customer);
  if (!zone) return { ok: false, reason: "Sorry, we don't deliver to this location yet." };
  const distanceKm = roadDistanceKm(restaurant, customer);
  if (distanceKm > zone.maxKm)
    return { ok: false, reason: `This restaurant is too far from your location (${distanceKm.toFixed(1)} km).` };
  const extraKm = Math.max(0, Math.ceil(distanceKm - zone.baseKm));
  const fee = Math.max(zone.minFee, zone.baseFee + extraKm * zone.perKmFee);
  return { ok: true, fee, distanceKm };
}

/** Rough ETA: preparation + travel at average city speed + handover buffer. */
export function estimateEtaMinutes(prepMins: number, distanceKm: number, avgKmh = 18): number {
  const travel = (distanceKm / avgKmh) * 60;
  return Math.round(prepMins + travel + 5);
}
