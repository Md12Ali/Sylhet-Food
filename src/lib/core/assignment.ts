import { haversineKm, LatLng } from "./delivery";

export interface RiderCandidate {
  id: string;
  isOnline: boolean;
  approved: boolean;
  lat: number | null;
  lng: number | null;
  lastSeenAt: Date | null;
  activeLoad: number;
  capacity: number;
}

export interface AssignmentRules {
  maxPickupKm: number; // ignore riders further than this from the restaurant
  staleAfterSec: number; // ignore riders whose GPS is older than this
  loadPenaltyKm: number; // each active delivery counts as this many extra km
  excludeRiderIds: string[]; // riders who already rejected / timed out on this order
}

export const DEFAULT_ASSIGNMENT_RULES: AssignmentRules = {
  maxPickupKm: 6,
  staleAfterSec: 180,
  loadPenaltyKm: 1.5,
  excludeRiderIds: [],
};

export interface RankedRider {
  id: string;
  pickupKm: number;
  score: number;
  etaToRestaurantMin: number;
}

/** Rank eligible riders for an order: availability, distance, capacity and workload. */
export function rankRiders(
  riders: RiderCandidate[],
  restaurant: LatLng,
  now: Date,
  rules: AssignmentRules = DEFAULT_ASSIGNMENT_RULES,
): RankedRider[] {
  const out: RankedRider[] = [];
  for (const r of riders) {
    if (!r.isOnline || !r.approved) continue;
    if (r.activeLoad >= r.capacity) continue;
    if (rules.excludeRiderIds.includes(r.id)) continue;
    if (r.lat === null || r.lng === null || !r.lastSeenAt) continue;
    if ((now.getTime() - r.lastSeenAt.getTime()) / 1000 > rules.staleAfterSec) continue;
    const pickupKm = haversineKm({ lat: r.lat, lng: r.lng }, restaurant) * 1.3;
    if (pickupKm > rules.maxPickupKm) continue;
    out.push({
      id: r.id,
      pickupKm: Math.round(pickupKm * 100) / 100,
      score: pickupKm + r.activeLoad * rules.loadPenaltyKm,
      etaToRestaurantMin: Math.round((pickupKm / 18) * 60),
    });
  }
  return out.sort((a, b) => a.score - b.score);
}
